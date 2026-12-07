"""Rejeu Windows du runner de production face à la référence BDF 7D.2."""

import argparse
import ctypes
import json
import os
import subprocess
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE / "7d-2"))
from reference import Reference, analytic, operations

# Seuils stricts de 7D.2-F. Les mêmes seuils absolus s'appliquent à toutes
# les échelles, avec contrôle relatif global à 10^-4 de la masse de départ.
STRICT = dict(density=0.01, rms=0.003, stock=0.01, flux=0.001,
              capture_rate=0.001, captures=0.01, production=0.10)


def maximum(values):
    return float(np.max(np.abs(values), initial=0))


def run_native(runner, encoded):
    with subprocess.Popen([runner, "--guiers-coupled"], stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE) as process:
        try:
            stdout, stderr = process.communicate(encoded, timeout=35)
        except subprocess.TimeoutExpired:
            process.kill()
            stdout, stderr = process.communicate()
            return 124, stdout, stderr, None
        peak = None
        if os.name == "nt":
            from ctypes import wintypes

            class Counters(ctypes.Structure):
                _fields_ = [("size", wintypes.DWORD), ("faults", wintypes.DWORD),
                            ("peak_working_set", ctypes.c_size_t), ("other", ctypes.c_size_t * 7)]

            info = Counters()
            info.size = ctypes.sizeof(info)
            query = ctypes.WinDLL("psapi").GetProcessMemoryInfo
            query.argtypes = [wintypes.HANDLE, ctypes.POINTER(Counters), wintypes.DWORD]
            if query(int(process._handle), ctypes.byref(info), info.size):
                peak = info.peak_working_set
        return process.returncode, stdout, stderr, peak


def verify(name, request, runner, output):
    encoded = json.dumps(request).encode()
    code, stdout, stderr, peak = run_native(runner, encoded)
    stats = dict(case=name, requestBytes=len(encoded), responseBytes=len(stdout), peakWorkingSetBytes=peak)
    if not stdout:
        return {**stats, "status": "rejected-native", "error": dict(code=code, message=stderr.decode(errors="replace"))}
    raw = json.loads(stdout)
    if code:
        (output / f"{name}-response.json").write_bytes(stdout)
        return {**stats, "status": "rejected-native", "error": raw["error"]}
    data = raw["coupled"]
    dates = np.array(data["dates"])
    ecology = request["ecology"]
    oracle = Reference(ecology)
    events = operations(request)
    args = dates, events, request["netCount"]
    coarse = oracle.run(*args, 1e-9, 1e-11)
    fine = oracle.run(*args, 1e-11, 1e-13)
    n, s, e = len(oracle.area), len(oracle.cell), len(oracle.a)
    cells = np.array(data["cells"]).reshape(len(dates), n, 6)
    shares = np.array(data["shares"]).reshape(len(dates), s, 3)
    mass = np.array(data["mass"]).reshape(len(dates), 3)
    signals = dict(density=cells[:, :, 1], stock=cells[:, :, 0], capture_rate=shares[:, :, 1],
                   captures=shares[:, :, 2], production=np.array(data["productionKg"]).reshape(len(dates), n),
                   flux=np.array(data["flux"]).reshape(len(dates), e),
                   edge_integrals=np.array(data["edgeIntegralsKg"]).reshape(len(dates), e))
    errors = {key: maximum(signal - fine[key]) for key, signal in signals.items()}
    errors["rms"] = maximum(np.sqrt(np.average((signals["density"] - fine["density"]) ** 2,
                                                weights=oracle.area, axis=1)))
    errors["totalProduction"] = maximum(np.array(data["productionTotalKg"]) - fine["production"].sum(axis=1))
    errors["totalCaptures"] = maximum(mass[:, 1] - fine["captures"].sum(axis=1))
    errors["totalStockRelative"] = maximum(mass[:, 0] - fine["stock"].sum(axis=1)) / max(1, sum(oracle.initial))
    errors["closure"] = maximum(mass[:, 2])
    errors["localClosure"] = maximum(cells[:, :, 5])
    convergence = max(maximum(coarse[key] - fine[key]) for key in fine)
    limits = {**STRICT, "totalProduction": 1e-4 * max(1, sum(oracle.initial),
              maximum(np.abs(fine["production"]).sum(axis=1))), "totalCaptures": 0.01, "totalStockRelative": 1e-4,
              "closure": 1e-9 + 1e-11 * sum(oracle.initial)}
    failed = [key for key, limit in limits.items() if errors[key] > limit]
    if convergence > 1e-4:
        failed.append("BDF convergence")
    if np.any(np.abs(cells[:, :, 5]) > 1e-9 + 1e-11 * oracle.initial):
        failed.append("local closure")
    positive = [data["minimumBiomassKg"], data["minimumDensityKgKm2"]]
    if min(positive) < -1e-12:
        failed.append("positivity")
    if not np.array_equal(shares[:, :, 0], fine["effort"]):
        failed.append("effort")
    if n == 1 and not s:
        expected, _ = analytic(dates, oracle.initial[0], oracle.area[0] * oracle.kappa[0], oracle.rate[0], 0)
        errors["analyticStock"] = maximum(signals["stock"][:, 0] - expected)
        if errors["analyticStock"] > STRICT["stock"]:
            failed.append("analytic stock")
    if "recovery" in data:
        stored = np.array(data["recovery"]["mass"]).reshape(len(dates), 3)
        errors["recoveryClosure"] = maximum(stored[:, 2])
        errors["recoveryInventory"] = maximum(stored[:, 0] + stored[:, 1] - mass[:, 1])
        if max(errors["recoveryClosure"], errors["recoveryInventory"]) > limits["closure"]:
            failed.append("native recovery")
        native_operations = [(row[0], row[1], row[2]) for row in raw["netEmissions"]]
        if native_operations != events:
            failed.append("closed operation dates")
        last_postings = np.zeros(request["netCount"])
        posting_errors = []
        for day, net, quantity in data["recovery"]["transfers"]:
            index = np.searchsorted(dates, day)
            expected = fine["captures"][index, oracle.net == net].sum()
            posting_errors.append(quantity - (expected - last_postings[net]))
            last_postings[net] = expected
        errors["transfers"] = maximum(posting_errors)
        if errors["transfers"] > 0.01:
            failed.append("independent transfer quantity")
    stats.update(status="passed" if not failed else "rejected-accuracy", failed=failed, errors=errors,
                 bdfConvergence=convergence, nativeMs=raw["nativeMs"], constructionMs=raw["constructionMs"],
                 initializationMs=raw["initializationMs"], simulationMs=raw["simulationMs"],
                 collectionMs=data["collectionMs"], steps=data["physicalSteps"], transitions=data["transitions"],
                 models=data["models"], messages=data["messages"], connections=data["connections"],
                 maximumMicrostepsAtDate=raw["maximumMicrostepsAtDate"], minimumBiomassKg=positive[0],
                 minimumDensityKgKm2=positive[1], finalProductionKg=data["productionTotalKg"][-1])
    if failed:
        (output / f"{name}-response.json").write_bytes(stdout)
    return stats


def request(cells, edges=(), shares=(), trips=(), days=7, quantum=0.00025):
    return dict(schemaVersion=1, endDay=days, trips=list(trips), netCount=int(bool(shares)),
                ecology=dict(reactionVersion=1, quantumDensity=quantum,
                     sampleStepDay=1, cells=cells, edges=list(edges), shares=list(shares),
                     **({"recovery": {"boatCount": 1, "netBoats": [0]}} if shares else {})))


def cell(area, stock, rate=0.1, kappa=100):
    return dict(areaKm2=area, initialBiomassKg=stock, growthPerDay=rate, capacityDensityKgKm2=kappa)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--runner", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--progression", action="store_true")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    runner = args.runner.resolve()
    cases = []
    for stock, rate in [(0, .1), (100, .1), (20, .1), (120, .1), (20, 0)]:
        cases.append((f"logistic-{stock}-r{rate}", request([cell(1, stock, rate)])))
    trips = [dict(net=0, operation=operation, startDay=day, speedKmh=5, stages=[], arrivalStage=0)
             for day, operation in [(0.25, 0), (0.5, 1), (1.75, 2)]]
    for flags in range(8):
        growth, diffusion, fishing = (bool(flags & (1 << i)) for i in range(3))
        cases.append((f"reduced-{flags}", request([cell(1, 20, 0.1 * growth), cell(0.5, 2.5, 0.1 * growth)],
            [{"from": 0, "to": 1, "conductance": 0.05}] if diffusion else [],
            [dict(net=0, cell=0, lengthKm=2, beta=.05)] if fishing else [], trips if fishing else [])))
    cases.append(("uniform-unequal-areas", request([cell(1, 20, 0), cell(.25, 5, 0)],
                 [{"from": 0, "to": 1, "conductance": .05}])))
    cases.append(("zero-beta", request([cell(1, 20)], [], [dict(net=0, cell=0, lengthKm=2, beta=0)], trips)))
    for path in sorted((args.output / "inputs").glob("*.json")):
        cases.append((path.stem, json.loads(path.read_bytes())))
    results = []
    for name, configuration in cases:
        result = verify(name, configuration, runner, args.output)
        results.append(result)
        print(name, result["status"], result.get("failed", result.get("error", "")), flush=True)
    archive = ROOT / "build-graphe-7d-2-f" / "revue-mainteneurs"
    for path in sorted(archive.glob("J-*-7j-native-request.json")):
        configuration = json.loads(path.read_bytes())
        configuration["ecology"]["reactionVersion"] = 1
        result = verify(path.stem, configuration, runner, args.output)
        results.append(result)
        print(path.stem, result["status"], result.get("error"), flush=True)
    if args.progression:
        configurations = dict(cases)
        passed = {row["case"] for row in results if row["status"] == "passed"}
        for name, horizons in [("H-3", [30, 60]), ("H-complet-S0", [30, 60]), ("viablab-1000t-1j", [7])]:
            if name not in passed:
                continue
            for days in horizons:
                extended = {**configurations[name], "endDay": days}
                label = f"{name}-prolonge-{days}j"
                result = verify(label, extended, runner, args.output)
                results.append(result)
                print(label, result["status"], result.get("failed", result.get("error", "")), flush=True)
                if result["status"] != "passed":
                    break
    report = dict(strict=STRICT, python=sys.version, results=results)
    (args.output / "qualification.json").write_text(json.dumps(report, indent=2), encoding="utf8")


if __name__ == "__main__":
    main()
