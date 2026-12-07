"""Publish a reproducible set of experimental campaign fishing placements on H."""

import argparse
from hashlib import sha256
import json
from math import cos, radians, sin
from pathlib import Path
import sys

from shapely import transform
from shapely.geometry import shape

from build_fishing_geometry import NAVIGATION, qualify
from build_navigation import CELLS, DISPLAY, H, PROJECT, CellIndex, components


def build():
    source, cell_source = H.read_bytes(), CELLS.read_bytes()
    graph = json.loads(NAVIGATION.read_bytes())
    if (sha256(source).hexdigest() != graph["domainSha256"] or
            sha256(cell_source).hexdigest() != graph["ecologicalGeometrySha256"]):
        raise ValueError("Incompatible spatial references")
    domain = transform(shape(json.loads(source)["geometry"]), PROJECT, interleaved=False)
    ecology = CellIndex([
        (feature["properties"]["node_id"],
         transform(shape(feature["geometry"]), PROJECT, interleaved=False))
        for feature in json.loads(cell_source)["features"]
    ])
    connected = set(components(graph["nodes"], graph["edges"])[0])
    nodes = sorted((n for n in graph["nodes"] if n["id"] in connected and n["cellId"]),
                   key=lambda node: (node["metric"][1], node["id"]))
    south, north = nodes[0]["metric"][1], nodes[-1]["metric"][1]
    sites, geometries = [], []
    for band in range(12):
        target = south + (north - south) * (band + .5) / 12
        candidates = (node for node in nodes
                      if abs(node["metric"][1] - target) < (north - south) / 24)
        selected = []
        for node in sorted(candidates, key=lambda item: (abs(item["metric"][1] - target), item["id"])):
            zone_id, zone_name = [("sud", "Sud"), ("centre", "Centre"), ("nord", "Nord")][band // 4]
            if node["cellId"] in selected:
                continue
            site_id = node["id"]
            x, y = node["metric"]
            options = []
            for length in (1000, 2000):
                for bearing in range(0, 360, 45):
                    angle = radians(bearing)
                    endpoint = [x + length * sin(angle), y + length * cos(angle)]
                    try:
                        result = qualify(domain, ecology, [node["metric"], endpoint], node["metric"], DISPLAY)
                    except ValueError:
                        continue
                    if result["unassignedKm"] > 1e-9:
                        continue
                    options.append({"id": f"{site_id}-{length}-{bearing}", "siteId": site_id,
                                    "zoneId": zone_id, "zoneName": zone_name,
                                    "provenance": "Placement expérimental sur H · EPSG:32628 · portions 7C",
                                    **result})
                    if sum(item["id"].split("-")[1] == str(length) for item in options) == 2:
                        break
            if any(item["lengthKm"] > 1.999 for item in options):
                selected.append(node["cellId"])
                sites.append({"id": site_id, "nodeId": site_id, "coordinates": node["coordinates"],
                              "name": f"Site de pêche {site_id}", "type": "campaign-fishing",
                              "qualification": "experimental", "provenance": "Nœud nautique existant de H",
                              "constraints": []})
                geometries.extend(options)
                if len(selected) == 2:
                    break
    return {"graphId": graph["id"], "domainSha256": graph["domainSha256"],
            "ecologicalGeometrySha256": graph["ecologicalGeometrySha256"],
            "sites": sites, "geometries": geometries}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path)
    args = parser.parse_args()
    payload = json.dumps(build(), ensure_ascii=True, separators=(",", ":")) + "\n"
    if args.out:
        args.out.write_text(payload, encoding="utf-8", newline="\n")
    else:
        sys.stdout.write(payload)
