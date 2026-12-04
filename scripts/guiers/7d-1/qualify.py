"""Replays the isolated historical Cell/Edge model against an independent ODE."""

import argparse
import csv
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys

import numpy as np
import scipy
from scipy.integrate import solve_ivp
from scipy.sparse import bmat, coo_matrix, diags


def read(path):
    return json.loads(path.read_bytes())


def write(path, obj):
    path.write_text(json.dumps(obj, indent=2, allow_nan=False) + "\n", encoding="utf-8")


def sha(path):
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def make_fixture(cells, edges=(), days=7):
    return {
        "kind": "graph-generic", "schemaVersion": 2, "observationProfile": "spatial",
        "simulation": {"beginDay": 0, "endDay": days, "sampleStepDay": 0.1,
                       "quantum": {"unit": "kg/km2", "value": 0.001}},
        "populations": [{"id": name, "position": {"x": 0, "y": 0}, "areaKm2": area,
                         "initialBiomassKg": area * density, "growthPerDay": rate,
                         "capacityDensityKgKm2": kappa}
                        for name, area, density, rate, kappa in cells],
        "edges": [{"id": f"E{i}", "sourceId": a, "targetId": b, "conductanceKm2PerDay": g}
                  for i, (a, b, g) in enumerate(edges)],
    }


def fixtures(small_area):
    def cell(name, density=20, area=1, rate=0.1, kappa=100):
        return name, area, density, rate, kappa

    return {
        "L0": make_fixture([cell("A", 5, rate=0), cell("B", rate=0)], [("A", "B", 0.05)]),
        "L1": make_fixture([cell("A")], days=20),
        "L2": make_fixture([cell("A", 0)]),
        "L3": make_fixture([cell("A", 100)]),
        "L4": make_fixture([cell("A", 150)], days=20),
        "L5": make_fixture([cell("A"), cell("B")], [("A", "B", 0.05)]),
        "L6": make_fixture([cell("A", 5), cell("B")], [("A", "B", 0.05)]),
        "L7": make_fixture([cell("A"), cell("B", area=0.5)], [("A", "B", 0.05)]),
        "L8": make_fixture([cell("A", 0), cell("B")], [("A", "B", 0.05)]),
        "L9": make_fixture([cell("C0083", 20, small_area), cell("Neighbor", 5)],
                           [("C0083", "Neighbor", small_area * 59.296966397570756)]),
        "L10": make_fixture([cell("A", 35, rate=0, kappa=30), cell("B", 7, 0.3, 0.25, 15),
                             cell("C", 25, 0.6, 0.03, 12)], [("A", "B", 0.02), ("B", "C", 0.07)]),
        "L11": make_fixture([cell("A", 99.9999), cell("B", 120, rate=0, kappa=150),
                             cell("C", 1e-8), cell("D", 3e-8)],
                            [("A", "B", 0.05), ("C", "D", 0.025)]),
    }


class PhysicalModel:
    def __init__(self, request):
        cells = request["populations"]
        self.ids = [cell["id"] for cell in cells]
        self.n = len(cells)
        lookup = {k: i for i, k in enumerate(self.ids)}
        self.area, self.initial, self.rate, self.kappa = np.asarray([
            [cell[key] for cell in cells] for key in
            ("areaKm2", "initialBiomassKg", "growthPerDay", "capacityDensityKgKm2")
        ])
        self.capacity = self.area * self.kappa
        self.rho0 = self.initial / self.area
        pairs = [sorted([edge["sourceId"], edge["targetId"]]) for edge in request["edges"]]
        self.a = np.array([lookup[a] for a, _ in pairs], dtype=int)
        self.b = np.array([lookup[b] for _, b in pairs], dtype=int)
        self.edges = request["edges"]
        self.conductance = np.array([edge["conductanceKm2PerDay"] for edge in self.edges])
        rows = np.arange(len(self.edges))
        self.gradient = coo_matrix(
            (np.r_[self.conductance, -self.conductance],
             (np.r_[rows, rows], np.r_[self.a, self.b])),
            shape=(len(self.edges), self.n)
        ).tocsc()
        incidence = coo_matrix(
            (np.r_[-1 / self.area[self.a], 1 / self.area[self.b]],
             (np.r_[self.a, self.b], np.r_[rows, rows])),
            shape=(self.n, len(self.edges))
        ).tocsc()
        self.diffusion = incidence @ self.gradient

    def reaction(self, rho):
        return self.rate * rho * (1 - rho / self.kappa)

    def reference(self, dates, rtol, atol):
        if not self.edges:
            # Exact continuous solution including B0=0, r=0 and B0>K.
            u = np.expm1(-dates[:, None] * self.rate)
            rho = self.rho0 / (1 + (1 - self.rho0 / self.kappa) * u)
            return rho, (rho - self.rho0) * self.area, np.zeros((len(dates), 0))

        def rhs(_, y):
            rho = y[:self.n]
            reaction = self.reaction(rho)
            return np.r_[reaction + self.diffusion @ rho, reaction, self.gradient @ rho]

        def jac(_, y):
            d = diags(self.rate * (1 - 2 * y[:self.n] / self.kappa))
            zero = diags(np.zeros(self.n))
            edge_zero = coo_matrix((len(self.edges), len(self.edges)))
            return bmat([[self.diffusion + d, zero, None],
                         [d, zero, None],
                         [self.gradient, None, edge_zero]], format="csc")

        # Scales for absolute integrated edge flux match the smaller incident
        # area, so C0083 receives the same density accuracy as interior cells.
        scale = np.minimum(self.area[self.a], self.area[self.b])
        y0 = np.r_[self.rho0, np.zeros(self.n + len(self.edges))]
        result = solve_ivp(rhs, (0, dates[-1]), y0, method="BDF", t_eval=dates, jac=jac,
                           rtol=rtol, atol=atol * np.r_[np.ones(2 * self.n), scale])
        if not result.success:
            raise RuntimeError(result.message)
        return result.y[:self.n].T, result.y[self.n:2 * self.n].T * self.area, result.y[2 * self.n:].T


def absolute_max(value):
    return float(np.max(np.abs(value), initial=0.0))


def position_max(values, dates, ids):
    i, j = np.unravel_index(np.abs(values).argmax(), values.shape)
    return {"value": float(abs(values[i, j])), "signed": float(values[i, j]),
            "day": float(dates[i]), "cell": ids[j]}


def balance_ratios(delta, initial, current, amplitudes):
    scale = np.maximum(np.maximum(1, np.abs(initial)), np.maximum(np.abs(current), amplitudes))
    return absolute_max(delta / (1e-9 + 1e-11 * scale))


def native_run(exe, request, folder, filename="native.json", options=None):
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "request.json").write_text(json.dumps(request, separators=(",", ":")), encoding="utf-8")
    options_path = folder / Path(filename).with_suffix(".options.json")
    if filename == "native.json":
        options_path = folder / "options.json"
    write(options_path, options or {})
    env = dict(os.environ, IRRITATOR_GUIERS_7A_BIS="1")
    with (folder / "request.json").open("rb") as source, (folder / filename).open("wb") as target:
        result = subprocess.run([exe, options_path], env=env, stdin=source,
                                stdout=target, stderr=subprocess.PIPE, timeout=90)
    (folder / Path(filename).with_suffix(".stderr")).write_bytes(result.stderr)
    if result.returncode != 0:
        raise RuntimeError(result.stderr.decode(errors="replace"))
    return read(folder / filename)


def evaluate(name, request, native, folder):
    physics = PhysicalModel(request)
    frames = native["frames"]
    dates = np.array([frame["day"] for frame in frames])
    stock, density, reaction, production, consumed = np.array(
        [frame["cells"] for frame in frames]).transpose(2, 0, 1)
    flux, integral, opposite, opposite_integral = np.array(
        [frame["edges"] for frame in frames]).reshape(len(dates), len(physics.edges), 4).transpose(2, 0, 1)
    rho, ref_production, ref_edge = physics.reference(dates, 1e-11, 1e-13)
    rho0, ref_production0, ref_edge0 = physics.reference(dates, 1e-9, 1e-11)
    ref_stock = rho * physics.area
    ref_flux = (physics.gradient @ rho.T).T
    diffusion = np.zeros_like(stock)
    for k, (a, b) in enumerate(zip(physics.a, physics.b, strict=True)):
        diffusion[:, a] += opposite_integral[:, k]
        diffusion[:, b] += integral[:, k]
    local = stock - physics.initial - production - diffusion
    mass = stock.sum(axis=1)
    mass0 = physics.initial.sum()
    net_production = production.sum(axis=1)
    global_residual = mass - mass0 - net_production
    groups = {label: mask for label, mask in (
        ("south", physics.rho0 < 10), ("north", physics.rho0 >= 10)
    )} if physics.n == 449 else {"first": np.arange(physics.n) == 0}
    zone_results = {}
    for label, mask in groups.items():
        orientation = mask[physics.a].astype(float) - mask[physics.b]
        outward = integral @ orientation
        initial = physics.initial[mask].sum()
        current = stock[:, mask].sum(axis=1)
        source = production[:, mask].sum(axis=1)
        residual = current - initial - source + outward
        zone_results[label] = {"residualKg": absolute_max(residual),
                               "ratio": balance_ratios(residual, initial, current, abs(source) + abs(outward)),
                               "lastOutflowKg": float(outward[-1])}
    max_density = position_max(density - rho, dates, physics.ids)
    max_stock = position_max(stock - ref_stock, dates, physics.ids)
    coherence = position_max(density - stock / physics.area, dates, physics.ids)
    rms = np.sqrt(np.average((density - rho) ** 2, axis=1, weights=physics.area))
    min_stock = min(x["stock"][0] for x in native["segments"].values())
    min_density = min(x["density"][0] for x in native["segments"].values())
    min_reaction = min(x["reaction"][0] for x in native["segments"].values())
    violations = {k: v["firstViolation"] for k, v in native["segments"].items() if "firstViolation" in v}
    production_error = production - ref_production
    production_limit = 1e-4 * np.maximum(max(1, mass0), abs(ref_production).sum(axis=1))
    production_ratio = abs(production_error.sum(axis=1)) / production_limit
    production_worst = production_ratio.argmax()
    paired = absolute_max(flux + opposite)
    paired_cumulative = absolute_max(integral + opposite_integral)
    analytical_formula = physics.area * physics.reaction(rho)
    stock_formula = physics.rate * ref_stock * (1 - ref_stock / physics.capacity)
    ref_error = {
        "density": absolute_max(rho - rho0),
        "stock": absolute_max((rho - rho0) * physics.area),
        "mass": absolute_max(((rho - rho0) * physics.area).sum(axis=1)),
        "productionCell": absolute_max(ref_production - ref_production0),
        "productionTotal": absolute_max((ref_production - ref_production0).sum(axis=1)),
        "edgeCumulative": absolute_max(ref_edge - ref_edge0),
    }
    checks = {
        "density": max_density["value"] <= 0.1,
        "stock": max_stock["value"] <= 0.1,
        "rms": float(rms.max()) <= 0.01,
        "coherence": coherence["value"] <= 0.1,
        "temporalBand": not violations,
        "nonNegative": min(min_stock, min_density, float(stock.min()), float(density.min())) >= 0,
        "productionCell": absolute_max(production_error) <= 0.1,
        "productionGlobal": production_ratio[production_worst] <= 1,
        "localBalance": balance_ratios(local, physics.initial, stock, abs(production) + abs(diffusion)) <= 1,
        "globalBalance": balance_ratios(global_residual, mass0, mass, abs(net_production)) <= 1,
        "zoneBalance": all(row["ratio"] <= 1 for row in zone_results.values()),
        "consumedBalance": balance_ratios(stock - physics.initial - consumed, physics.initial, stock, abs(consumed)) <= 1,
        "oppositeFlux": paired <= 1e-12 and paired_cumulative <= 1e-9,
        "formulaUnits": absolute_max(analytical_formula - stock_formula) <= 1e-12,
        "oracleConvergence": all(ref_error[k] <= limit for k, limit in
                                 {"density": 1e-4, "stock": 1e-4, "mass": 1e-3,
                                  "productionCell": 1e-4, "productionTotal": 1e-3}.items()),
    }
    if name in {"L0", "H-pure"}:
        checks["pure"] = absolute_max(mass - mass0) <= 1e-6 * mass0 and not np.any(production)
    if name in {"L2", "L3"}:
        checks["equilibrium"] = bool(np.all(stock == physics.initial)) and not np.any(production)
    if name == "L4":
        checks["aboveCapacity"] = stock[0, 0] == physics.initial[0] and bool(np.all(np.diff(stock[:, 0]) < 0)) and net_production[-1] < 0
    if name in {"L5", "L7"}:
        checks["zeroFlux"] = absolute_max(flux) <= 1e-12 and absolute_max(density[:, 0] - density[:, 1]) <= 1e-10
    if name == "L8":
        checks["recolonization"] = stock[-1, 0] > 0 and production[-1, 0] > 0
    if name == "L11":
        checks["reactionSignChange"] = bool(np.any(reaction[:, 0] > 0) and np.any(reaction[:, 0] < 0))
    if name.startswith("H-rd"):
        checks["historicalMass"] = (
            bool(np.all(np.diff(mass) >= 0)) and mass.max() <= physics.capacity.sum()
            and absolute_max((mass - ref_stock.sum(axis=1)) / ref_stock.sum(axis=1)) <= 1e-4
        )
    weight = physics.area / physics.area.sum()
    variance = ((density - density @ weight[:, None]) ** 2) @ weight
    ref_variance = ((rho - rho @ weight[:, None]) ** 2) @ weight
    with (folder / "series.csv").open("w", newline="", encoding="utf-8") as file:
        out = csv.writer(file)
        out.writerow(["day", "massKg", "refMassKg", "productionKg", "refProductionKg", "rmsDensity",
                      "variance", "refVariance", "maxFluxKgDay", "refMaxFluxKgDay",
                      "maxLocalResidualKg", "globalResidualKg", "firstStockKg", "refFirstStockKg"])
        for i, day in enumerate(dates):
            out.writerow([day, mass[i], ref_stock[i].sum(), net_production[i], ref_production[i].sum(), rms[i],
                          variance[i], ref_variance[i], absolute_max(flux[i]), absolute_max(ref_flux[i]),
                          absolute_max(local[i]), global_residual[i], stock[i, 0], ref_stock[i, 0]])
    np.savez_compressed(folder / "oracle.npz", days=dates, ids=physics.ids, density=rho, stock=ref_stock,
                        production=ref_production, flux=ref_flux, diffusionIntegrals=ref_edge)
    return {
        "checks": {key: bool(value) for key, value in checks.items()}, "passed": all(checks.values()),
        "maxDensity": max_density, "maxStock": max_stock, "coherence": coherence, "peakRms": float(rms.max()),
        "maxFluxErrorKgDay": absolute_max(flux - ref_flux),
        "maxIntegratedFluxErrorKg": absolute_max(integral - ref_edge),
        "maxLocalResidualKg": absolute_max(local), "maxGlobalResidualKg": absolute_max(global_residual),
        "maxConsumedResidualKg": absolute_max(stock - physics.initial - consumed),
        "maxPairFluxKgDay": paired, "maxPairCumulativeKg": paired_cumulative, "zones": zone_results,
        "minStockKg": min_stock, "minDensity": min_density, "minReactionKgDay": min_reaction,
        "maxProductionCellErrorKg": absolute_max(production_error),
        "maxProductionGlobalErrorKg": absolute_max(production_error.sum(axis=1)),
        "worstProductionRatio": {"day": float(dates[production_worst]),
                                 "ratio": float(production_ratio[production_worst]),
                                 "limitKg": float(production_limit[production_worst]),
                                 "errorKg": float(production_error.sum(axis=1)[production_worst])},
        "finalMassKg": float(mass[-1]), "finalProductionKg": float(net_production[-1]),
        "refFinalProductionKg": float(ref_production[-1].sum()), "bandViolations": violations,
        "oracleRefinement": ref_error,
        "meta": {key: value for key, value in native.items()
                 if key not in {"frames", "segments", "fluxBounds", "biomassJets"}},
        "responseBytes": (folder / "native.json").stat().st_size,
    }


def historical_comparison(args, reference, graph_path):
    results = {}
    for mode in ("pure", "logistic"):
        physics = PhysicalModel(read(args.archive / f"{mode}-qrho-0.001" / graph_path))
        with (reference / f"reference_{mode}.csv").open(encoding="utf-8", newline="") as file:
            rows = list(csv.DictReader(file))
        rho = np.array([[float(row[f"C{int(name[1:])}"]) for name in physics.ids] for row in rows]) / physics.area
        for profile, _, runner, archived in args.profiles:
            root = args.out / "historique" / profile
            daily, fine = (read(root / f"{mode}-{step}.json") for step in ("1", "0.1"))
            obs = daily["observations"]
            old = read(archived / f"native-{mode}-0.1.json")["observations"]
            quantized = np.array([obs[f"root/{name}/density"] for name in physics.ids]).T
            stock = np.array([obs[f"root/{name}/B"] for name in physics.ids]).T
            discrepancy = np.array([np.array(fine["observations"][f"root/{name}/density"])
                                    - np.array(fine["observations"][f"root/{name}/B"]) / area
                                    for name, area in zip(physics.ids, physics.area, strict=True)]).T
            results[f"{profile}-{mode}"] = {
                "dailyFineEqual": all(v == fine["observations"][k][::10] for k, v in obs.items()),
                "identicalToArchive": old == fine["observations"],
                "runnerSha256": sha(runner), "referenceSha256": sha(reference / f"reference_{mode}.csv"),
                "density": position_max(quantized - rho, np.arange(len(rows)), physics.ids),
                "stock": position_max(stock - rho * physics.area, np.arange(len(rows)), physics.ids),
                "coherence": position_max(discrepancy, np.arange(len(discrepancy)) / 10, physics.ids),
                "peakRms": float(np.sqrt(np.average((quantized-rho)**2, axis=1, weights=physics.area)).max()),
                "steps": fine["steps"], "fineValues": sum(map(len, fine["observations"].values())),
            }
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    parser.add_argument("--archive", type=Path, default=Path("build-graphe-7a-bis/campaign"))
    parser.add_argument("--reference", type=Path, default=Path("build-graphe-7a-bis/source/graph-guiers-1000m"))
    parser.add_argument("--profiles", nargs=4, metavar=("NAME", "PROBE", "RUNNER", "ARCHIVED_NATIVE"),
                        action="append", required=True)
    args = parser.parse_args()
    args.profiles = [(name, Path(probe).resolve(), Path(runner), Path(archive))
                     for name, probe, runner, archive in args.profiles]
    graph_path = Path("grid-1/request.json")
    pure_archive = read(args.archive / "pure-qrho-0.001" / graph_path)
    log_archive = read(args.archive / "logistic-qrho-0.001" / graph_path)
    small_area = next(cell["areaKm2"] for cell in log_archive["populations"] if cell["id"] == "C0083")
    write(args.out / "historique" / "comparaison.json", historical_comparison(args, args.reference, graph_path))
    summary = {"numpy": np.__version__, "scipy": scipy.__version__, "python": sys.version,
               "areaC0083": small_area, "profiles": {}}
    for profile, exe, _, _ in args.profiles:
        cases = {}
        summary["profiles"][profile] = {"probeSha256": sha(exe), "cases": cases}

        def run(name, request, repeat=False):
            folder = args.out / "campagne" / profile / name
            try:
                native = native_run(exe, request, folder)
                result = evaluate(name, request, native, folder)
                if repeat:
                    replay = native_run(exe, request, folder, "native-repeat.json")
                    volatile = {"buildMs", "observationMs", "nativeAndSegmentMs", "peakWorkingSetBytes"}
                    result["checks"]["repeat"] = all(native[key] == replay[key] for key in native if key not in volatile)
                    result["passed"] = all(result["checks"].values())
            except (RuntimeError, subprocess.TimeoutExpired) as error:
                result = {"passed": False, "error": str(error)}
            cases[name] = result
            write(folder / "result.json", result)
            write(args.out / "qualification.json", summary)
            print(profile, name, "PASS" if result["passed"] else
                  [k for k, ok in result.get("checks", {}).items() if not ok] or result["error"], flush=True)
            return result["passed"]

        for name, request in fixtures(small_area).items():
            run(name, request, repeat=True)
        # These are witnesses for independent sequences, including if a fixture fails.
        # They never authorize escalation of a rejected profile.
        pure = pure_archive
        log = json.loads(json.dumps(log_archive))
        log["simulation"]["endDay"] = 7
        growth = {**log, "edges": []}
        run("H-pure", pure, repeat=True)
        run("H-growth", growth, repeat=True)
        passed = all(case["passed"] for case in cases.values())
        coarse = json.loads(json.dumps(fixtures(small_area)["L6"]))
        coarse["simulation"]["quantum"]["value"] = 0.01
        run("L6-qrho-0.01", coarse, repeat=True)
        if not passed:
            continue
        for days in (7, 30, 60, 100):
            request = {**log, "simulation": {**log["simulation"], "endDay": days}}
            if not run(f"H-rd-{days}", request):
                break


if __name__ == "__main__":
    main()
