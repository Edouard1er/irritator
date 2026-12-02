"""Run the Guiers 7A-BIS matrix against the archived daily BDF reference."""

import argparse
import hashlib
import json
import math
import os
from pathlib import Path

from run_experiment_7a import load_reference, run_native


def save_json(path, value):
    with path.open("x", encoding="utf-8") as stream:
        json.dump(value, stream, indent=2, allow_nan=False)
        stream.write("\n")


def diagnostics(result, config, reference, expected_small):
    populations = config["populations"]
    ids = [p["id"] for p in populations]
    areas = [p["areaKm2"] for p in populations]
    area = math.fsum(areas)
    step = config["simulation"]["sampleStepDay"]
    stride = round(1 / step)
    frame_count = 100 * stride + 1
    obs = result["observations"]
    biomass = [obs[f"root/{cell}/B"] for cell in ids]
    density = [obs[f"root/{cell}/density"] for cell in ids]
    assert result["configuration"] == config
    assert (result["declaredModelCount"], result["nativeModelCount"], result["couplingCount"]) == (11707, 12987, 16601)
    assert result["status"] == "completed" and result["endDay"] == 100 and result["source"] == "irritator-native"
    assert result["frameCount"] == frame_count and len(obs) == 898
    assert result["observationSources"] == {path: path for path in obs}
    assert all(len(values) == frame_count and all(map(math.isfinite, values)) for values in obs.values())
    assert [values[0] for values in biomass] == reference[0]
    assert set(ids[i] for i, value in enumerate(areas) if value < 0.01) == expected_small

    def location(value, cell, index):
        return {"value": value, "cell": ids[cell], "day": index / stride}

    def extrema(matrix):
        value, cell, index = min((x, c, j) for c, values in enumerate(matrix) for j, x in enumerate(values))
        count = sum(x < 0 for values in matrix for x in values)
        return {"minimum": location(value, cell, index), "negativeCount": count}

    masses = [math.fsum(frame) for frame in zip(*biomass, strict=True)]
    daily = []
    for day, expected in reference.items():
        index = day * stride
        error_b = [b[index] - want for b, want in zip(biomass, expected, strict=True)]
        error_d = [d[index] - want / a for d, want, a in zip(density, expected, areas, strict=True)]
        worst_b = max(range(len(ids)), key=lambda i: abs(error_b[i]))
        worst_d = max(range(len(ids)), key=lambda i: abs(error_d[i]))
        daily.append({
            "day": day, "massErrorKg": masses[index] - math.fsum(expected),
            "biomassMax": location(error_b[worst_b], worst_b, index),
            "densityMax": location(error_d[worst_d], worst_d, index),
            "biomassRmsKg": math.sqrt(math.fsum(x*x for x in error_b) / len(ids)),
            "densityRmsKgKm2": math.sqrt(math.fsum(x*x for x in error_d) / len(ids)),
            "densityAreaWeightedRmsKgKm2": math.sqrt(math.fsum(a*x*x for a, x in zip(areas, error_d)) / area),
            "densityAreaWeightedBiasKgKm2": math.fsum(a*x for a, x in zip(areas, error_d)) / area,
        })

    discrepancies = []
    for cell, (b, d, a) in enumerate(zip(biomass, density, areas, strict=True)):
        delta = [rho - value/a for value, rho in zip(b, d, strict=True)]
        j = max(range(frame_count), key=lambda i: abs(delta[i]))
        discrepancies.append({**location(delta[j], cell, j), "density": d[j], "biomassOverArea": b[j]/a,
                              "areaKm2": a, "minBiomassKg": min(b), "minDensityKgKm2": min(d)})
    rms_keys = ("biomassRmsKg", "densityRmsKgKm2", "densityAreaWeightedRmsKgKm2")
    return {
        "massByFrameKg": masses, "massDriftMaxKg": max(abs(m - masses[0]) for m in masses),
        "massDecreaseMaxKg": max(0.0, max(a - b for a, b in zip(masses, masses[1:]))),
        "maximumAbsoluteDailyMassErrorKg": max(daily, key=lambda row: abs(row["massErrorKg"])),
        "biomass": extrema(biomass), "density": extrema(density),
        "maximumDensityMinusBiomassOverArea": max(discrepancies, key=lambda row: abs(row["value"])),
        "smallCells": {row["cell"]: row for row in discrepancies if row["cell"] in expected_small},
        "daily": daily, "day100": daily[-1],
        "dailyMaxima": {key: max((row[key] for row in daily), key=lambda row: abs(row["value"]))
                        for key in ("biomassMax", "densityMax")},
        "dailyRmsPeaks": {key: max(daily, key=lambda row: row[key]) for key in rms_keys},
        "pooledDailyRms": {key: math.sqrt(math.fsum(row[key]**2 for row in daily) / len(daily)) for key in rms_keys},
    }


def store_export(exported, destination, request):
    for name, content in exported.items():
        target = destination / name
        target.parent.mkdir(parents=True, exist_ok=True)
        with target.open("xb") as stream:
            stream.write(content.encode())
    records = json.loads(exported["CustomGraph.pirt"])["parameters"]["global"]
    quanta = {item["access"][1]: item["parameter"]["real"][1] for item in records if item["access"][-1] == "B"}
    q = request["simulation"]["quantum"]["value"]
    assert len(quanta) == 449
    assert quanta == {p["id"]: p["areaKm2"] * q for p in request["populations"]}
    save_json(destination / "exported-quanta.json", quanta)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("runner", "source", "data_7a", "output"):
        parser.add_argument(key, type=Path)
    args = parser.parse_args()
    args.output.mkdir()
    os.environ["IRRITATOR_GUIERS_7A_BIS"] = "1"
    audit = json.loads((args.data_7a / "audit.json").read_bytes())
    small = {p["id"] for p in audit["smallParts"]}
    assert len(small) == 35 and "C0083" in small
    metadata = args.output / "geography"
    metadata.mkdir()
    for name in ("audit.json", "geo_water_parts.geojson", "geo_graph_links.geojson", "identifiers.json"):
        with (metadata / name).open("xb") as target:
            target.write((args.data_7a / name).read_bytes())

    report = {}
    incomplete = False
    for name in ("pure", "logistic"):
        original = args.data_7a / f"guiers-{name}.json"
        base = json.loads(original.read_bytes())
        csv_path = args.source / f"reference_{name}.csv"
        reference = load_reference(csv_path, base["populations"])
        report[name] = {"referenceSha256": hashlib.sha256(csv_path.read_bytes()).hexdigest(), "cases": {}}
        for q in (0.01, 0.001):
            case_dir = args.output / f"{name}-qrho-{q:g}"
            case_dir.mkdir()
            results = {}
            case = report[name]["cases"][str(q)] = {}
            for step in (0.1, 1):
                request = {**base, "observationProfile": "spatial", "simulation": {
                    **base["simulation"], "endDay": 100, "sampleStepDay": step, "quantum": {"unit": "kg/km2", "value": q},
                }}
                job = case_dir / f"grid-{step:g}"
                result, metrics = run_native(args.runner.resolve(), request, "--graph-generic", job)
                case[str(step)] = metrics
                if result is None:
                    incomplete = True
                    if metrics["status"] == "interrupted":
                        metrics["reason"] = "output size limit" if metrics["outputBytes"] > 24 * 1024 * 1024 else "deadline"
                    print(name, q, step, metrics, flush=True)
                    continue
                for key in ("steps", "rawCount", "publicationCount", "frameCount", "simulationMs", "collectionMs",
                            "generationMs", "loadMs", "initializationMs", "serializationMs"):
                    metrics[key] = result[key]
                metrics["values"] = result["frameCount"] * len(result["observations"])
                save_json(job / "diagnostics.json", diagnostics(result, request, reference, small))
                results[step] = result
                if step == 0.1:
                    project = case_dir / "project"
                    exported, case["export"] = run_native(args.runner.resolve(), request, "--graph-generic-export", project)
                    assert exported is not None, case["export"]
                    store_export(exported, project, request)
                    for component in ("Cell.irt", "Edge.irt"):
                        path = f"components/graph-6d-gain-observation/{component}"
                        prior = args.data_7a.parent / "exports-final/pure-100d-spatial-QB-0.001-export" / path
                        assert (project / path).read_bytes() == prior.read_bytes()
                print(name, q, step, metrics, flush=True)
            if len(results) == 2:
                fine, coarse = results[0.1], results[1]
                assert fine["observationSources"] == coarse["observationSources"]
                assert all(fine[key] == coarse[key] for key in ("steps", "rawCount", "publicationCount"))
                delta = [abs(a - b) for path, values in coarse["observations"].items()
                         for a, b in zip(fine["observations"][path][::10], values, strict=True)]
                case["sharedGrid"] = {"values": len(delta), "unequal": sum(x != 0 for x in delta), "maxAbs": max(delta)}
    save_json(args.output / "metrics.json", report)
    if incomplete:
        raise SystemExit("At least one configuration did not complete. See metrics.json.")


if __name__ == "__main__":
    main()
