"""Qualify fixed experimental net geometries against H and the 7C populations."""

import argparse
from hashlib import sha256
import json
from math import hypot, isfinite
from pathlib import Path
import sys
from time import perf_counter

from shapely import transform
from shapely.geometry import LineString, Point, shape

from build_navigation import CELLS, DISPLAY, H, LENGTH_TOL_M, PROJECT, ROOT, CellIndex


NAVIGATION = ROOT / "web/packages/contracts/guiers-navigation.json"
# Metric offsets from the operation point. These configurations are experimental.
DEFAULTS = [
    ("G1", "Z1", "Secteur central", "X2", [(0, 0), (0, -1000), (-600, -1800)]),
    ("G2", "Z2", "Secteur nord", "X4", [(0, 0), (0, 2000)]),
    ("G3", "Z2", "Secteur nord", "X4", [(0, 0), (-1000, 0)]),
]


def qualify(domain, ecology, vertices, arrival, display):
    if not 2 <= len(vertices) <= 64 or any(
        len(p) != 2 or not all(isinstance(v, (int, float)) and isfinite(v) for v in p)
        for p in vertices
    ):
        raise ValueError("Expected 2–64 finite metric points")
    if any(hypot(a[0] - b[0], a[1] - b[1]) <= LENGTH_TOL_M
           for a, b in zip(vertices, vertices[1:])):
        raise ValueError("Zero or sub-tolerance net segment")
    line = LineString(vertices)
    if not line.is_simple or line.is_closed:
        raise ValueError("The fixed net must be open and cannot cross or overlap itself")
    if not domain.covers(line):
        raise ValueError("The net must be entirely covered by the aquatic domain")
    if min(Point(arrival).distance(Point(p)) for p in (vertices[0], vertices[-1])) > LENGTH_TOL_M:
        raise ValueError("The navigation arrival must coincide with one endpoint of the net")
    intervals = ecology.portions(vertices, display)
    portions = [{
        "cellId": row["cellId"],
        "boundaryTie": row["boundaryTie"],
        "lengthKm": (row["toM"] - row["fromM"]) / 1000,
        "coordinates": [row["entry"], row["exit"]],
    } for row in intervals]
    if abs(sum(row["lengthKm"] for row in portions) * 1000 - line.length) > LENGTH_TOL_M:
        raise ValueError("Line and portion lengths do not reconcile")
    return {
        "metric": vertices,
        "coordinates": [display(*p) for p in vertices],
        "lengthKm": line.length / 1000,
        "portions": portions,
        "unassignedKm": sum(row["lengthKm"] for row in portions if row["cellId"] is None),
    }


def catalog(extra):
    source, cells_source = H.read_bytes(), CELLS.read_bytes()
    nav = json.loads(NAVIGATION.read_bytes())
    for key, data in [("domainSha256", source), ("ecologicalGeometrySha256", cells_source)]:
        if sha256(data).hexdigest() != nav[key]:
            raise ValueError(f"8A navigation graph and {key} disagree")
    domain = transform(shape(json.loads(source)["geometry"]), PROJECT, interleaved=False)
    cells = [(f["properties"]["node_id"], transform(shape(f["geometry"]), PROJECT, interleaved=False))
             for f in json.loads(cells_source)["features"]]
    ecology = CellIndex(cells)
    nodes = {n["id"]: n["metric"] for n in nav["nodes"]}
    arrivals = {s["id"]: nodes[s["nodeId"]] for s in nav["sites"]}
    geometries = []
    for identifier, zone, name, site, offsets in [*DEFAULTS, *extra]:
        if any(g["id"] == identifier for g in geometries):
            raise ValueError(f"Repeated geometry ID {identifier}")
        x, y = arrivals[site]
        vertices = [(x + dx, y + dy) for dx, dy in offsets]
        geometries.append({
            "id": identifier, "zoneId": zone, "zoneName": name, "siteId": site,
            **qualify(domain, ecology, vertices, (x, y), DISPLAY),
            "provenance": "Hypothèse expérimentale sur HydroLAKES H · EPSG:32628 · portions 7C",
        })
    return {
        "graphId": nav["id"], "metricCrs": nav["metricCrs"],
        "domainSha256": nav["domainSha256"], "ecologicalGeometrySha256": nav["ecologicalGeometrySha256"],
        "sites": nav["sites"], "geometries": geometries,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--extra", type=Path, help="JSON rows [id, zoneId, zoneName, siteId, offsetsInMetres]")
    args = parser.parse_args()
    start = perf_counter()
    result = catalog(json.loads(args.extra.read_bytes()) if args.extra else [])
    args.out.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n",
                        encoding="utf-8", newline="\n")
    print(json.dumps({"geometries": len(result["geometries"]), "intersectionAndBuildMs": (perf_counter() - start) * 1000}),
          file=sys.stderr)


if __name__ == "__main__":
    main()
