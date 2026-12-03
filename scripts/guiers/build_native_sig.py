"""Enrichissement cartographique de H. Les géométries réelles restent dans l’audit local."""
import argparse
import json
import math
from pathlib import Path

from shapely.geometry import Point, box, mapping, shape
from shapely.ops import unary_union

from audit_sig import (AREA_EPS, MANIFEST, POLYGONS, digest, display_geometry, geographic, json_file,
                       layer_audit, orientation, protected_output, read_hydro, require, verify)

ROOT = Path(__file__).resolve().parents[2]
WEB = ROOT / "web"
HYDRO = WEB / "apps/frontend/data/geography/guiers-hydrolakes-1520.original.geojson"
PUBLIC = WEB / "apps/frontend/public/geography"
TARGET = json.loads((WEB / "packages/contracts/guiers-native-reference.json").read_bytes())
LAYERS = ("villages", "tipha_theoric")


def pinned_json(path, fingerprint):
    raw = path.read_bytes()
    require(digest(raw) == TARGET[fingerprint], f"{path.name}: empreinte native divergente")
    return json.loads(raw)


def read_native_cells():
    native = pinned_json(PUBLIC / "guiers-native-pure.json", "pureSha256")
    geography = pinned_json(PUBLIC / "guiers-native-parts.geojson", "partsSha256")
    areas = {cell["id"]: cell["areaKm2"] * 1e6 for cell in native["populations"]}
    require(set(areas) == {f"C{i:04}" for i in range(449)} and len(native["populations"]) == 449
            and len(native["edges"]) == 679, "Graphe natif 449/679 requis")
    cells = {}
    for feature in geography["features"]:
        props = feature["properties"]
        key = props["node_id"]
        require(key in areas and key not in cells, "Identifiant géographique natif incompatible")
        geom = geographic(shape(feature["geometry"]), key, POLYGONS)
        require(abs(areas[key] - props["area_m2"]) <= AREA_EPS and
                abs(areas[key] - geom.area) <= AREA_EPS, f"{key}: aire native incohérente après reprojection")
        cells[key] = (geom, areas[key])
    require(cells.keys() == areas.keys(), "Population native manquante")
    return dict(sorted(cells.items()))


def partition_report(hydro, cells):
    geoms = [g for g, _ in cells.values()]
    union = unary_union(geoms)
    mismatch = hydro.symmetric_difference(union).area
    summed_overlap = math.fsum(g.area for g in geoms) - union.area
    # GEOS may round the subtraction slightly below zero even for disjoint interiors.
    require(max(mismatch, abs(summed_overlap)) <= AREA_EPS, "Les parties ne pavent pas H")
    return dict(areaM2=hydro.area, populationCount=len(cells), symmetricDifferenceM2=mismatch,
                signedOverlapResidualM2=summed_overlap,
                maxReprojectedAreaErrorM2=max(abs(g.area - area) for g, area in cells.values()))


def typha_coverage(hydro, cells, polygons):
    if polygons is None:
        return None, None
    merged = unary_union([verify(g, "Typha théorique", POLYGONS) for g in polygons])
    require(not merged.is_empty, "Couche Typha vide")
    total = merged.intersection(hydro).area
    coverage = []
    for identifier, (cell, native_area) in cells.items():
        intersected = cell.intersection(merged).area
        require(0 <= intersected <= native_area + AREA_EPS, f"{identifier}: intersection Typha hors bornes")
        # GEOS and the WGS84 round trip can exceed A_i by roundoff on a fully covered part.
        area = min(intersected, native_area)
        coverage.append(dict(id=identifier, theoreticalTyphaAreaM2=area, theoreticalTyphaFraction=area/native_area))
    summed = math.fsum(row["theoreticalTyphaAreaM2"] for row in coverage)
    residual = summed - total
    require(abs(residual) <= AREA_EPS, "Bilan Typha incohérent entre H et ses populations")
    return coverage, dict(unionAreaM2=merged.area, insideHM2=total, sumPopulationM2=summed,
                          balanceErrorM2=residual, fractionOfH=total/hydro.area,
                          positivePopulations=sum(row["theoreticalTyphaAreaM2"] > 0 for row in coverage))


def native_enrichment(hydro, hydro_hash, records, sources, *, local_use_proof="", presentation_proof="",
                      synthetic=False):
    require(hydro_hash == TARGET["hydroSha256"], "HydroLAKES H incompatible")
    cells = read_native_cells()
    partition = partition_report(hydro, cells)
    typha, balance = typha_coverage(hydro, cells, [r[2] for r in records["tipha_theoric"]]
                                   if "tipha_theoric" in records else None)
    active = [name for name in LAYERS if name in records]
    report = dict(target=TARGET, metricCrs="EPSG:32628", displayCrs="EPSG:4326", areaToleranceM2=AREA_EPS,
                  partition=partition, typha=balance, status="synthetic" if synthetic else "local_audit",
                  counts={name: len(records[name]) for name in active}, packageProduced=False)
    if not active or not (synthetic or local_use_proof):
        return report, None

    layers = {}
    for name in active:
        layers[name] = [
            dict(type="Feature", id=identifier, geometry=mapping(orientation(geo)),
                 properties={**attrs, "sourceId": sources[name]["id"]})
            for identifier, geo, _, attrs in records[name]
        ]
    villages = [dict(id=identifier, insideH=hydro.covers(point), accessPoint=None, accessPoints=[])
                for identifier, _, point, _ in records.get("villages", [])]
    areas = [dict(id=identifier, areaM2=polygon.area, insideHM2=polygon.intersection(hydro).area)
             for identifier, _, polygon, _ in records.get("tipha_theoric", [])]
    payload = dict(target=TARGET, metricCrs="EPSG:32628", displayCrs="EPSG:4326",
                   authorization=dict(mode="synthetic" if synthetic else "local",
                                      localUseProof=local_use_proof or None,
                                      presentationProof=presentation_proof or None),
                   sources={name: sources[name] for name in active}, layers=layers, villages=villages,
                   typha=dict(areas=areas, populations=typha, summary=balance) if typha is not None else None)
    raw = json.dumps(payload, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    report["packageProduced"] = True
    return report, dict(kind="irritator.guiers.native-enrichment", version=1, sha256=digest(raw.encode("utf-8")),
                        payload=raw)


def synthetic_layers(hydro):
    west, south, _, _ = hydro.bounds
    villages = [Point(west - 6000, south + 35000), Point(404500, 1784000), Point(401800, 1778500)]
    names = ["Rive témoin", "Rive témoin", None]
    polygons = [box(400100, 1770200, 405000, 1780400), box(400400, 1775300, 404000, 1783600),
                box(397500, 1775000, 402000, 1778000)]
    digest_id = digest(Path(__file__).read_bytes().replace(b"\r\n", b"\n"))
    sources = {name: dict(id=f"synthetic:{name}", version="fixture-8b-sig-v1", sha256=digest_id,
                          attribution="Fixture synthétique Irritator 8B-SIG") for name in LAYERS}

    def record(name, i, metric, properties):
        geo = shape(display_geometry(metric))
        return (f"{name}:{sources[name]['version']}:{i+1:03}", geo,
                geographic(geo, name, ("Point",) if name == "villages" else POLYGONS), properties)

    records = dict(villages=[record("villages", i, geom, dict(name=names[i], population=None,
                                                             populationSource=None)) for i, geom in enumerate(villages)],
                   tipha_theoric=[record("tipha_theoric", i, geom, {}) for i, geom in enumerate(polygons)])
    return records, sources


def main():
    parser = argparse.ArgumentParser(description="Générer la fixture synthétique H+ du parcours natif")
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    try:
        out = protected_output(args.out)
        manifest = json.loads(MANIFEST.read_bytes())
        hydro, _, _, _, fingerprint = read_hydro(HYDRO, manifest["hydrolakes"])
        records, sources = synthetic_layers(hydro)
        report, package = native_enrichment(hydro, fingerprint, records, sources, synthetic=True)
        report["geometry"] = layer_audit(records["tipha_theoric"], {"H": hydro})
        out.mkdir(parents=True)
        json_file(out / "native-sig-synthetic.json", package)
        json_file(out / "native-sig-audit.json", report, pretty=True)
    except (ValueError, OSError) as error:
        parser.exit(2, f"Fixture interrompue : {error}\n")


if __name__ == "__main__":
    main()
