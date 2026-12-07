"""Generate an immutable ecological bundle on the frozen HydroLAKES contour."""

import argparse
from collections import defaultdict
from hashlib import sha256
import json
from math import ceil, floor, fsum, hypot
from pathlib import Path
import platform
from time import perf_counter

import pyproj
import shapefile
import shapely
from shapely.geometry import LineString, box, mapping, shape
from shapely.ops import transform
from shapely.strtree import STRtree

from audit_sig import EDGE_EPS, TO_UTM, TO_WGS, cell_id, parts, wet_components
from build_fishing_geometry import qualify
from build_navigation import CellIndex, H, ROOT

CONTRACTS = ROOT / "web/packages/contracts"
REFERENCE = json.loads((CONTRACTS / "guiers-native-reference.json").read_bytes())
FISHING = json.loads((CONTRACTS / "guiers-fishing-geometries.json").read_bytes())
NAVIGATION = json.loads((CONTRACTS / "guiers-navigation.json").read_bytes())
EXPECTED = dict(zip(("python", "shapely", "geos", "pyproj", "proj", "pyshp"),
                    ("3.12.16", "2.2.0", "3.14.1", "3.8.0", "9.8.1", "3.1.9")))
ACTUAL = dict(zip(EXPECTED, (platform.python_version(), shapely.__version__, shapely.geos_version_string,
                            pyproj.__version__, pyproj.proj_version_str, shapefile.__version__)))


def digest(data):
    return sha256(data).hexdigest()


def encode(data):
    return json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()


def quantiles(values):
    ordered = sorted(values)
    return {str(p): ordered[round((len(ordered) - 1) * p)] for p in (0, .01, .05, .5, .95, .99, 1)}


def partition(lake, h):
    west, south, east, north = lake.bounds
    for x in range(floor(west / h), ceil(east / h)):
        for y in range(floor(south / h), ceil(north / h)):
            wet = lake.intersection(box(x*h, y*h, (x+1)*h, (y+1)*h))
            polys = list(parts(wet))
            for poly in polys:
                if not poly.is_valid or poly.area <= 0:
                    raise ValueError(f"Invalid aquatic piece at {x}, {y}")
                wkb = shapely.to_wkb(shapely.normalize(poly), byte_order=1, output_dimension=2)
                yield f"{cell_id(h, x, y)}:p{digest(wkb)[:16]}", x, y, len(polys), poly


def project_extensive(source, target, values, *, check_source=True):
    """Distribute cell totals by exact metric overlaps under piecewise constant density."""
    if len(values) != len(source):
        raise ValueError("One extensive value required per source population")
    index = STRtree(target)
    totals = defaultdict(list)
    gaps = []
    for poly, value in zip(source, values):
        owners = sorted(index.query(poly, predicate="intersects"))
        areas = [(i, poly.intersection(target[i]).area) for i in owners]
        covered = fsum(area for _, area in areas)
        gaps.append(abs(covered - poly.area))
        for i, area in areas:
            if area > 0:
                totals[i].append(value * (area / poly.area))
    gap = fsum(gaps)
    tolerance = max(.01, 1e-9 * fsum(poly.area for poly in source))
    if check_source and gap > tolerance:
        raise ValueError(f"Source and target domains differ by {gap:g} m²")
    return [fsum(totals[i]) for i in range(len(target))], gap


def construct(lake, h, historical, physical_source, historical_biomass):
    start = perf_counter()
    rows = sorted(partition(lake, h), key=lambda row: row[0])
    ids = [row[0] for row in rows]
    if len(ids) != len(set(ids)):
        raise ValueError("Duplicate population identifier")
    polys = [row[-1] for row in rows]
    areas = [poly.area for poly in polys]
    summed = fsum(areas)
    union = shapely.coverage_union_all(polys)
    tolerance = max(.01, lake.area * 1e-9)
    discrepancy = lake.symmetric_difference(union).area
    if not union.is_valid or abs(union.area - summed) > tolerance or discrepancy > tolerance:
        raise ValueError("Invalid, overlapping or incomplete aquatic coverage")
    stock, mapping_gap = project_extensive(historical, polys, historical_biomass)
    area_km2 = [area / 1e6 for area in areas]
    positions = [poly.representative_point() for poly in polys]
    # Same northing-based sectors across every refined grid.
    north_max = physical_source["northMax"]
    south_min = physical_source["southMin"]
    cells = [dict(id=key, areaKm2=area_km2[i], initialBiomassKg=stock[i],
                  position=dict(y=225 + (physical_source["midpoint"] - positions[i].y) * physical_source["scale"]),
                  sector="north" if positions[i].y >= north_max else "south" if positions[i].y <= south_min else "center",
                  cellId=cell_id(h, x, y), xIndex=x, yIndex=y, nominalAreaM2=h*h, wetFraction=areas[i]/(h*h),
                  componentsInCell=count, centroidM=list(poly.centroid.coords[0]),
                  representativeM=list(positions[i].coords[0]))
             for i, (key, x, y, count, poly) in enumerate(rows)]
    by_cell = defaultdict(list)
    for i, (_, x, y, _, _) in enumerate(rows):
        by_cell[x, y].append(i)
    neighbors = {key: {"neighbors": []} for key in ids}
    edges = []
    geometry = []
    incident = {"historical-length": [0.] * len(rows), "fick-grid-normal": [0.] * len(rows)}
    skew, outside, fragmented, tiny_contacts = [], sum(not p.covers(p.centroid) for p in polys), 0, 0
    for i, (_, x, y, _, poly) in enumerate(rows):
        sides = [((x+1, y), [(x+1, y), (x+1, y+1)]), ((x, y+1), [(x, y+1), (x+1, y+1)])]
        for axis, (adjacent, endpoints) in enumerate(sides):
            side = LineString([(n*h, m*h) for n, m in endpoints])
            left = poly.intersection(side)
            for j in by_cell.get(adjacent, ()):
                common = left.intersection(polys[j].intersection(side))
                length = common.length
                if 0 < length <= EDGE_EPS:
                    tiny_contacts += 1
                if length <= EDGE_EPS:
                    continue
                a, b = sorted((i, j))
                neighbors[ids[a]]["neighbors"].append(ids[b])
                neighbors[ids[b]]["neighbors"].append(ids[a])
                dx, dy = positions[j].x - positions[i].x, positions[j].y - positions[i].y
                skew.append(abs((dy, dx)[axis]) / hypot(dx, dy))
                fragmented += common.geom_type != "LineString"
                # Orthogonal nominal grid centres are separated by h. On cut cells
                # this is a two-point approximation, with its geometry errors recorded.
                coefficients = {"historical-length": .05 * length / 1000, "fick-grid-normal": length / h}
                for profile, coefficient in coefficients.items():
                    for k in (a, b):
                        incident[profile][k] += coefficient / area_km2[k]
                identifier = f"e:{a}:{b}"
                edges.append(dict(id=identifier, **{"from": a, "to": b}, lengthM=length,
                                  normalDistanceM=h, conductance=coefficients["historical-length"],
                                  conductancePerDiffusivity=coefficients["fick-grid-normal"]))
                geometry.append((identifier, mapping(common)))
    edges.sort(key=lambda edge: (edge["from"], edge["to"]))
    lake_map = {"type": "FeatureCollection", "features": [
        {"type": "Feature", "id": key, "properties": {"index": i},
         "geometry": mapping(transform(TO_WGS, poly))} for i, (key, _, _, _, poly) in enumerate(rows)]}
    geographic_seconds = perf_counter() - start
    index = CellIndex(list(zip(ids, polys)))
    nets = []
    net_rates = [0.] * len(rows)
    cell_index = {key: i for i, key in enumerate(ids)}
    for net in FISHING["geometries"]:
        vertices = net["metric"]
        node_id = next(site["nodeId"] for site in NAVIGATION["sites"] if site["id"] == net["siteId"])
        arrival = next(node["metric"] for node in NAVIGATION["nodes"] if node["id"] == node_id)
        qualified = qualify(lake, index, vertices, arrival, TO_WGS)
        if qualified["unassignedKm"] > 1e-9 or abs(qualified["lengthKm"] - net["lengthKm"]) > 1e-9:
            raise ValueError(f"Net {net['id']} lost aquatic length")
        for portion in qualified["portions"]:
            if portion["cellId"]:
                i = cell_index[portion["cellId"]]
                net_rates[i] += .05 * portion["lengthKm"] / area_km2[i]
        nets.append({**net, **qualified, "provenance": f"{net['provenance']} · réintersection H-{h}"})
    stats = dict(areaErrorM2=summed - lake.area, symmetricDifferenceM2=discrepancy, toleranceM2=tolerance,
                 historicalOverlapErrorM2=mapping_gap, areaMeanM2=summed/len(rows), areaQuantilesM2=quantiles(areas),
                 wetFractionQuantiles=quantiles([cell["wetFraction"] for cell in cells]),
                 belowFourM2=sum(a < 4 for a in areas), belowOnePercent=sum(a < .01*h*h for a in areas),
                 isolated=sum(not v["neighbors"] for v in neighbors.values()),
                 lambdaQuantiles={key: quantiles(v) for key, v in incident.items()},
                 maxLambda={key: max(v) for key, v in incident.items()},
                 minExchangeDays={key: 1/max(v) if max(v) else None for key, v in incident.items()},
                 fastExchangesBelowOneHour={key: sum(rate > 24 for rate in v) for key, v in incident.items()},
                 maxFishingRatePerDayThreeNets=max(net_rates),
                 representativeSkewSine=quantiles(skew) if skew else {},
                 centroidsOutside=outside, fragmentedInterfaces=fragmented,
                 subToleranceInterfaces=tiny_contacts)
    graph = dict(cells=cells, edges=edges, nets=nets)
    exact = dict(crs="EPSG:32628", populations=[mapping(p) for p in polys], interfaces=dict(geometry))
    metrics = dict(generationSeconds=geographic_seconds, netIntersectionSeconds=perf_counter() - start - geographic_seconds)
    return graph, exact, lake_map, stats, len(wet_components(neighbors)), metrics


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--resolutions", nargs="+", type=int, default=[500, 250, 100, 50])
    args = parser.parse_args()
    if ACTUAL != EXPECTED:
        raise SystemExit(f"Unqualified GIS environment: {ACTUAL} (expected {EXPECTED})")
    public = ROOT / "web/apps/frontend/public/geography"
    hydro, historical, pure = [path.read_bytes() for path in (H, public / "guiers-native-parts.geojson",
                                                             public / "guiers-native-pure.json")]
    hydro = hydro.replace(b"\r\n", b"\n")
    hydro = hydro.replace(b"\r\n", b"\n")
    if list(map(digest, (hydro, historical, pure))) != [REFERENCE[key] for key in ("hydroSha256", "partsSha256", "pureSha256")]:
        raise SystemExit("Historical HydroLAKES inputs failed the frozen fingerprints")
    lake = transform(TO_UTM, shape(json.loads(hydro)["geometry"]))
    old_by_id = {f["properties"]["node_id"]: transform(TO_UTM, shape(f["geometry"]))
                 for f in json.loads(historical)["features"]}
    baseline = json.loads(pure)["populations"]
    old = [old_by_id[cell["id"]] for cell in baseline]
    stock = [cell["initialBiomassKg"] for cell in baseline]
    y0, y1 = lake.bounds[1::2]
    sector_definition = dict(northMax=y1-(y1-y0)/3, southMin=y0+(y1-y0)/3, midpoint=(y0+y1)/2, scale=410/(y1-y0))
    for h in args.resolutions:
        if h <= 0 or h == 1000:
            raise SystemExit("Use a positive resolution distinct from historical H-1000")
        graph, exact, display, stats, components, metrics = construct(lake, h, old, sector_definition, stock)
        resources = {"graph.json": encode(graph), "metric.json": encode(exact), "map.geojson": encode(display)}
        fingerprints = {name: digest(data) for name, data in resources.items()}
        identity = dict(id=f"H-{h}", resolutionM=h, version=1, contourSha256=REFERENCE["hydroSha256"],
                        navigationId=FISHING["graphId"], metricCrs="EPSG:32628", originM=[0, 0],
                        populationCount=len(graph["cells"]), interfaceCount=len(graph["edges"]),
                        areaKm2=fsum(cell["areaKm2"] for cell in graph["cells"]), components=components,
                        geometrySha256=fingerprints["metric.json"], graphSha256=fingerprints["graph.json"],
                        diffusionSha256=digest(encode([(edge["conductance"], edge["conductancePerDiffusivity"])
                                                        for edge in graph["edges"]])))
        manifest = dict(**identity, source="HydroLAKES v1.0 · 1520", environment=ACTUAL,
                        diagnostics=stats, files=fingerprints)
        target = args.out / identity["id"]
        if (target / "manifest.json").exists():
            if json.loads((target / "manifest.json").read_bytes()) != manifest or any(
                not (target / name).is_file() or digest((target / name).read_bytes()) != fingerprint
                for name, fingerprint in fingerprints.items()
            ):
                raise SystemExit(f"Existing reference differs: {target}. Generate in another directory.")
        else:
            target.mkdir(parents=True, exist_ok=True)
            for name, data in resources.items():
                (target / name).write_bytes(data)
            (target / "manifest.json").write_bytes(encode(manifest))
        (target / "generation.json").write_bytes(encode(metrics))
        print(json.dumps(dict(**identity, **metrics, diagnostics=stats)), flush=True)


if __name__ == "__main__":
    main()
