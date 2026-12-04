"""Run the preregistered 7D.1-Q sequence with the 7D.1 probe and oracle."""

import argparse
from copy import deepcopy
import csv
from decimal import Decimal, localcontext
from pathlib import Path
import subprocess

import numpy as np
from numpy.polynomial import legendre

from qualify import absolute_max, evaluate, fixtures, make_fixture, native_run, read, sha, write


QUANTA = (0.01, 0.001, 0.0005, 0.00025, 0.0001)
VOLATILE = {"buildMs", "observationMs", "nativeAndSegmentMs", "peakWorkingSetBytes"}
VALIDATION = Path(__file__).with_name("fixtures-validation.json")


def quantum(request, value):
    modified = deepcopy(request)
    modified["simulation"]["quantum"]["value"] = value
    return modified


def physical_response(response):
    return {key: value for key, value in response.items() if key not in VOLATILE}


def quadrature(jets, dates, rate, capacity):
    """Integrate degree-six-or-less reaction by independent Gaussian quadrature."""
    jets = np.asarray(jets)
    origins, a, b, c, d = jets.T
    assert np.all(np.diff(origins) >= 0)
    assert origins[0] == 0
    nodes, weights = legendre.leggauss(4)

    def integrate(indices, duration):
        h = duration[:, None] * (nodes + 1) / 2
        x = ((d[indices, None] * h + c[indices, None]) * h + b[indices, None]) * h + a[indices, None]
        return duration * ((rate * x * (1 - x / capacity)) @ weights) / 2

    before = np.r_[0., np.cumsum(integrate(np.arange(len(jets) - 1), np.diff(origins)))]
    selected = np.searchsorted(origins, dates, side="right") - 1
    return before[selected] + integrate(selected, dates - origins[selected])


def decomposition(request, native, folder):
    dates = np.array([frame["day"] for frame in native["frames"]])
    routed = np.array([frame["cells"] for frame in native["frames"]])[:, :, 3]
    quantized, continuous = np.array([frame["reactionIntegrals"] for frame in native["frames"]]).transpose(2, 0, 1)
    with np.load(folder / "oracle.npz") as oracle:
        reference = oracle["production"]
    operators = routed - quantized
    quantification = quantized - continuous
    trajectory = continuous - reference
    total = routed - reference
    closure = total - (operators + quantification + trajectory)
    cells = [cell["id"] for cell in request["populations"]]
    components = {"operators": operators, "quantification": quantification, "trajectory": trajectory,
                  "total": total, "closure": closure}
    quad_error = 0.
    for i, cell in enumerate(request["populations"]):
        for key, integral in [("q", quantized), ("X", continuous)]:
            check = quadrature(native["biomassJets"][cells[i]][key], dates, cell["growthPerDay"],
                               cell["areaKm2"] * cell["capacityDensityKgKm2"])
            quad_error = max(quad_error, absolute_max(integral[:, i] - check))
    columns = ["day", "cell", "routedKg", "integralFqKg", "integralFXKg", "referenceKg",
               *(f"{component}Kg" for component in components),
               *(f"abs{component.capitalize()}Kg" for component in components)]
    with (folder / "decomposition.csv").open("w", newline="", encoding="utf-8") as file:
        rows = csv.writer(file)
        rows.writerow(columns)
        for i, date in enumerate(dates):
            for j, cell in enumerate([*cells, "total"]):
                arrays = [routed, quantized, continuous, reference, *components.values()]
                values = [float(array[i, j] if j < len(cells) else array[i].sum()) for array in arrays]
                rows.writerow([date, cell, *values, *map(abs, values[4:])])
    totals = {key: float(values[-1].sum()) for key, values in components.items()}
    return {"finalSignedKg": totals, "finalAbsoluteKg": {key: abs(val) for key, val in totals.items()},
            "maxCellClosureKg": absolute_max(closure), "maxGlobalClosureKg": absolute_max(closure.sum(axis=1)),
            "maxQuadratureDifferenceKg": quad_error}


def run_case(exe, name, request, folder, *, detail=False, compare_without_detail=False):
    options = {"quantumQualification": True, "decomposeReaction": detail}
    try:
        native = native_run(exe, request, folder, options=options)
        result = evaluate(name, request, native, folder)
        repeat = native_run(exe, request, folder, "native-repeat.json", options)
        checks = result["checks"]
        checks["repeat"] = physical_response(native) == physical_response(repeat)
        value = request["simulation"]["quantum"]["value"]
        checks["hydratedQuantum"] = native["hydratedQuantumKg"] == {
            cell["id"]: cell["areaKm2"] * value for cell in request["populations"]}
        if request["simulation"]["sampleStepDay"] == 0.1:
            daily_request = deepcopy(request)
            daily_request["simulation"]["sampleStepDay"] = 1
            daily = native_run(exe, daily_request, folder / "daily", options=options)
            expected = dict(physical_response(native), frames=native["frames"][::10])
            checks["dailyFineEqual"] = expected == physical_response(daily)
        if name == "H-growth":
            with np.load(folder / "oracle.npz") as oracle:
                ref_mass = oracle["stock"].sum(axis=1)
            native_mass = np.array([sum(cell[0] for cell in frame["cells"]) for frame in native["frames"]])
            capacity = sum(cell["areaKm2"] * cell["capacityDensityKgKm2"] for cell in request["populations"])
            checks["historicalMass"] = bool(np.all(np.diff(native_mass) >= 0) and native_mass.max() <= capacity
                                             and absolute_max((native_mass - ref_mass) / ref_mass) <= 1e-4)
        result["minFluxKgDay"] = min((bounds[0] for bounds in native["fluxBounds"]), default=None)
        if detail:
            parts = decomposition(request, native, folder)
            result["decomposition"] = parts
            tolerance = 1e-12 * max(1, result["maxProductionCellErrorKg"], abs(result["refFinalProductionKg"]))
            checks["decompositionClosure"] = max(parts["maxCellClosureKg"], parts["maxGlobalClosureKg"]) <= tolerance
            checks["quadratureAgreement"] = parts["maxQuadratureDifferenceKg"] <= tolerance
        if compare_without_detail:
            plain = native_run(exe, request, folder, "native-without-detail.json",
                               {"quantumQualification": True})
            projection = physical_response(native)
            del projection["biomassJets"]
            projection["frames"] = [{key: value for key, value in frame.items() if key != "reactionIntegrals"}
                                    for frame in native["frames"]]
            checks["instrumentationNonInterference"] = projection == physical_response(plain)
        result["passed"] = all(checks.values())
        return result
    except (RuntimeError, subprocess.TimeoutExpired) as error:
        return {"passed": False, "error": str(error)}


def compare_l6(profiles):
    left, right = (profiles[name]["l6"] for name in ("p0", "p1"))
    return {key: {"bothCompleted": "meta" in left[key] and "meta" in right[key],
                  "samePhysicalTrace": left[key].get("meta", {}).get("physicalTraceFingerprint") is not None
                  and left[key]["meta"]["physicalTraceFingerprint"] == right[key].get("meta", {}).get("physicalTraceFingerprint")}
            for key in left if key in right}


def compare_calendar(root, profiles):
    rejected = profiles["p0"]["H"].get("H-rd-7", {})
    violations = rejected.get("bandViolations", {})
    if not violations or not profiles["p1"]["H"].get("H-rd-7", {}).get("passed"):
        return
    cell = min(violations, key=lambda name: violations[name]["interval"][0])
    origin = violations[cell]["interval"][0]
    witness = {"cell": cell, "originDay": origin, "publications": {}}
    for profile in ("p0", "p1"):
        source = root / "campagne" / profile / "lac" / "H-rd-7"
        directory = root / "calendrier" / profile
        original = read(source / "native.json")
        trace = native_run((root / profile / "guiers-reaction.exe").resolve(), read(source / "request.json"),
                           directory, options={"quantumQualification": True, "calendarCell": cell})
        publications = trace.pop("calendarPublications")
        assert physical_response(trace) == physical_response(original)
        write(directory / "publications.json", publications)
        snapshots = [dict(zip(publications["columns"], values, strict=True)) for values in publications["values"]
                     if values[0] == origin]
        witness["publications"][profile] = snapshots[-1] if snapshots else None
    publication = witness["publications"]["p0"]
    if publication is not None:
        with localcontext() as context:
            context.prec = 70
            x, u, mu, pu, q, mq, pq, dq = (Decimal(publication[key]) for key in
                                             ("X", "u", "mu", "pu", "q", "mq", "pq", "dQ"))
            gap, linear, quadratic = dq - (x - q), u - mq, mu / 2 - pq
            if gap > 0 and linear > 0 and quadratic >= 0 and pu >= 0:
                # All terms are nonnegative, so gap/linear brackets the unique positive crossing.
                lower, upper = Decimal(0), gap / linear
                for _ in range(100):
                    middle = (lower + upper) / 2
                    if middle * (linear + middle * (quadratic + middle * pu / 3)) < gap:
                        lower = middle
                    else:
                        upper = middle
                witness["independentRootDay"] = float((lower + upper) / 2)
                witness["gapKg"] = float(gap)
    write(root / "calendrier" / "comparaison.json", witness)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    parser.add_argument("--archive", type=Path, default=Path("build-graphe-7a-bis/campaign"))
    args = parser.parse_args()
    root = args.out
    pure, logistic = (read(args.archive / f"{mode}-qrho-0.001/grid-1/request.json")
                      for mode in ("pure", "logistic"))
    assert len(logistic["populations"]) == 449 and len(logistic["edges"]) == 679
    small_area = next(cell["areaKm2"] for cell in logistic["populations"] if cell["id"] == "C0083")
    history = fixtures(small_area)
    validation = {name: make_fixture(**fixture) for name, fixture in read(VALIDATION)["fixtures"].items()}
    summary = {"quantumGridKgKm2": QUANTA, "validationSha256": sha(VALIDATION), "profiles": {}}

    def run(profile, stage, name, request, **kwargs):
        folder = root / "campagne" / profile / stage / name
        result = run_case((root / profile / "guiers-reaction.exe").resolve(), name, request, folder, **kwargs)
        write(folder / "result.json", result)
        print(profile, stage, name, "PASS" if result["passed"] else result.get("error") or
              [key for key, ok in result["checks"].items() if not ok], flush=True)
        return result

    for profile in ("p0", "p1"):
        preliminary = read(root / "prealable" / profile / "result.json")
        assert preliminary["identique"]
        results = {"probeSha256": sha(root / profile / "guiers-reaction.exe"), "l6": {}}
        summary["profiles"][profile] = results
        evidence = run(profile, "instrumentation", "L1", history["L1"], detail=True, compare_without_detail=True)
        results["instrumentation"] = evidence
        if not evidence["passed"]:
            results["candidateKgKm2"] = None
            continue
        for value in QUANTA:
            case = run(profile, "sensibilite", f"L6-{value:g}", quantum(history["L6"], value), detail=True)
            results["l6"][f"{value:g}"] = case
            if "error" in case:
                break
        results["candidateKgKm2"] = next((value for value in QUANTA
                                           if results["l6"].get(f"{value:g}", {}).get("passed")), None)
        if any("error" in case for case in results["l6"].values()):
            results["candidateKgKm2"] = None
        write(root / "qualification.json", summary)
    summary["comparisonL6"] = compare_l6(summary["profiles"])
    write(root / "selection.json", {profile: cases["candidateKgKm2"] for profile, cases in summary["profiles"].items()})

    for profile, results in summary["profiles"].items():
        results["fixtures"], results["H"] = {}, {}
        value = results["candidateKgKm2"]
        if value is None:
            continue
        for name, request in (history | validation).items():
            case = run(profile, "fixtures", name, quantum(request, value))
            results["fixtures"][name] = case
            if "error" in case or not case["checks"]["temporalBand"]:
                break
        write(root / "qualification.json", summary)
        if len(results["fixtures"]) != len(history) + len(validation) or not all(
                case["passed"] for case in results["fixtures"].values()):
            continue
        growth = {**logistic, "edges": [], "simulation": {**logistic["simulation"], "endDay": 7}}
        lake = {"H-pure": pure, "H-growth": growth, **{
            f"H-rd-{days}": {**logistic, "simulation": {**logistic["simulation"], "endDay": days}}
            for days in (7, 30, 60, 100)}}
        for name, request in lake.items():
            case = run(profile, "lac", name, quantum(request, value))
            results["H"][name] = case
            write(root / "qualification.json", summary)
            if not case["passed"]:
                break
    profiles = summary["profiles"]
    summary["decision"] = ("A-Q" if profiles["p0"]["H"].get("H-rd-100", {}).get("passed") else
                           "B-Q" if profiles["p1"]["H"].get("H-rd-100", {}).get("passed") else "C-Q")
    write(root / "qualification.json", summary)
    compare_calendar(root, profiles)


if __name__ == "__main__":
    main()
