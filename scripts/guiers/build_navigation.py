"""Build the public experimental navigation graph from HydroLAKES H."""

import argparse
from collections import defaultdict
from hashlib import sha256
import json
from math import hypot
from pathlib import Path
import sys
from time import perf_counter

from pyproj import Transformer
from shapely import constrained_delaunay_triangles, transform
from shapely.geometry import LineString, Point, shape
from shapely.strtree import STRtree


ROOT = Path(__file__).resolve().parents[2]
H = ROOT / "web/apps/frontend/data/geography/guiers-hydrolakes-1520.original.geojson"
CELLS = ROOT / "web/apps/frontend/public/geography/guiers-native-parts.geojson"
PROJECT = Transformer.from_crs(4326, 32628, always_xy=True).transform
DISPLAY = Transformer.from_crs(32628, 4326, always_xy=True).transform
LENGTH_TOL_M = 1e-6


def parts(geometry, kind):
    if geometry.is_empty:
        return
    if geometry.geom_type == kind:
        yield geometry
    elif hasattr(geometry, "geoms"):
        for item in geometry.geoms:
            yield from parts(item, kind)


def coordinates(ring):
    return tuple(sorted(ring.coords[:-1]))


class CellIndex:
    def __init__(self, cells):
        self.ids = [identifier for identifier, _ in cells]
        self.geometries = [geometry for _, geometry in cells]
        self.index = STRtree(self.geometries)

    def owners(self, point):
        # Only cell assignment uses a tolerance on reconstructed 7C boundaries.
        return sorted(self.ids[i] for i in self.index.query(
            point, predicate="dwithin", distance=LENGTH_TOL_M))

    def portions(self, vertices, display):
        portions = []
        offset = 0.0
        for a, b in zip(vertices, vertices[1:]):
            leg = LineString([a, b])
            length = leg.length
            cuts = [0.0, length]
            for i in self.index.query(leg.buffer(LENGTH_TOL_M)):
                for interval in parts(leg.intersection(self.geometries[i]), "LineString"):
                    cuts.extend(leg.project(Point(p)) for p in (interval.coords[0], interval.coords[-1]))
            ordered = [0.]
            for cut in sorted(cuts):
                if cut > ordered[-1] + LENGTH_TOL_M and cut < length - LENGTH_TOL_M:
                    ordered.append(cut)
            ordered.append(length)
            for start, end in zip(ordered, ordered[1:]):
                owners = self.owners(leg.interpolate((start + end) / 2))
                portions.append({
                    "cellId": owners[0] if owners else None,
                    "boundaryTie": len(owners) > 1,
                    "fromM": offset + start, "toM": offset + end,
                    "entry": display(*leg.interpolate(start).coords[0]),
                    "exit": display(*leg.interpolate(end).coords[0]),
                })
            offset += length
        return portions


def build(domain, ecology, display):
    if domain.is_empty or not domain.is_valid or domain.geom_type not in {"Polygon", "MultiPolygon"}:
        raise ValueError("Expected a valid nonempty polygonal domain")
    triangles = sorted(
        (triangle for water in parts(domain, "Polygon")
         for triangle in constrained_delaunay_triangles(water).geoms),
        key=lambda triangle: coordinates(triangle.exterior),
    )
    nodes, edges = [], []
    centers = []
    interfaces = defaultdict(list)
    for i, triangle in enumerate(triangles):
        vertices = list(triangle.exterior.coords)
        center = triangle.centroid
        if not domain.contains(center) or not domain.covers(triangle):
            raise ValueError(f"Uncovered triangle {i}")
        centers.append(center.coords[0])
        owners = ecology.owners(center)
        nodes.append({"id": f"N{i:04}", "coordinates": display(*centers[-1]),
                      "metric": centers[-1], "cellId": owners[0] if owners else None})
        for a, b in zip(vertices, vertices[1:]):
            interfaces[tuple(sorted((a, b)))].append(i)
    for index, (side, adjacent) in enumerate(sorted(interfaces.items())):
        if len(adjacent) == 1:  # Shoreline, hole boundary, or external border.
            continue
        if len(adjacent) != 2:
            raise ValueError(f"Non-manifold interface at {side}")
        a, b = adjacent
        width = hypot(side[1][0] - side[0][0], side[1][1] - side[0][1])
        if width <= LENGTH_TOL_M:
            continue
        portal = tuple((u + v) / 2 for u, v in zip(*side))
        vertices = [centers[a], portal, centers[b]]
        line = LineString(vertices)
        if not domain.contains(Point(portal)) or not domain.covers(line):
            raise ValueError(f"Uncovered navigation edge at {side}")
        edges.append({
            "id": f"GN{index:04}", "from": nodes[a]["id"], "to": nodes[b]["id"],
            "directed": False, "access": "hypothetical", "constraints": [],
            "metric": vertices, "coordinates": [display(*p) for p in vertices],
            "lengthM": line.length,
            "legLengthsM": [LineString([x, y]).length for x, y in zip(vertices, vertices[1:])],
            "interfaceLengthM": width,
            "provenance": "H / triangulation contrainte / milieu du côté partagé",
            "portions": ecology.portions(vertices, display),
        })
    return nodes, edges


def components(nodes, edges):
    adjacent = {node["id"]: [] for node in nodes}
    for edge in edges:
        adjacent[edge["from"]].append(edge["to"])
        adjacent[edge["to"]].append(edge["from"])
    seen = set()
    groups = []
    for node in adjacent:
        if node in seen:
            continue
        queue = [node]
        seen.add(node)
        for current in queue:
            for neighbor in adjacent[current]:
                if neighbor not in seen:
                    seen.add(neighbor)
                    queue.append(neighbor)
        groups.append(queue)
    return sorted(groups, key=lambda group: (-len(group), group[0]))


def public_graph():
    source = H.read_bytes()
    cells_source = CELLS.read_bytes()
    domain = transform(shape(json.loads(source)["geometry"]), PROJECT, interleaved=False)
    cells = [(feature["properties"]["node_id"], transform(shape(feature["geometry"]), PROJECT, interleaved=False))
             for feature in json.loads(cells_source)["features"]]
    nodes, edges = build(domain, CellIndex(cells), DISPLAY)
    groups = components(nodes, edges)
    # These are interior positions of model triangles, selected for short demos.
    # Their coordinates come exclusively from the indexed navigation nodes.
    by_id = {node["id"]: node for node in nodes}
    sites = []
    # Use points spread along the north/south extent, in the main component.
    ranked = sorted(groups[0], key=lambda identifier: (by_id[identifier]["metric"][1], identifier))
    for i, fraction in enumerate((0.45, 0.60, 0.70, 0.81), start=1):
        node = by_id[ranked[round(fraction * (len(ranked) - 1))]]
        sites.append({"id": f"X{i}", "name": f"Point expérimental {i}", "nodeId": node["id"],
                      "coordinates": node["coordinates"], "type": "model-position",
                      "qualification": "experimental", "provenance": "Position intérieure d’un triangle de H",
                      "constraints": []})
    return {
        "schemaVersion": 1, "id": "guiers-H-8a", "metricCrs": "EPSG:32628",
        "provenance": "HydroLAKES v1.0, Hylak_id 1520",
        "domainSha256": sha256(source).hexdigest(),
        "ecologicalGeometrySha256": sha256(cells_source).hexdigest(),
        "hypotheses": [
            "Passage candidat couvert par H, profondeur et largeur utile inconnues.",
            "Accessibilité par catégorie de pirogue et autorisations de navigation et de pêche non évaluées.",
        ],
        "components": [len(group) for group in groups], "nodes": nodes, "edges": edges, "sites": sites,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    started = perf_counter()
    graph = public_graph()
    construction_ms = (perf_counter() - started) * 1000
    output = json.dumps(graph, separators=(",", ":")) + "\n"
    if str(args.out) == "-":
        print(output, end="")
    else:
        args.out.write_text(output, encoding="utf-8", newline="\n")
    print(json.dumps({"nodes": len(graph["nodes"]), "edges": len(graph["edges"]),
                      "components": graph["components"], "constructionMs": construction_ms}), file=sys.stderr)


if __name__ == "__main__":
    main()
