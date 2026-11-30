#!/usr/bin/env python3
"""Prépare le domaine métrique à partir du seul extrait ouvert HydroLAKES."""

import argparse
import json
from pathlib import Path
from tempfile import NamedTemporaryFile

from audit_sig import MANIFEST, cut_domain, cut_lines_wgs84, display_geometry, grid, json_file, north_mask, read_hydro


# Seuil fourni comme paramètre de recherche dans la mission V2.2, § 6.
SOUTH_NORTHING_M = 1767012.9478467978


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--hydro", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    hydro, _, _, source, hydro_sha = read_hydro(args.hydro, manifest["hydrolakes"])
    mask = north_mask(hydro, SOUTH_NORTHING_M)
    retained, removed, crossings, balance = cut_domain(hydro, mask)
    grids, graphs = {}, {}
    for resolution in (1000, 500):
        for name, water in (("H", hydro), ("HP", retained)):
            graph = {}
            payload, _ = grid(water, resolution, graphs=graph)
            graphs[f"{name}_{resolution}"] = graph["parts"]
            if name == "HP":
                grids[resolution] = payload
    args.out.parent.mkdir(parents=True, exist_ok=True)
    bundle = dict(kind="irritator.guiers.experiment-perimeter", version=1, hydroSha256=hydro_sha,
        source=source, provenance=dict(source="Mission V2.2, § 6 (seuil numérique fourni par le doctorant)",
            method="Intersection HydroLAKES 1520 avec le demi-plan nord", status="candidate_manual_review_required",
            crs="EPSG:32628", southNorthingM=SOUTH_NORTHING_M, **balance),
        geometry=display_geometry(retained), mask=display_geometry(mask), removed=display_geometry(removed),
        cut=cut_lines_wgs84(crossings), grids=grids, graphs=graphs)
    with NamedTemporaryFile(dir=args.out.parent, prefix="perimeter-", suffix=".tmp", delete=False) as file:
        temporary = Path(file.name)
    try:
        json_file(temporary, bundle)
        temporary.replace(args.out)
    finally:
        temporary.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
