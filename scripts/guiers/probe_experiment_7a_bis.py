"""Collect local QSS polynomials, PIRT replay evidence and native flux observations."""

import argparse
import csv
import hashlib
import json
import math
import struct
import subprocess
from pathlib import Path

from run_experiment_7a_bis import save_json


def read(path):
    return json.loads(path.read_bytes())


def run(executable, output, request, *, project=None, parameters="request", step=1, trace=None):
    output.mkdir()
    options = output / "options.json"
    save_json(options, {"projectDirectory": str(project.resolve()) if project else "", "parameters": parameters,
                        "nativeCentidays": step, "traceDays": trace or {}})
    save_json(output / "request.json", request)
    # The probe uses the same input limit as the runner. Keep stdin compact.
    payload = json.dumps(request, separators=(",", ":"), allow_nan=False).encode()
    with (output / "stdout.json").open("xb") as stdout, (output / "stderr.txt").open("xb") as stderr:
        completed = subprocess.run([str(executable), str(options.resolve())], input=payload, stdout=stdout, stderr=stderr,
                                   timeout=10, check=False)
    if completed.returncode:
        raise RuntimeError(f"{output}: {(output / 'stderr.txt').read_text()}")
    return read(output / "stdout.json")


def f64_bits(value):
    return struct.pack(">d", value).hex()


def params(request):
    q = request["simulation"]["quantum"]
    values = {}
    for p in request["populations"]:
        a = p["areaKm2"]
        prefix = f"root/{p['id']}/"
        values[prefix + "B"] = [f64_bits(p["initialBiomassKg"]), f64_bits(a*q["value"] if q["unit"] == "kg/km2" else q["value"])]
        for field, value in {"A": a, "r": p["growthPerDay"], "kappa": p["capacityDensityKgKm2"], "density": 1/a}.items():
            values[prefix + field] = [f64_bits(value), f64_bits(0)]
    for e in request["edges"]:
        values[f"root/{e['id']}/G"] = [f64_bits(e["conductanceKm2PerDay"]), f64_bits(0)]
    return values


def parameter_differences(first, second):
    assert first.keys() == second.keys()
    differences = {}
    for path in first:
        for i, (x, y) in enumerate(zip(first[path], second[path], strict=True)):
            if x != y:
                key = f"{path.rsplit('/', 1)[1]}[{i}]"
                current = differences.setdefault(key, {"count": 0, "maxUlp": 0})
                current["count"] += 1
                current["maxUlp"] = max(current["maxUlp"], abs(int(x, 16) - int(y, 16)))
    return differences


def compare(first, second):
    assert first.keys() == second.keys()
    metrics = {}
    for suffix in ("B", "density", "flux"):
        paths = [path for path in first if path.endswith("/" + suffix)]
        if not paths:
            continue
        pairs = [(abs(x - y), path, i) for path in paths
                 for i, (x, y) in enumerate(zip(first[path], second[path], strict=True))]
        greatest, path, frame = max(pairs)
        metrics[suffix] = {"exactEqual": sum(d == 0 for d, _, _ in pairs), "values": len(pairs),
                           "maxAbs": greatest, "path": path, "frame": frame}
    return metrics


def archive_grid(path, mapping, interval, frames):
    channel_paths = {str(value["id"]): key for key, value in mapping.items()}
    data = {name: [] for name in channel_paths}
    last = {}
    with path.open(encoding="utf-8", newline="") as stream:
        for row in csv.DictReader(stream):
            ident = row["model_id"]
            at, value = float(row["t"]), float(row["value"])
            values = data[ident]
            while ident in last and len(values) < frames and len(values)*interval < at - 1e-6:
                values.append(last[ident])
            last[ident] = value
            i = round(at / interval)
            if i < frames and abs(at - i*interval) <= 1e-6:
                if i == len(values):
                    values.append(value)
                elif i < len(values):
                    values[i] = value
                else:
                    raise ValueError(f"No CLI value before frame {i} for {ident}")
    for ident, values in data.items():
        values.extend([last[ident]] * (frames - len(values)))
    return {channel_paths[ident]: values for ident, values in data.items()}


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def parity(executable, prior, campaign, output):
    output.mkdir()
    report = {}
    for name in ("pure", "logistic"):
        case = output / name
        case.mkdir()
        proof_7a = prior / "court" / f"{name}-1d-spatial-QB-0.001"
        export = proof_7a.with_name(proof_7a.name + "-export")
        request = read(proof_7a / "request.json")
        baseline = read(proof_7a / "stdout.json")
        native = run(executable, case / "native-load", request, project=export, parameters="native")
        rehydrated = run(executable, case / "rehydrated", request, project=export)
        generated = run(executable, case / "generated", request)
        assert native["hydratedParameters"] == native["loadedParameters"] == rehydrated["loadedParameters"]
        assert rehydrated["hydratedParameters"] == generated["hydratedParameters"] == params(request)
        assert rehydrated["observations"] == generated["observations"]
        assert rehydrated["observations"] == baseline["observations"]
        for key in ("modelOrder", "connectionOrder"):
            assert native[key] == rehydrated[key] == generated[key]
        assert native["couplingCount"] == rehydrated["couplingCount"] == generated["couplingCount"] == 16_601
        assert rehydrated["eventOrder"] == generated["eventOrder"] and rehydrated["messages"] == generated["messages"]
        title = name.capitalize()
        stem = f"Guiers{title}-0-0000"
        cli = prior / "cli" / f"results-{title}"
        gui = prior / "gui/profile/irritator-0.1/components"
        archive = {}
        for suffix in ("irb", "manifest.jsonl"):
            filename = f"{stem}.{suffix}"
            archive[suffix] = digest(cli / filename)
            assert archive[suffix] == digest(gui / filename)
        reference = archive_grid(cli / f"{stem}.csv", read(export / "observations-map.json"), 0.1, 11)
        report[name] = {"archiveSha256": archive,
                        "changedParameterSlots": parameter_differences(native["loadedParameters"], params(request)),
                        "order": {key: {mode: x[key] for mode, x in [("native", native), ("rehydrated", rehydrated),
                                                                      ("generated", generated)]}
                                  for key in ("modelOrder", "connectionOrder", "eventOrder", "messages", "steps")},
                        "nativeVersusCliGui": compare(native["observations"], reference),
                        "rehydratedVersusCliGui": compare(rehydrated["observations"], reference)}
        long_dir = campaign / f"{name}-qrho-0.001"
        request_long = read(long_dir / "grid-1/request.json")
        native_long = run(executable, case / "native-load-100d", request_long, project=long_dir / "project", parameters="native")
        expected_long = read(long_dir / "grid-1/stdout.json")
        report[name]["nativeLoad100dVersusRunner"] = {"steps": native_long["steps"],
            "changedParameterSlots": parameter_differences(native_long["hydratedParameters"], params(request_long)),
            "comparison": compare(native_long["observations"], expected_long["observations"])}
    save_json(output / "summary.json", report)


def pieces(executable, campaign, output):
    output.mkdir()
    report = {}
    for case in sorted(campaign.glob("*-qrho-*")):
        grid = read(case / "grid-0.1/diagnostics.json")
        targets = {cell: entry["day"] for cell, entry in grid["smallCells"].items()}
        worst = grid["maximumDensityMinusBiomassOverArea"]
        targets[worst["cell"]] = worst["day"]
        request = read(case / "grid-1/request.json")
        proof = run(executable, output / case.name, request, project=case / "project", trace=targets)
        expected = read(case / "grid-1/stdout.json")
        assert proof["observations"] == expected["observations"]
        assert proof["steps"] == expected["steps"] and proof["hydratedParameters"] == params(request)
        assert len([x for x in proof["hydratedParameters"] if x.endswith("/B")]) == 449
        models = proof["polynomials"]
        minima = {}
        for atom in ("B", "density"):
            minima_samples = {path: item for path, item in models.items() if path.endswith("/" + atom)}
            path = min(sorted(minima_samples), key=lambda key: minima_samples[key]["minimum"])
            path_pub = min(sorted(minima_samples), key=lambda key: minima_samples[key]["minimumPublication"])
            minima[atom] = {"path": path, "day": models[path]["minimumDay"], "value": models[path]["minimum"],
                "segments": sum(m["segments"] for m in minima_samples.values()),
                "negativeSegments": sum(m["negativeSegments"] for m in minima_samples.values()),
                "negativeModels": sum(m["negativeSegments"] > 0 for m in minima_samples.values()),
                "negativePublications": sum(m["negativePublications"] for m in minima_samples.values()),
                "minimumPublication": {"path": path_pub, "value": models[path_pub]["minimumPublication"],
                                       "day": models[path_pub]["minimumPublicationDay"]}}
        rows = {}
        for cell, date in targets.items():
            base = grid["smallCells"].get(cell, worst)
            b = models[f"root/{cell}/B"]
            rho = models[f"root/{cell}/density"]
            true_ba = b["stateAtTarget"] / base["areaKm2"]
            true_rho = rho["stateAtTarget"]
            rows[cell] = {"day": date, "gridDelta": base["value"], "stateDelta": true_rho - true_ba,
                          "stateBiomassOverArea": true_ba, "stateDensity": true_rho,
                          "samplingBiomassOverAreaError": base["biomassOverArea"] - true_ba,
                          "samplingDensityError": base["density"] - true_rho,
                          "biomassNextDay": b["nextDayAtTarget"], "densityNextDay": rho["nextDayAtTarget"]}
            for label, model in (("biomass", b), ("density", rho)):
                aligned = [at for at, _ in model["published"] if abs(at - date) <= 1e-6]
                rows[cell][label + "PublishedOffsetDay"] = aligned[-1] - date if aligned else None
        report[case.name] = {"minima": minima, "localResiduals": rows, "traceRecords": len(proof["microsteps"]),
                             "bracketingMessages": len(proof["bracketingMessages"]),
                             "eventOrder": proof["eventOrder"], "steps": proof["steps"]}
        if case.name == "logistic-qrho-0.001":
            report[case.name]["C0132ThresholdWitness"] = threshold_witness(proof)
    save_json(output / "summary.json", report)


def threshold_witness(proof):
    # Re-evaluate just the scheduling polynomial at the observed incoming event.
    # The previous emitted Q is constant and both first-order and quadratic
    # terms of the difference are positive, so the small root is positive.
    start, x, slope, quadratic, cubic = proof["polynomials"]["root/C0132/B"]["activePolynomial"]
    q, dq = struct.unpack(">dd", bytes.fromhex("".join(proof["hydratedParameters"]["root/C0132/B"])))
    initial = next(m for m in proof["bracketingMessages"] if m["path"] == "root/C0132/B" and m["day"] == 0)
    assert initial["message"] == [q, 0, 0]
    error = x - q - dq
    assert error < 0 and slope > 0 and quadratic > 0 and cubic > 0
    a, b, c = [value / cubic for value in (quadratic, slope, error)]
    v = b - a*a/3
    w = c - b*a/3 + 2*a*a*a/27
    angle = math.acos(w * math.sqrt(27 / -v) / (2*v)) / 3
    trigonometric_root = 2 * math.sqrt(-v/3) * math.cos(angle) - a/3
    return {"day": start, "XMinusQMinusDqKg": error, "linearizedPositiveRootDay": -error/slope,
            "trigonometricRootDoubleDay": trigonometric_root,
            "hasFiniteNativeDeadlineAtTarget": proof["polynomials"]["root/C0132/B"]["nextDayAtTarget"] is not None}


def fluxes(executable, campaign, output):
    output.mkdir()
    request = read(campaign / "logistic-qrho-0.001/grid-0.1/request.json")
    request["observationProfile"] = "spatial-flux"
    request["simulation"]["endDay"] = 10
    proofs = {step: run(executable, output / f"10d-{step}-centiday", request, step=step) for step in (1, 2, 5, 10)}
    baseline = proofs[1]
    report = {}
    for step, proof in proofs.items():
        assert proof["endDay"] == 10 and proof["frameCount"] == 101
        assert all(proof[key] == baseline[key] for key in ("rawCount", "steps", "eventOrder", "messages"))
        brackets = proof["fluxSignChangeBrackets"]
        reference_brackets = baseline["fluxSignChangeBrackets"]
        assert brackets.keys() == reference_brackets.keys() and len(brackets) == 679
        consistent = [path for path in brackets if len(brackets[path]) == len(reference_brackets[path])]
        differences = [abs(a[1] - b[1]) for path in consistent
                       for a, b in zip(brackets[path], reference_brackets[path], strict=True)]
        report[str(step)] = {"rawCount": proof["rawCount"], "publicationCount": proof["publicationCount"],
            "positions": 1577*(10*100//step + 1), "stepCount": proof["steps"], "frameCount": proof["frameCount"],
            "bytes": (output / f"10d-{step}-centiday/stdout.json").stat().st_size,
            "commonGrid": compare(proof["observations"], baseline["observations"]),
            "signChanges": sum(map(len, brackets.values())), "seriesWithDifferentCrossingCount": 679-len(consistent),
            "maxSignDetectionDelayAbsDay": max(differences, default=0)}
    report["100d"] = {}
    for name in ("pure", "logistic"):
        request = read(campaign / f"{name}-qrho-0.001/grid-1/request.json")
        request["observationProfile"] = "spatial-flux"
        folder = output / f"{name}-100d-2-centiday"
        long_result = run(executable, folder, request, step=2)
        assert long_result["endDay"] == 100 and long_result["frameCount"] == 101
        unchanged = read(campaign / f"{name}-qrho-0.001/grid-1/stdout.json")
        assert long_result["steps"] == unchanged["steps"]
        report["100d"][name] = {"steps": long_result["steps"], "rawCount": long_result["rawCount"],
            "publicationCount": long_result["publicationCount"], "positions": 1577*5001, "values": 1577*101,
            "bytes": (folder / "stdout.json").stat().st_size,
            "signChanges": sum(map(len, long_result["fluxSignChangeBrackets"].values()))}
    save_json(output / "summary.json", report)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("executable", type=Path)
    parser.add_argument("prior", type=Path)
    parser.add_argument("campaign", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("group", choices=("parity", "pieces", "flux"))
    args = parser.parse_args()
    if args.group == "parity":
        parity(args.executable.resolve(), args.prior, args.campaign, args.output)
    elif args.group == "pieces":
        pieces(args.executable.resolve(), args.campaign, args.output)
    else:
        fluxes(args.executable.resolve(), args.campaign, args.output)


if __name__ == "__main__":
    main()
