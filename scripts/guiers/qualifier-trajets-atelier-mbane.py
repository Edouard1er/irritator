"""Audit des trajectoires natives avec les interfaces C de PROJ et GEOS."""
import argparse
import ctypes as c
import json
import os
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
CONTRACTS = ROOT / "web/packages/contracts"


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def bind(library, name, result, *arguments):
    function = getattr(library, name)
    function.restype = result
    function.argtypes = arguments
    return function


class Coordinate(c.Structure):
    _fields_ = [(axis, c.c_double) for axis in ("x", "y", "z", "t")]


def audit(library, geos_directory, proj_directory, proj_data):
    geos_loader = os.add_dll_directory(str(geos_directory))
    proj_loader = os.add_dll_directory(str(proj_directory))
    geos = c.CDLL(str(next(geos_directory.glob("geos_c*.dll"))))
    proj = c.CDLL(str(next(proj_directory.glob("proj_9*.dll"))))
    pointer, string, real, integer = c.c_void_p, c.c_char_p, c.c_double, c.c_int
    proj_context = bind(proj, "proj_context_create", pointer)()
    bind(proj, "proj_context_set_search_paths", None, pointer, integer, c.POINTER(string))(
        proj_context, 1, (string * 1)(os.fsencode(proj_data)))
    raw_projection = bind(proj, "proj_create_crs_to_crs", pointer, pointer, string, string, pointer)(
        proj_context, b"EPSG:4326", b"EPSG:32628", None)
    assert raw_projection, "Projection EPSG:32628 indisponible."
    projection = bind(proj, "proj_normalize_for_visualization", pointer, pointer, pointer)(proj_context, raw_projection)
    transform = bind(proj, "proj_trans", Coordinate, pointer, integer, Coordinate)
    context = bind(geos, "GEOS_init_r", pointer)()
    builder = bind(geos, "GEOSGeoJSONReader_create_r", pointer, pointer)(context)
    from_geojson = bind(geos, "GEOSGeoJSONReader_readGeometry_r", pointer, pointer, pointer, string)
    buffer = bind(geos, "GEOSBuffer_r", pointer, pointer, pointer, real, integer)
    covers = bind(geos, "GEOSCovers_r", c.c_byte, pointer, pointer, pointer)
    intersects = bind(geos, "GEOSIntersects_r", c.c_byte, pointer, pointer, pointer)
    intersect = bind(geos, "GEOSIntersection_r", pointer, pointer, pointer, pointer)
    length = bind(geos, "GEOSLength_r", integer, pointer, pointer, c.POINTER(real))
    reverse = bind(geos, "GEOSReverse_r", pointer, pointer, pointer)
    substring = bind(geos, "GEOSLineSubstring_r", pointer, pointer, pointer, real, real)
    project = bind(geos, "GEOSProjectNormalized_r", real, pointer, pointer, pointer)
    empty = bind(geos, "GEOSisEmpty_r", c.c_byte, pointer, pointer)
    kind = bind(geos, "GEOSGeomTypeId_r", integer, pointer, pointer)
    start = bind(geos, "GEOSGeomGetStartPoint_r", pointer, pointer, pointer)
    finish = bind(geos, "GEOSGeomGetEndPoint_r", pointer, pointer, pointer)
    size = bind(geos, "GEOSGetNumGeometries_r", integer, pointer, pointer)
    item = bind(geos, "GEOSGetGeometryN_r", pointer, pointer, pointer, integer)
    destroy = bind(geos, "GEOSGeom_destroy_r", None, pointer, pointer)

    def metres(coordinates):
        if isinstance(coordinates[0], (float, int)):
            value = transform(projection, 1, Coordinate(*coordinates, 0, 0))
            return [value.x, value.y]
        return [metres(row) for row in coordinates]

    def build(geometry):
        shape = from_geojson(context, builder, json.dumps(geometry).encode("utf-8"))
        assert shape, "Géométrie source invalide."
        return shape

    def projected(geometry):
        return build({**geometry, "coordinates": metres(geometry["coordinates"])})

    def measure(line):
        output = real()
        assert length(context, line, c.byref(output)) == 1
        return output.value

    def crossing(geometry, line):
        if empty(context, geometry):
            return
        geometry_type = kind(context, geometry)
        if geometry_type == 0:
            f = project(context, line, geometry)
            assert 0 <= f <= 1
            yield f, f
        elif geometry_type == 1:
            a, b = start(context, geometry), finish(context, geometry)
            bounds = sorted(project(context, line, point) for point in (a, b))
            destroy(context, a)
            destroy(context, b)
            assert 0 <= bounds[0] <= bounds[1] <= 1
            yield bounds
        else:
            for index in range(size(context, geometry)):
                yield from crossing(item(context, geometry, index), line)

    lake = read(ROOT / "web/apps/frontend/data/geography/guiers-hydrolakes-1520.original.geojson")
    shoreline = projected(lake["geometry"])
    water = buffer(context, shoreline, 1e-5, 8)
    edges, sites = {}, {}
    for source in ("guiers-navigation", "guiers-mbane-spatial", "guiers-mbane-shore-access"):
        table = read(CONTRACTS / (source + ".json"))
        for edge in table["edges"]:
            line = build({"type": "LineString", "coordinates": edge["metric"]})
            edges[edge["id"]] = edge["from"], edge["to"], line, reverse(context, line)
        for site in table.get("sites", []) + table.get("ports", []):
            sites[site["id"]] = site["nodeId"]
    covered = set()
    cases = {}
    index = read(library / "index.json")
    for entry in index:
        scenario = read(library / entry["file"])["scenario"]
        if not scenario.get("result"):
            continue
        activity = scenario["result"]["result"]["activity"]
        rules = [(rule, projected(rule["geometry"])) for rule in scenario["reserves"]
                 if rule.get("enabled", True) and "geometry" in rule]
        segments, deployments, distinct = 0, 0, set()
        for boat in activity["boats"]:
            node = sites.get(boat["initialSite"], boat["initialSite"])
            for trip in boat["trips"]:
                assert node == sites.get(trip["origin"], trip["origin"]), (entry["id"], boat["id"], trip["tripId"])
                for segment in trip["segments"]:
                    edge_id = segment["edgeId"]
                    src, dest, geometry, backward = edges[edge_id]
                    if segment["reversed"]:
                        src, dest, geometry = dest, src, backward
                    assert node == src, (entry["id"], boat["id"], edge_id)
                    node = dest
                    distinct.add(edge_id)
                    if edge_id not in covered:
                        assert covers(context, water, geometry) == 1, (entry["id"], edge_id, "hors eau")
                        covered.add(edge_id)
                    begin, end = segment["fromDay"], segment["toDay"]
                    if trip.get("speedKmh"):
                        assert abs((end - begin) * 24 * trip["speedKmh"] * 1000 - measure(geometry)) < .001
                    for rule, perimeter in rules:
                        if rule["policy"] != "fishing-and-navigation":
                            continue
                        cut = min(1, (activity["endDay"] - begin) / (end - begin))
                        traversed = geometry if cut == 1 else substring(context, geometry, 0, max(0, cut))
                        if intersects(context, traversed, perimeter) == 1:
                            intersection = intersect(context, traversed, perimeter)
                            for low, high in crossing(intersection, geometry):
                                enters, leaves = begin + low * (end - begin), begin + high * (end - begin)
                                assert leaves < rule["startDay"] or (rule["endDay"] is not None and rule["endDay"] <= enters), (
                                    entry["id"], edge_id, rule["id"], enters, leaves)
                            destroy(context, intersection)
                        if cut != 1:
                            destroy(context, traversed)
                    segments += 1
        fishing = {row["id"]: build({"type": "LineString", "coordinates": row["metric"]})
                   for row in activity["geometries"]}
        for net in activity["nets"]:
            line = fishing[net["geometryId"]]
            assert covers(context, water, line) == 1, (entry["id"], net["id"], "filet hors eau")
            for event in net["events"]:
                if event["kind"] != "deploy":
                    continue
                for rule, perimeter in rules:
                    if (rule["application"]["mode"] == "strict" and rule["startDay"] <= event["day"]
                            and (rule["endDay"] is None or event["day"] < rule["endDay"])
                            and intersects(context, line, perimeter) == 1):
                        physical = intersect(context, line, perimeter)
                        assert measure(physical) < 1e-6, (entry["id"], net["id"], rule["id"])
                        destroy(context, physical)
                deployments += 1
        for geometry in list(fishing.values()) + [geometry for _, geometry in rules]:
            destroy(context, geometry)
        cases[entry["id"]] = {"segments": segments, "edges": len(distinct), "deployments": deployments}
    version = bind(geos, "GEOSversion", string)().decode()
    geos_loader.close()
    proj_loader.close()
    return {"geos": version, "crs": "EPSG:32628", "waterToleranceM": 1e-5, "edgeTimeDistanceToleranceM": .001,
            "distinctEdges": len(covered), "cases": cases}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    for name in ("library", "geos_directory", "proj_directory", "proj_data", "output"):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    result = audit(args.library, args.geos_directory.resolve(), args.proj_directory.resolve(), args.proj_data.resolve())
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(result['cases'])} campagnes ou résultats réutilisés, {result['distinctEdges']} arêtes distinctes.")
