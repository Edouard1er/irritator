"""Build the experimental Mbane catalogue and its H-500 net intersections."""

import argparse
from hashlib import sha256
import json
from pathlib import Path

from shapely import transform
from shapely.geometry import LineString, Point, mapping, shape

from build_fishing_geometry import NAVIGATION, qualify
from build_navigation import CELLS, DISPLAY, H, PROJECT, ROOT, CellIndex, components


CONTRACTS = ROOT / "web/packages/contracts"
CSE = ("https://www.cse.sn/wp-content/uploads/2026/05/"
       "4_CSE_Rapport-sur-l_Etat-de-l_Environnement_Edition-2020-1.pdf#page=64")
SIG = ROOT / "web/apps/frontend/public/geography/guiers-sig-villages-presentation-corrige.json"
HYDRO = "HydroLAKES v1.0 · Hylak_id 1520 · EPSG:32628"
FIELD = "À vérifier sur le terrain"

# Longitude, latitude from CSE 2020, table 8. These locate geographic landmarks
# for the approaches. The sampling sites and access points have different roles.
ANCHORS = [
    ("Mbane", -15.80147, 16.27069, "TLBP15"),
    ("Saneinte", -15.802206, 16.241483, "TLBP05"),
    ("Ngnith", -15.902003, 16.185581, "TLBP07"),
    ("Tess–Nder", -15.855817, 16.245344, "TLBP06"),
    ("Keur Momar Sarr", -15.967919, 15.952597, "TLBP11"),
    ("Mbane Sud", -15.79601, 16.25495, "TLBP16"),
    ("Guéou", -15.885653, 16.160325, "TLBP09"),
]


def position(point):
    return list(point.coords[0])


def projected(geometry):
    return transform(shape(geometry), PROJECT, interleaved=False)


def approaches(domain, nodes, ecology, workshop_from=None):
    shore = domain.exterior
    spacing = 80
    bank = [shore.interpolate(m) for m in range(0, int(shore.length), spacing)]
    node_points = [(item, Point(item["metric"])) for item in nodes]
    actual = [] if workshop_from is None else [Point(PROJECT(*port["shore"])) for port in workshop_from]
    existing = len(actual)
    decisions = []

    def add(name, shore_point, source, anchor=None):
        if any(shore_point.distance(previous) < 400 for previous in actual):
            return
        nearby = [(point.distance(shore_point), row, point) for row, point in node_points]
        for length, row, point in sorted(nearby, key=lambda item: (item[0], item[1]["id"])):
            if length > 2000:
                break
            line = LineString([shore_point, point])
            if length <= 4:
                continue
            wet = line.interpolate(2)
            approach = LineString([wet, point])
            if not domain.contains(wet) or not domain.covers(approach):
                continue
            # Keep a positive margin after conversion back from display coordinates.
            coordinates = [DISPLAY(*p) for p in approach.coords]
            if not domain.covers(LineString([PROJECT(*p) for p in coordinates])):
                continue
            actual.append(shore_point)
            number = len(actual) - existing
            workshop = workshop_from is not None
            port, node, edge = ((f"RIVE{number:03}", f"NR{number:03}", f"GR{number:03}") if workshop else
                                (f"PORT{number:02}", f"NP{number:02}", f"GP{number:02}"))
            provenance = f"{source} · {HYDRO}"
            owners = ecology.owners(wet)
            return (
                dict(id=port, nodeId=node, name=name, coordinates=coordinates[0],
                     type="workshop-shore-access" if workshop else "experimental-shore-access",
                     qualification="experimental", provenance=provenance, constraints=[FIELD],
                     functions=["boarding", "landing"], geographicStatus="couvert-par-hydrolakes-h", fieldStatus="unverified",
                     shore=DISPLAY(*position(shore_point)), approachEdgeId=edge, approach=coordinates,
                     anchor=anchor),
                dict(id=node, metric=position(wet), coordinates=coordinates[0], cellId=owners[0] if owners else None),
                dict(id=edge, **{"from": node}, to=row["id"], directed=False, access="hypothetical",
                     constraints=[], metric=list(approach.coords), coordinates=coordinates, legLengthsM=[approach.length],
                     lengthM=approach.length, interfaceLengthM=0, provenance=provenance,
                     portions=ecology.portions(list(approach.coords), DISPLAY)),
            )

    def named(name, coordinates, source, limit):
        point = Point(PROJECT(*coordinates))
        shore_point = shore.interpolate(shore.project(point))
        distance = point.distance(shore_point)
        anchor = dict(coordinates=coordinates, source=source, distanceToShoreM=distance)
        entry = add(name, shore_point, source, anchor) if distance <= limit else None
        decisions.append(dict(name=name, distanceM=distance, portId=entry[0]["id"] if entry else None,
                              source=source, cutoffM=limit))
        return entry

    rows = []
    if workshop_from is not None:
        for distance in range(0, int(shore.length), 1600):
            number = len(rows) + 1
            entry = add(f"Raccordement de rive {number:02}", shore.interpolate(distance),
                        "Raccordement géométrique pour port d’atelier")
            if entry:
                rows.append(entry)
        return rows, decisions
    for name, lon, lat, key in ANCHORS:
        if entry := named(name, [lon, lat], f"CSE 2020, tableau 8, {key} · {CSE}", 700):
            rows.append(entry)
    villages = json.loads(json.loads(SIG.read_bytes())["payload"])["layers"]["villages"]
    used_names = {row[0]["name"] for row in rows}
    for village in villages:
        name = village["properties"]["name"]
        if name in used_names or name == "Nder" and "Tess–Nder" in used_names:
            continue
        if entry := named(name, village["geometry"]["coordinates"],
                          f"Repère indicatif SIG Mbane · {village['properties']['positionSource']}", 700):
            rows.append(entry)

    # Cover the banks without borrowing the name of any distant locality.
    _, south, _, north = domain.bounds
    for band in range(10):
        latitude = north - (band + .5) * (north - south) / 10
        strip = [p for p in bank if abs(p.y - latitude) < (north - south) / 22]
        if not strip:
            continue
        for side, sign in (("Ouest", 1), ("Est", -1)):
            ranked = sorted(strip, key=lambda p: abs(p.y - latitude) + .06 * sign * p.x)
            for point in ranked:
                if entry := add(f"Rive {side} {band + 1}", point, "Rive expérimentale de H"):
                    rows.append(entry)
                    break
            if len(rows) == 20:
                return rows, decisions
    raise ValueError(f"Seuls {len(rows)} accès distincts sont admissibles")


def fishing_zones(domain, historical, fine, placements, by_id):
    candidates = []
    for site in placements["sites"]:
        nets = [net for net in placements["geometries"] if net["siteId"] == site["id"] and net["lengthKm"] >= 1.999]
        for net in nets:
            line = LineString(net["metric"])
            polygon = next((area for width in (30, 15, 5, 2)
                            if domain.covers(area := line.buffer(width, quad_segs=2))), None)
            if polygon is None:
                continue
            candidates.append((site, line, polygon))
            break
    candidates.sort(key=lambda row: (-by_id[row[0]["nodeId"]]["metric"][1], row[0]["id"]))
    if len(candidates) < 20:
        raise ValueError(f"Seuls {len(candidates)} secteurs de 2 km sont admissibles")
    indices = [round(i * (len(candidates) - 1) / 19) for i in range(20)]
    zones, nets, portions = [], [], {}
    for i, index in enumerate(indices, 1):
        site, line, polygon = candidates[index]
        identifier = f"ZP{i:02}"
        sector = "Nord" if i <= 6 else "Centre" if i <= 14 else "Sud"
        name = f"{sector} · secteur {i:02}"
        ring = [DISPLAY(*p) for p in polygon.exterior.coords]
        zones.append(dict(id=identifier, name=name, polygon=ring, areaKm2=polygon.area / 1e6,
                          provenance=f"{HYDRO} · corridor d’implantation de filets",
                          geographicStatus="couvert-par-hydrolakes-h", fieldStatus="unverified"))
        for length in (1, 2):
            vertices = [position(line.interpolate(0)), position(line.interpolate(length * 1000))]
            data = qualify(domain, historical, vertices, vertices[0], DISPLAY)
            data_fine = qualify(domain, fine, vertices, vertices[0], DISPLAY)
            if data["unassignedKm"] > 1e-9 or data_fine["unassignedKm"] > 1e-9:
                raise ValueError(f"Longueur aquatique incomplète dans {identifier}")
            net_id = f"{identifier}-F{length}K"
            nets.append(dict(id=net_id, zoneId=identifier, zoneName=name, siteId=site["id"],
                             provenance=f"{HYDRO} · placement expérimental", **data))
            portions[net_id] = data_fine["portions"]
    return zones, nets, portions


def build(reference):
    graph = json.loads(NAVIGATION.read_bytes())
    if sha256(H.read_bytes()).hexdigest() != graph["domainSha256"] or sha256(CELLS.read_bytes()).hexdigest() != graph["ecologicalGeometrySha256"]:
        raise ValueError("L’extension doit utiliser les référentiels H existants.")
    domain_wgs = json.loads(H.read_bytes())["geometry"]
    domain = projected(domain_wgs)
    component = max(domain.geoms, key=lambda part: part.area) if domain.geom_type == "MultiPolygon" else domain
    historical = CellIndex([(row["properties"]["node_id"], projected(row["geometry"]))
                           for row in json.loads(CELLS.read_bytes())["features"]])
    metric = (reference / "metric.json").read_bytes()
    manifest = json.loads((reference / "manifest.json").read_bytes())
    cells = json.loads((reference / "graph.json").read_bytes())["cells"]
    if manifest["id"] != "H-500" or sha256(metric).hexdigest() != manifest["geometrySha256"]:
        raise ValueError("Référentiel H-500 incompatible")
    fine = CellIndex([(c["id"], shape(p)) for c, p in zip(cells, json.loads(metric)["populations"], strict=True)])
    by_id = {node["id"]: node for node in graph["nodes"]}
    main = components(graph["nodes"], graph["edges"])[0]
    rows, decisions = approaches(component, [by_id[i] for i in main], historical)
    ports, nodes, edges = (list(values) for values in zip(*rows))
    placements = json.loads((CONTRACTS / "guiers-campaign-geometries.json").read_bytes())
    zones, nets, portions = fishing_zones(domain, historical, fine, placements, by_id)
    for net in placements["geometries"]:
        result = qualify(domain, fine, net["metric"], by_id[net["siteId"]]["metric"], DISPLAY)
        if result["unassignedKm"] > 1e-9:
            raise ValueError(f"Perte de longueur historique pour {net['id']}")
        portions[net["id"]] = result["portions"]
    return dict(schemaVersion=1, graphId=graph["id"], domainSha256=graph["domainSha256"],
                ecologicalGeometrySha256=graph["ecologicalGeometrySha256"], ports=ports, nodes=nodes, edges=edges,
                zones=zones, geometries=nets, h500=dict(geometrySha256=manifest["geometrySha256"], portions=portions),
                geographicDecisions=decisions), domain_wgs


def inventory(catalog, lake):
    def feature(identifier, geometry, properties):
        return dict(type="Feature", id=identifier, geometry=geometry, properties=properties)

    features = [feature("HydroLAKES-1520", lake, dict(kind="water", provenance=HYDRO))]
    for port in catalog["ports"]:
        features.append(feature(port["id"], mapping(Point(port["coordinates"])), dict(kind="port", **port)))
        features.append(feature(port["approachEdgeId"], mapping(LineString(port["approach"])), dict(kind="access", port=port["id"])))
    for zone in catalog["zones"]:
        features.append(feature(zone["id"], dict(type="Polygon", coordinates=[zone["polygon"]]), dict(kind="zone", **zone)))
    for net in catalog["geometries"]:
        features.append(feature(net["id"], mapping(LineString(net["coordinates"])),
                                dict(kind="net", zone=net["zoneId"], lengthKm=net["lengthKm"])))
    return dict(type="FeatureCollection", features=features)


def workshop_access(catalog, lake):
    graph = json.loads(NAVIGATION.read_bytes())
    domain = projected(lake)
    component = max(domain.geoms, key=lambda part: part.area) if domain.geom_type == "MultiPolygon" else domain
    historical = CellIndex([(row["properties"]["node_id"], projected(row["geometry"]))
                           for row in json.loads(CELLS.read_bytes())["features"]])
    by_id = {node["id"]: node for node in graph["nodes"]}
    main = components(graph["nodes"], graph["edges"])[0]
    rows, _ = approaches(component, [by_id[i] for i in main], historical, workshop_from=catalog["ports"])
    sites, nodes, edges = (list(values) for values in zip(*rows))
    reference = {key: catalog[key] for key in ("graphId", "domainSha256", "ecologicalGeometrySha256")}
    return dict(**reference, sites=sites, nodes=nodes, edges=edges)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reference", type=Path, required=True, help="Original, sealed H-500 bundle")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--inventory", type=Path, required=True)
    parser.add_argument("--workshop-out", type=Path)
    arguments = parser.parse_args()
    result, water = build(arguments.reference)
    for path, data in [(arguments.out, result), (arguments.inventory, inventory(result, water))]:
        path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    if arguments.workshop_out:
        data = workshop_access(result, water)
        arguments.workshop_out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n",
                                          encoding="utf-8", newline="\n")
