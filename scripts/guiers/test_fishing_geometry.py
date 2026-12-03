"""Analytical and invalid configurations for the 8B fixed net geometry."""

import argparse
import json
from pathlib import Path
import unittest

from shapely.geometry import MultiPolygon, Polygon, box

from build_fishing_geometry import catalog, qualify
from build_navigation import CellIndex


WATER = box(0, -1000, 3000, 1000)
VERTICES = [(0, 0), (2000, 0)]
DISPLAY_FIXTURE = lambda x, y: (x, y)


def fixture(split):
    limits = [(0, 800), (800, 1500), (1500, 2000)] if split else [(0, 2000)]
    index = CellIndex([(f"C{i + 1}", box(a, -500, b, 500)) for i, (a, b) in enumerate(limits)])
    return {"id": "G1", "zoneId": "Z1", "zoneName": "Fixture analytique", "siteId": "X2",
            "provenance": "Fixture analytique métrique", **qualify(WATER, index, VERTICES, (0, 0), DISPLAY_FIXTURE)}


class FishingGeometry(unittest.TestCase):
    def test_cells(self):
        for split, expected in [(False, [2]), (True, [0.8, 0.7, 0.5])]:
            result = fixture(split)
            self.assertEqual(result["lengthKm"], 2)
            self.assertEqual([p["lengthKm"] for p in result["portions"]], expected)
            self.assertEqual(result["unassignedKm"], 0)

    def test_boundary_and_gap(self):
        cells = CellIndex([("C2", box(0, 0, 1000, 500)), ("C1", box(0, -500, 1000, 0))])
        result = qualify(WATER, cells, VERTICES, (0, 0), DISPLAY_FIXTURE)
        self.assertEqual([(p["cellId"], p["boundaryTie"], p["lengthKm"]) for p in result["portions"]],
                         [("C1", True, 1), (None, False, 1)])
        self.assertEqual(result["unassignedKm"], 1)

    def test_outside_and_incompatible_site(self):
        outside = [(0, 0), (-1, 0)]
        with self.assertRaisesRegex(ValueError, "aquatic domain"):
            qualify(WATER, CellIndex([]), outside, (0, 0), DISPLAY_FIXTURE)
        with self.assertRaisesRegex(ValueError, "navigation arrival"):
            qualify(WATER, CellIndex([]), VERTICES, (1000, 0), DISPLAY_FIXTURE)

    def test_island_concavity_and_separate_parts(self):
        island = Polygon(WATER.exterior.coords, [box(500, -100, 1000, 100).exterior.coords])
        notch = WATER.difference(box(500, -1100, 1000, 100))
        disconnected = MultiPolygon([box(0, -500, 800, 500), box(900, -500, 2000, 500)])
        for domain in [island, notch, disconnected]:
            with self.subTest(domain=domain.geom_type), self.assertRaisesRegex(ValueError, "aquatic domain"):
                qualify(domain, CellIndex([]), VERTICES, (0, 0), DISPLAY_FIXTURE)

    def test_degenerate_non_simple_and_non_finite(self):
        invalid = [[(0, 0), (0, 0)], [(0, 0), (float("inf"), 0)],
                   [(0, 0), (2000, 0), (1000, 0)],
                   [(0, 0), (1000, 500), (1000, 0), (0, 500)]]
        for vertices in invalid:
            with self.subTest(vertices=vertices), self.assertRaises(ValueError):
                qualify(WATER, CellIndex([]), vertices, (0, 0), DISPLAY_FIXTURE)

    def test_public_catalog(self):
        public = catalog([])
        self.assertAlmostEqual(public["geometries"][0]["lengthKm"], public["geometries"][1]["lengthKm"], places=12)
        for geometry in public["geometries"]:
            self.assertEqual(geometry["unassignedKm"], 0)
            self.assertGreater(len(geometry["portions"]), 1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path)
    args = parser.parse_args()
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(FishingGeometry)
    test = unittest.TextTestRunner(verbosity=2).run(suite)
    if not test.wasSuccessful():
        raise SystemExit(1)
    if args.out:
        args.out.write_text(json.dumps({"fixed": fixture(False), "threeCells": fixture(True)}, indent=2) + "\n",
                            encoding="utf-8")
