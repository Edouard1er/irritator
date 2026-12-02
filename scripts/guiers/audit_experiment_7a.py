"""Cross-check the supplied archive against HydroLAKES and prepare local runner v2 inputs."""
import argparse
import csv
import json
import math
from collections import Counter, defaultdict
from pathlib import Path

import pyproj
import shapely
from shapely.geometry import Point, shape

from audit_sig import MANIFEST, digest, geographic, grid, read_hydro, require


def rows(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        return list(csv.DictReader(stream))


def read_json(path):
    return json.loads(path.read_bytes())


def write_json(path, data, compact=False):
    with path.open("x", encoding="utf-8", newline="\n") as stream:
        json.dump(data, stream, allow_nan=False, indent=None if compact else 2,
                  separators=(",", ":") if compact else None)
        stream.write("\n")


def near(actual, expected, tolerance, label):
    require(abs(actual - expected) <= tolerance, f"{label}: {actual} != {expected}")
    return abs(actual - expected)


def validate_legacy(source, populations, edges, native_edges, degrees):
    topology = read_json(source / "Graph.irt")
    names = {child["id"]: child["name"] for child in topology["children"]}
    require(list(names.values()) == [f"C{i}" for i in range(len(populations))]
            + [edge["edge_id"] for edge in native_edges], "Instances dans Graph.irt")
    expected = set()
    for edge in native_edges:
        for index, rho, flux in ((edge["i"], "rho_i", "to_i"), (edge["j"], "rho_j", "to_j")):
            cell = f"C{index}"
            name = edge["edge_id"]
            expected.update([(cell, "rho", name, rho), (name, flux, cell, "flux"), (name, "one", cell, "degree")])
    connections = [(names[c["source"]], c["port-source"], names[c["destination"]], c["port-destination"])
                   for c in topology["connections"]]
    require(set(connections) == expected and len(connections) == len(expected), "Couplages de Graph.irt")
    for row in rows(source / "nodes.csv"):
        i = int(row["node_id"])
        require(set(map(int, row["neighbors"].split())) == degrees[i]
                and int(row["degree"]) == len(degrees[i]), f"Voisinage historique C{i}")
    for filename, growth in [("GuiersPure.pirt", 0), ("GuiersLogistic.pirt", 0.1)]:
        project = read_json(source / filename)
        require(project["begin"] == 0 and project["end"] == 100, filename)
        raw_params = project["parameters"]["global"]
        params = {tuple(p["access"][1:]): p["parameter"]["real"] for p in raw_params}
        require(len(params) == len(raw_params) == 4 * len(populations) + len(edges), filename)
        for i, population in enumerate(populations):
            cell = f"C{i}"
            require(params[cell, "B"][:2] == [population["initialBiomassKg"], 0.001]
                    and params[cell, "A"][0] == population["areaKm2"]
                    and params[cell, "kappa"][0] == 100 and params[cell, "r"][0] == growth, cell)
        for native, edge in zip(native_edges, edges, strict=True):
            require(params[native["edge_id"], "G"][0] == edge["conductanceKm2PerDay"], native["edge_id"])
        observed = [tuple(m["access"][1:]) for g in project["observations"]["global"] for m in g["models"]]
        require(len(observed) == len(populations) and set(observed) == {(f"C{i}", "B") for i in range(len(populations))},
                f"Observations historiques dans {filename}")
    return len(connections)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Répertoire graph-guiers-1000m extrait de l’archive")
    parser.add_argument("archive", type=Path, help="ZIP d’origine")
    parser.add_argument("output", type=Path, help="Répertoire local neuf pour les preuves")
    args = parser.parse_args()
    source = args.source
    repo = Path(__file__).resolve().parents[2]
    geo = repo / "web/apps/frontend/data/geography"
    original = geo / "guiers-hydrolakes-1520.original.geojson"
    lake, _, _, attribution, canonical_sha = read_hydro(original, read_json(MANIFEST)["hydrolakes"])
    historical = read_json(source / "geo_audit.json")
    require(historical["source_sha256"] == canonical_sha and historical["domain"] == "H", "Source H")
    recalculated = {}
    grid(lake, 1000, graphs=recalculated)
    parts = recalculated["parts"]
    independent_nodes = defaultdict(list)
    for part in parts["nodes"]:
        independent_nodes[part["cellId"]].append((part, geographic(shape(part["geometry"]), part["id"], ("Polygon",))))
    independent_edges = {(e["a"], e["b"]): e["interfaceLengthM"] for e in parts["edges"]}
    level2 = read_json(geo / "guiers-connectivity-h.json")
    require(level2["hydroSha256"] == canonical_sha
            and level2["grids"]["1000"]["parts"] == parts["summary"], "Résumé publié du niveau 2")

    nodes = rows(source / "geo_nodes.csv")
    parameters = rows(source / "parameters.csv")
    part_features = read_json(source / "geo_water_parts.geojson")["features"]
    edges_geo = rows(source / "geo_edges.csv")
    edges_native = rows(source / "edges.csv")
    link_features = read_json(source / "geo_graph_links.geojson")["features"]
    require(len(nodes) == len(parameters) == len(part_features) == parts["summary"]["nodes"] == 449, "449 portions")
    require(len(edges_geo) == len(edges_native) == len(link_features) == len(independent_edges) == 679, "679 interfaces")
    require(len({n["source_id"] for n in nodes}) == 449 and len({n["cell_id"] for n in nodes}) == 405,
            "Identifiants de portions et de mailles")
    part_by_id = {f["properties"]["node_id"]: f for f in part_features}
    link_by_id = {f["properties"]["edge_id"]: f for f in link_features}
    max_area_error = max_geometry_delta = max_interface_error = max_g_delta = 0
    ys = [float(n["y_utm_m"]) for n in nodes]
    xs = [float(n["x_utm_m"]) for n in nodes]
    north = (min(ys) + max(ys)) / 2
    scale = min(620 / (max(xs) - min(xs)), 410 / (max(ys) - min(ys)))
    populations = []
    matched_parts = []
    recomputed_ids = set()
    for i, (node, parameters_row) in enumerate(zip(nodes, parameters, strict=True)):
        cell = f"C{i:04d}"
        require(node["node_id"] == cell and int(parameters_row["node_id"]) == i, cell)
        x, y = int(node["x_index"]), int(node["y_index"])
        require(node["cell_id"] == f"utm28n:h1000:x{x}:y{y}" and node["source_id"].startswith(node["cell_id"] + ":p"), cell)
        area = float(node["area_km2"])
        area_m2 = float(node["area_m2"])
        near(area * 1e6, area_m2, 1e-8, cell)
        feature = part_by_id[cell]
        for key, val in node.items():
            actual = feature["properties"][key]
            require(actual == (float(val) if isinstance(actual, (int, float)) else val), f"{cell} {key}")
        polygon = geographic(shape(feature["geometry"]), cell, ("Polygon",))
        # The level-2 display geometry rounds geographic coordinates to 9 decimals.
        candidates = [(polygon.symmetric_difference(recomputed).area, part)
                      for part, recomputed in independent_nodes[node["cell_id"]]
                      if abs(part["waterAreaM2"] - area_m2) <= 1e-5]
        matches = [(delta, part) for delta, part in candidates if delta <= 0.3]
        require(len(matches) == 1, f"{cell}: correspondance de géométrie non unique")
        delta, part = matches[0]
        require(part["id"] not in recomputed_ids, cell)
        recomputed_ids.add(part["id"])
        matched_parts.append(part)
        max_geometry_delta = max(max_geometry_delta, delta)
        max_area_error = max(max_area_error, near(polygon.area, area_m2, 1e-5, cell))
        location = geographic(Point(float(node["lon"]), float(node["lat"])), cell, ("Point",))
        require(location.distance(Point(xs[i], ys[i])) <= 1e-6 and polygon.covers(location), f"{cell}: point intérieur")
        b0 = float(parameters_row["B0"])
        near(b0, area * (20 if ys[i] >= north else 5), 4e-15, f"{cell} B0")
        require(area == float(parameters_row["A"]) and float(parameters_row["r"]) == 0.1
                and float(parameters_row["kappa"]) == 100 and float(parameters_row["dQ"]) == 0.001, cell)
        require(area > 0 and all(math.isfinite(z) and z > 0 for z in (1 / area, area * 100)), cell)
        populations.append(dict(id=cell, position=dict(x=round(330 + (xs[i] - (min(xs)+max(xs))/2)*scale, 3),
                                                      y=round(225 + (north - ys[i])*scale, 3)),
                                initialBiomassKg=b0, areaKm2=area, growthPerDay=0.1, capacityDensityKgKm2=100))

    edges = []
    neighbors = [set() for _ in nodes]
    known_pairs = set()
    for k, (edge, native) in enumerate(zip(edges_geo, edges_native, strict=True)):
        start, end, eid = edge["source"], edge["target"], edge["edge_id"]
        i, j = int(native["i"]), int(native["j"])
        require((eid, start, end, native["edge_id"]) == (f"E{k:04d}", f"C{i:04d}", f"C{j:04d}", f"E{i}_{j}")
                and 0 <= i < j < len(nodes), eid)
        pair = tuple(sorted((matched_parts[i]["id"], matched_parts[j]["id"])))
        require(pair not in known_pairs and pair in independent_edges, eid)
        known_pairs.add(pair)
        length = float(edge["interface_m"])
        max_interface_error = max(max_interface_error, near(length, independent_edges[pair], 1e-6, eid))
        g = float(native["G"])
        max_g_delta = max(max_g_delta, near(g, 0.05 * length / 1000, 1e-16, eid))
        feature = link_by_id[eid]
        require(feature["properties"] == {**edge, "interface_m": length}, eid)
        require(list(shape(feature["geometry"]).coords) ==
                [(float(nodes[p]["lon"]), float(nodes[p]["lat"])) for p in (i, j)], eid)
        neighbors[i].add(j)
        neighbors[j].add(i)
        edges.append(dict(id=eid, sourceId=start, targetId=end, conductanceKm2PerDay=g))

    for i, adjacent in enumerate(neighbors):
        require(int(nodes[i]["degree"]) == len(adjacent)
                and {matched_parts[j]["id"] for j in adjacent} == set(matched_parts[i]["neighbors"]),
                f"Degré {i}")
    mass = math.fsum(p["initialBiomassKg"] for p in populations)
    area = math.fsum(p["areaKm2"] for p in populations)
    near(area, historical["area_km2"], 1e-10, "Surface totale")
    summary = read_json(source / "reference_summary.json")
    near(mass, summary["initial_mass_kg"], 1e-9, "Masse initiale")
    near(north, summary["north_threshold_utm_m"], 1e-8, "Seuil nord")
    minimum = min(p["areaKm2"] for p in populations)
    near(minimum * 1e6, historical["min_area_m2"], 1e-9, "Surface minimale")
    small = [{"id": p["id"], "areaKm2": p["areaKm2"], "degree": len(neighbors[i]),
              "initialBiomassKg": p["initialBiomassKg"], "densityGain": 1 / p["areaKm2"],
              "capacityKg": 100 * p["areaKm2"],
              "exchangeRatePerDay": math.fsum(e["conductanceKm2PerDay"] for e in edges
                                               if p["id"] in (e["sourceId"], e["targetId"])) / p["areaKm2"]}
             for i, p in enumerate(populations) if p["areaKm2"] < 0.01]
    require(len(small) == 35 and parts["summary"]["components"] == 1, "35 petites portions et une composante")
    old_couplings = validate_legacy(source, populations, edges, edges_native, neighbors)
    filename_hashes = {p.name: digest(p.read_bytes()) for p in sorted(source.iterdir()) if p.is_file()}
    args.output.mkdir()
    write_json(args.output / "audit.json", dict(domain="H", resolutionM=1000, crs=parts["crs"],
               archiveSha256=digest(args.archive.read_bytes()), fileSha256=filename_hashes,
               source=attribution, sourceRawSha256=digest(original.read_bytes()), nodeCount=len(nodes), edgeCount=len(edges),
               cellCount=405, components=1, areaKm2=area, minAreaM2=minimum*1e6, initialMassKg=mass,
               initialNorthingThresholdM=north, totalCapacityKg=area*100,
               degreeHistogram=Counter(map(len, neighbors)), smallParts=small, legacyCouplings=old_couplings,
               partFingerprintMismatches=sum(n["source_id"] != p["id"] for n, p in zip(nodes, matched_parts, strict=True)),
               maxRoundTripAreaErrorM2=max_area_error, maxLevel2DisplaySymmetricDifferenceM2=max_geometry_delta,
               maxInterfaceErrorM=max_interface_error, maxConductanceFormulaError=max_g_delta,
               shapely=shapely.__version__, geos=shapely.geos_version_string,
               pyproj=pyproj.__version__, proj=pyproj.proj_version_str))
    write_json(args.output / "identifiers.json", {
        "populations": [{"id": n["node_id"], "legacyId": f"C{i}", "sourceId": n["source_id"],
                         "recomputedSourceId": matched_parts[i]["id"], "cellId": n["cell_id"]}
                        for i, n in enumerate(nodes)],
        "edges": [{"id": e["edge_id"], "legacyId": n["edge_id"], "sourceId": e["source"], "targetId": e["target"]}
                  for e, n in zip(edges_geo, edges_native, strict=True)],
    })
    for name in ("geo_water_parts.geojson", "geo_graph_links.geojson"):
        (args.output / name).write_bytes((source / name).read_bytes())
    for name, r in (("pure", 0), ("logistic", 0.1)):
        write_json(args.output / f"guiers-{name}.json", dict(schemaVersion=2, kind="graph-generic",
                   simulation=dict(beginDay=0, endDay=100, quantum=dict(unit="kg", value=0.001), sampleStepDay=1),
                   observationProfile="spatial", populations=[{**p, "growthPerDay": r} for p in populations],
                   edges=edges), compact=True)


if __name__ == "__main__":
    main()
