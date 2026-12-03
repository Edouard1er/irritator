import json
import unittest

from shapely import transform
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box, shape

from build_navigation import CELLS, CellIndex, H, PROJECT, ROOT, build, components, public_graph


class NavigationGeometry(unittest.TestCase):
    def graph(self, water):
        nodes, edges = build(water, CellIndex([]), lambda x, y: (x, y))
        for node in nodes:
            self.assertTrue(water.contains(Point(node["metric"])))
        for edge in edges:
            line = LineString(edge["metric"])
            self.assertTrue(water.covers(line))
            self.assertTrue(water.contains(Point(edge["metric"][1])))
            self.assertAlmostEqual(line.length, edge["lengthM"], places=6)
            self.assertGreater(edge["interfaceLengthM"], 0)
        return nodes, edges

    def test_concavity(self):
        water = Polygon([(0, 0), (3, 0), (3, 3), (2, 3), (2, 1), (1, 1), (1, 3), (0, 3)])
        self.assertFalse(water.covers(LineString([(0.5, 2), (2.5, 2)])))
        self.assertEqual(len(components(*self.graph(water))), 1)

    def test_hole(self):
        water = Polygon(box(0, 0, 6, 6).exterior.coords, [box(2, 2, 4, 4).exterior.coords])
        self.assertFalse(water.covers(LineString([(1, 3), (5, 3)])))
        self.assertEqual(len(components(*self.graph(water))), 1)

    def test_multi_and_point_contact(self):
        water = MultiPolygon([box(0, 0, 1, 1), box(1, 1, 2, 2), box(3, 3, 4, 4)])
        self.assertEqual([len(g) for g in components(*self.graph(water))], [2, 2, 2])
        self.assertTrue(water.covers(Point(1, 1)))
        self.assertFalse(water.contains(Point(1, 1)))

    def test_narrow_shared_interface(self):
        water = box(0, 0, 1, 1).union(box(1, 0.99, 2, 1.01))
        _, edges = self.graph(water)
        self.assertTrue(any(0 < edge["interfaceLengthM"] < 0.025 for edge in edges))
        self.assertEqual(len(components(*self.graph(water))), 1)

    def test_boundary_assignment_and_unmapped(self):
        index = CellIndex([("C2", box(0, 0, 1, 1)), ("C1", box(1, 0, 2, 1))])
        portions = index.portions([(1, -0.5), (1, 1.5)], lambda x, y: (x, y))
        self.assertEqual([(p["cellId"], p["fromM"], p["toM"], p["boundaryTie"]) for p in portions],
                         [(None, 0, .5, False), ("C1", .5, 1.5, True), (None, 1.5, 2, False)])

    def test_public_asset(self):
        graph = json.loads((ROOT / "web/packages/contracts/guiers-navigation.json").read_bytes())
        self.assertEqual(graph, json.loads(json.dumps(public_graph())))
        water = transform(shape(json.loads(H.read_bytes())["geometry"]), PROJECT, interleaved=False)
        self.assertEqual(graph["components"], [len(g) for g in components(graph["nodes"], graph["edges"])])
        for key in ("nodes", "edges", "sites"):
            self.assertEqual(len(graph[key]), len({item["id"] for item in graph[key]}))
        cell_ids = {feature["properties"]["node_id"] for feature in json.loads(CELLS.read_bytes())["features"]}
        self.assertEqual(len(cell_ids), 449)
        self.assertTrue(all(node["cellId"] is None or node["cellId"] in cell_ids for node in graph["nodes"]))
        nodes = {item["id"]: item for item in graph["nodes"]}
        for edge in graph["edges"]:
            self.assertEqual(edge["metric"][0], nodes[edge["from"]]["metric"])
            self.assertEqual(edge["metric"][-1], nodes[edge["to"]]["metric"])
            self.assertTrue(water.covers(LineString(edge["metric"])))
            self.assertAlmostEqual(sum(edge["legLengthsM"]), edge["lengthM"], places=6)
            self.assertAlmostEqual(sum(p["toM"] - p["fromM"] for p in edge["portions"]),
                                   edge["lengthM"], places=6)
            self.assertTrue(all(p["cellId"] is None or p["cellId"] in cell_ids for p in edge["portions"]))
        for site in graph["sites"]:
            self.assertTrue(water.contains(Point(nodes[site["nodeId"]]["metric"])))


if __name__ == "__main__":
    unittest.main()
