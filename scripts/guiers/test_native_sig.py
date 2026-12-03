import json
import unittest
from pathlib import Path

from shapely.geometry import Polygon, box

from audit_sig import MANIFEST, protected_output, read_hydro
from build_native_sig import (HYDRO, ROOT, native_enrichment, partition_report, read_native_cells,
                              synthetic_layers, typha_coverage)


class TestNativeSig(unittest.TestCase):
    def test_union_and_balance_across_parts(self):
        h = box(0, 0, 40, 10)
        cells = {f"C{i:04}": (box(x, 0, x + 10, 10), 100)
                 for i, x in enumerate(range(0, 40, 10))}
        t, summary = typha_coverage(h, cells, [
            box(1, 1, 3, 3), box(8, 0, 17, 5), box(12, -2, 22, 3),
        ])
        self.assertEqual([row["theoreticalTyphaAreaM2"] for row in t], [14, 44, 6, 0])
        self.assertEqual([row["theoreticalTyphaFraction"] for row in t], [.14, .44, .06, 0])
        self.assertEqual(summary["insideHM2"], 64)
        self.assertEqual(summary["unionAreaM2"], 84)
        self.assertEqual(summary["balanceErrorM2"], 0)
        self.assertEqual(summary["positivePopulations"], 3)

    def test_tiny_part_full_coverage_and_absence(self):
        h = box(10, 20, 10.01, 20.01)
        cells = {"C0000": (h, h.area)}
        self.assertEqual(typha_coverage(h, cells, None), (None, None))
        t, _ = typha_coverage(h, cells, [box(0, 0, 50, 50)])
        self.assertAlmostEqual(t[0]["theoreticalTyphaAreaM2"], .0001)
        self.assertEqual(t[0]["theoreticalTyphaFraction"], 1)

    def test_invalid_polygon_and_non_partition(self):
        h = box(0, 0, 10, 10)
        cells = {"C0000": (h, h.area)}
        with self.assertRaisesRegex(ValueError, "Self-intersection"):
            typha_coverage(h, cells, [Polygon([(0, 0), (1, 1), (0, 1), (1, 0)])])
        with self.assertRaisesRegex(ValueError, "ne pavent pas"):
            partition_report(h, {**cells, "C0001": (h, h.area)})

    def test_pinned_H_and_synthetic_villages(self):
        expected = json.loads(MANIFEST.read_bytes())
        h, _, _, _, fingerprint = read_hydro(HYDRO, expected["hydrolakes"])
        self.assertEqual(list(read_native_cells()), [f"C{i:04}" for i in range(449)])
        records, sources = synthetic_layers(h)
        report, no_package = native_enrichment(h, fingerprint, records, sources)
        self.assertFalse(report["packageProduced"])
        self.assertIsNone(no_package)
        _, package = native_enrichment(h, fingerprint, records, sources, synthetic=True)
        payload = json.loads(package["payload"])
        villages = payload["layers"]["villages"]
        self.assertFalse(payload["villages"][0]["insideH"])
        self.assertEqual([row["properties"]["name"] for row in villages], ["Rive témoin", "Rive témoin", None])
        self.assertEqual(villages[0]["geometry"]["coordinates"], list(records["villages"][0][1].coords[0]))
        self.assertEqual(len({row["id"] for row in villages}), 3)
        self.assertTrue(all(row["accessPoint"] is None and row["accessPoints"] == [] for row in payload["villages"]))

    def test_cannot_write_to_public_output(self):
        for path in (ROOT / "web/apps/frontend/public/geography/8b-sig",
                     ROOT / "build-graphe-8b-sig/native-sig",
                     Path("local-sig-guiers/../web/apps/frontend/public/native-sig")):
            with self.assertRaisesRegex(ValueError, "sous-dossier de local-sig-guiers"):
                protected_output(path)
