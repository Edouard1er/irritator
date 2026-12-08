import argparse
import json
from pathlib import Path

from pyproj import Transformer
from shapely import transform
from shapely.geometry import LineString, Point, shape
from shapely.ops import substring


ROOT = Path(__file__).resolve().parents[2]
CONTRACTS = ROOT / "web/packages/contracts"
PROJECT = Transformer.from_crs(4326, 32628, always_xy=True).transform


def read(filename):
    return json.loads(filename.read_text(encoding="utf-8"))


def projected(geometry):
    return transform(shape(geometry), PROJECT, interleaved=False)


def intervals(geometry, line):
    if geometry.is_empty:
        return
    if geometry.geom_type == "Point":
        distance = line.project(geometry)
        yield distance, distance
    elif geometry.geom_type == "LineString":
        distances = [line.project(Point(point)) for point in geometry.coords]
        yield min(distances), max(distances)
    else:
        for part in geometry.geoms:
            yield from intervals(part, line)


def qualify(directory):
    lake = read(ROOT / "web/apps/frontend/data/geography/guiers-hydrolakes-1520.original.geojson")
    water = projected(lake["geometry"]).buffer(1e-5)
    edges, sites, nets = {}, {}, {}
    for name in ("guiers-navigation", "guiers-mbane-spatial", "guiers-mbane-shore-access",
                 "guiers-fishing-geometries", "guiers-campaign-geometries"):
        data = read(CONTRACTS / f"{name}.json")
        for edge in data.get("edges", []):
            edges[edge["id"]] = (*[edge[key] for key in ("from", "to")], LineString(edge["metric"]))
        for site in data.get("sites", []) + data.get("ports", []):
            sites[site["id"]] = site["nodeId"]
        for net in data.get("geometries", []):
            nets[net["id"]] = transform(LineString(net["coordinates"]), PROJECT, interleaved=False)
    evidence = {}
    for path in sorted(directory.glob("*.mbane.json")):
        scenario = read(path)["scenario"]
        activity = scenario["result"]["result"]["activity"]
        polygons = [(rule, projected(rule["geometry"])) for rule in scenario["reserves"]
                    if rule.get("enabled", True) and "geometry" in rule]
        horizon = activity["endDay"]
        segments = 0
        checked_edges = set()
        for boat in activity["boats"]:
            node = sites[boat["initialSite"]]
            for trip in boat["trips"]:
                assert node == sites[trip["origin"]], (path.name, boat["id"], trip["tripId"])
                for row in trip["segments"]:
                    edge_id = row["edgeId"]
                    start, finish, line = edges[edge_id]
                    if row["reversed"]:
                        start, finish, line = finish, start, line.reverse()
                    assert node == start, (path.name, boat["id"], edge_id)
                    node = finish
                    if edge_id not in checked_edges:
                        assert water.covers(line), (path.name, edge_id, "hors eau")
                        checked_edges.add(edge_id)
                    begin = row["fromDay"]
                    end = min(horizon, row["toDay"])
                    duration = row["toDay"] - begin
                    traversed = substring(line, 0, (end - begin) / duration, normalized=True)
                    for rule, perimeter in polygons:
                        if rule["policy"] != "fishing-and-navigation":
                            continue
                        for low, high in intervals(traversed.intersection(perimeter), line):
                            enters = begin + low / line.length * duration
                            leaves = begin + high / line.length * duration
                            assert (leaves < rule["startDay"] or
                                    (rule["endDay"] is not None and enters >= rule["endDay"])), (
                                path.name, boat["id"], edge_id, rule["id"], enters, leaves)
                    segments += 1
        deployments = 0
        for net in activity["nets"]:
            for event in net["events"]:
                if event["kind"] != "deploy":
                    continue
                for rule, perimeter in polygons:
                    if (rule["application"]["mode"] == "strict" and rule["startDay"] <= event["day"]
                            and (rule["endDay"] is None or event["day"] < rule["endDay"])):
                        assert nets[net["geometryId"]].intersection(perimeter).length < 1e-6, (
                            path.name, net["id"], rule["id"])
                deployments += 1
        evidence[scenario["id"]] = {"segments": segments, "edges": len(checked_edges), "deployments": deployments}
    return evidence


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    args = parser.parse_args()
    results = qualify(args.directory)
    assert results, "Aucun résultat natif à contrôler."
    print(json.dumps(results, indent=2, ensure_ascii=False))
