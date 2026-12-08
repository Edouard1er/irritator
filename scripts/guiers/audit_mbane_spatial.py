"""Audit published geometries independently against the original HydroLAKES outline."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
from statistics import mean, median

from pyproj import Geod, Transformer
from shapely import segmentize, transform
from shapely.geometry import LineString, Point, Polygon, shape


ROOT = Path(__file__).resolve().parents[2]
CONTRACTS = ROOT / "web/packages/contracts"
SOURCE = ROOT / "web/apps/frontend/data/geography/guiers-hydrolakes-1520.original.geojson"
project = Transformer.from_crs(4326, 32628, always_xy=True).transform
geod = Geod(ellps="WGS84")


def metrics(values):
    return dict(count=len(values), minimum=min(values), maximum=max(values), mean=mean(values), median=median(values))


def audit(native, workshop=None):
    source = SOURCE.read_bytes()
    domain = transform(shape(json.loads(source)["geometry"]), project, interleaved=False)
    graph = json.loads((CONTRACTS / "guiers-navigation.json").read_bytes())
    catalog = json.loads((CONTRACTS / "guiers-mbane-spatial.json").read_bytes())
    assert sha256(source).hexdigest() == graph["domainSha256"] == catalog["domainSha256"]
    extra = json.loads(workshop.read_bytes()) if workshop else dict(nodes=[], edges=[], sites=[])
    if workshop:
        for key in ("graphId", "domainSha256", "ecologicalGeometrySha256"):
            assert extra[key] == catalog[key]
    nodes = {node["id"]: node for node in graph["nodes"] + catalog["nodes"] + extra["nodes"]}
    assert all(domain.contains(Point(node["metric"])) for node in nodes.values())
    distances = []
    blocked_chords = []
    edges = {edge["id"]: edge for edge in graph["edges"] + catalog["edges"] + extra["edges"]}
    for edge in edges.values():
        metric_line = LineString(edge["metric"])
        reconstructed = LineString([project(*position) for position in edge["coordinates"]])
        assert domain.covers(metric_line), edge["id"]
        assert domain.covers(reconstructed), edge["id"]
        # The browser interpolates each leg linearly in WGS84. Test that
        # rendered curve in the metric domain at intervals below six metres.
        sampled = transform(segmentize(LineString(edge["coordinates"]), .00005), project, interleaved=False)
        assert domain.covers(sampled), edge["id"]
        chord = LineString([edge["metric"][0], edge["metric"][-1]])
        if not domain.covers(chord):
            blocked_chords.append(dict(edge=edge["id"], terrestrialLengthM=chord.difference(domain).length))
        assert abs(metric_line.length - edge["lengthM"]) < 1e-6, edge["id"]
        legs = [LineString([a, b]).length for a, b in zip(edge["metric"], edge["metric"][1:])]
        assert all(abs(length - reported) < 1e-6 for length, reported in zip(legs, edge["legLengthsM"], strict=True))
        spherical = geod.line_length(*zip(*edge["coordinates"]))
        distortion = abs(metric_line.length / spherical - 1)
        assert distortion < .001, edge["id"]
        distances.append(distortion)

    zones = {zone["id"]: Polygon([project(*p) for p in zone["polygon"]]) for zone in catalog["zones"]}
    assert len(zones) == 20
    for identifier, polygon in zones.items():
        assert polygon.is_valid and polygon.area > 0 and domain.covers(polygon), identifier
        members = [net for net in catalog["geometries"] if net["zoneId"] == identifier]
        assert len(members) == 2, identifier
        for net in members:
            line = LineString(net["metric"])
            assert polygon.covers(line) and domain.covers(line), net["id"]
            assert abs(line.length / 1000 - net["lengthKm"]) < 1e-9
            for parts in (net["portions"], catalog["h500"]["portions"][net["id"]]):
                assert all(part["cellId"] and part["lengthKm"] > 0 for part in parts), net["id"]
                assert abs(sum(part["lengthKm"] for part in parts) - net["lengthKm"]) < 1e-9, net["id"]

    ports = [Point(project(*port["coordinates"])) for port in catalog["ports"]]
    minimum = min(port.distance(other) for i, port in enumerate(ports) for other in ports[i + 1:])
    assert len(ports) == 20 and minimum > 395
    assert all(domain.contains(port) and domain.boundary.distance(port) <= 2.01 for port in ports)
    new_ports = []
    for site in extra["sites"]:
        bank = Point(project(*site["shore"]))
        launch = Point(project(*site["coordinates"]))
        access = edges[site["approachEdgeId"]]
        assert bank.distance(domain.boundary) < 1e-6, site["id"]
        assert abs(bank.distance(launch) - 2) < 1e-6, site["id"]
        assert nodes[site["nodeId"]]["coordinates"] == site["coordinates"] == access["coordinates"][0]
        assert access["from"] == site["nodeId"] and access["to"] in nodes
        assert nodes[access["to"]]["coordinates"] == access["coordinates"][-1]
        assert all(launch.distance(other) > 395 for other in ports + new_ports)
        new_ports.append(launch)
    distances_native = []
    if native:
        for run in json.loads(native.read_bytes())["cases"]:
            trips, sessions, boats = [], [], []
            for boat in run["routes"]:
                by_net = {row["nativeNetId"]: row.get("sessionId", row["cycleId"]) for row in run["assignments"]
                          if row["boatId"] == boat["id"]}
                session_distances = {}
                for trip in boat["trips"]:
                    length = 0.
                    for segment in trip["segments"]:
                        edge = edges[segment["edgeId"]]
                        duration = edge["lengthM"] / (trip["speedKmh"] * 24000)
                        assert abs(segment["toDay"] - segment["fromDay"] - duration) < 1e-12
                        fraction = (min(segment["toDay"], run["input"]["configuration"]["endDay"]) - segment["fromDay"]) / duration
                        length += edge["lengthM"] * min(1, fraction)
                    assert abs(length - trip["lengthM"]) < 1e-6
                    trip_km = length / 1000
                    trips.append(trip_km)
                    session = by_net[trip["netId"]]
                    session_distances[session] = session_distances.get(session, 0) + trip_km
                sessions.extend(session_distances.values())
                boats.append(boat["distanceKm"])
            if trips:
                distances_native.append(dict(case=run["label"], runId=run["runId"], tripsKm=metrics(trips),
                                             sessionsKm=metrics(sessions), boatsKm=metrics(boats)))
    return dict(edges=len(edges), maximumUtmRelativeError=max(distances), ports=len(ports), minimumPortSeparationM=minimum,
                workshopAccesses=len(new_ports),
                zones=len(zones), nets=len(catalog["geometries"]), domainAreaKm2=domain.area / 1e6,
                nauticalNodes=len(nodes), components=graph["components"],
                blockedChords=blocked_chords, nativeDistances=distances_native,
                geographicDecisions=catalog["geographicDecisions"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--native", type=Path, help="Native campaign evidence for 02D")
    parser.add_argument("--workshop", type=Path, help="Additional qualified Mbane shoreline accesses")
    args = parser.parse_args()
    report = audit(args.native, args.workshop)
    args.out.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{report['edges']} arêtes, {report['ports']} ports, {report['zones']} zones")
