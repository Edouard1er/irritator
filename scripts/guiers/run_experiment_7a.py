"""Execute Irritator and compare its published series to the supplied daily BDF reference."""
import argparse
import csv
import ctypes
import json
import math
import subprocess
import time
from ctypes import wintypes
from pathlib import Path


class ProcessMemory(ctypes.Structure):
    _fields_ = [("size", wintypes.DWORD), ("faults", wintypes.DWORD)] + [
        (name, ctypes.c_size_t) for name in ("peakWorkingSet", "workingSet", "quotaPeakPaged", "quotaPaged",
                                           "quotaPeakNonPaged", "quotaNonPaged", "pagefile", "peakPagefile")
    ]


def run_native(runner, request, command, root):
    root.mkdir()
    payload = (json.dumps(request, separators=(",", ":"), allow_nan=False) + "\n").encode()
    (root / "request.json").write_bytes(payload)
    stdout = root / "stdout.json"
    peak = 0
    launch = time.perf_counter()
    with (root / "request.json").open("rb") as stdin, stdout.open("xb") as out, (root / "stderr.txt").open("xb") as err:
        with subprocess.Popen([str(runner), command], stdin=stdin, stdout=out, stderr=err) as process:
            handle = None
            if hasattr(ctypes, "WinDLL"):
                kernel = ctypes.WinDLL("kernel32", use_last_error=True)
                kernel.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
                kernel.OpenProcess.restype = wintypes.HANDLE
                kernel.CloseHandle.argtypes = [wintypes.HANDLE]
                memory_info = ctypes.WinDLL("psapi").GetProcessMemoryInfo
                memory_info.argtypes = [wintypes.HANDLE, ctypes.POINTER(ProcessMemory), wintypes.DWORD]
                handle = kernel.OpenProcess(0x0410, False, process.pid)
            stop = False
            try:
                while process.poll() is None:
                    if handle:
                        usage = ProcessMemory(size=ctypes.sizeof(ProcessMemory))
                        if memory_info(handle, ctypes.byref(usage), usage.size):
                            peak = max(peak, usage.peakWorkingSet)
                    if time.perf_counter() - launch >= 10 or stdout.stat().st_size > 24 * 1024 * 1024:
                        stop = True
                        process.kill()
                        break
                    time.sleep(0.01)
                process.wait()
                code = process.returncode
            finally:
                if handle:
                    kernel.CloseHandle(handle)
    metadata = dict(wallMs=(time.perf_counter() - launch) * 1000, peakWorkingSetBytes=peak or None,
                    inputBytes=len(payload), outputBytes=stdout.stat().st_size, exitCode=code)
    if stop:
        return None, {**metadata, "status": "interrupted", "reason": "deadline or output size limit"}
    result = json.loads(stdout.read_bytes()) if metadata["outputBytes"] else {}
    if code:
        return None, {**metadata, "status": "failed", "error": result.get("error", result)}
    return result, metadata


def load_reference(path, populations):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        expected = [f"C{i}" for i in range(len(populations))]
        assert reader.fieldnames == ["time", *expected, "total", "density_min", "density_max"]
        result = {int(float(row["time"])): [float(row[k]) for k in expected] for row in reader}
    assert list(result) == list(range(101))
    assert result[0] == [p["initialBiomassKg"] for p in populations]
    return result


def diagnostics(result, config, reference, small_ids):
    obs = result["observations"]
    profiles = config["observationProfile"]
    complete = profiles == "complete"
    spatial = profiles != "biomass"
    populations, edges = config["populations"], config["edges"]
    areas = [p["areaKm2"] for p in populations]
    ids = [p["id"] for p in populations]
    def series(key, name):
        return obs[f"root/{key}/{name}"]
    biomass = [series(i, "B") for i in ids]
    samples = result["frameCount"]
    def metric(values):
        return max(map(abs, values), default=0)
    masses = [math.fsum(frame) for frame in zip(*biomass, strict=True)]
    step = config["simulation"]["sampleStepDay"]
    area = math.fsum(areas)
    small = [i for i, name in enumerate(ids) if name in small_ids]
    native_density = [series(i, "density") for i in ids] if spatial else None
    derived_density = [[b / a for b in values] for values, a in zip(biomass, areas, strict=True)]
    density = native_density if spatial else derived_density
    assert all(math.isfinite(value) for values in obs.values() for value in values)
    assert all(values[0] == p["initialBiomassKg"] for values, p in zip(biomass, populations, strict=True))
    summary = dict(areaKm2=area, negativeBiomassCount=sum(b < 0 for values in biomass for b in values),
                   negativeDensityCount=sum(d < 0 for values in density for d in values),
                   minBiomassKg=min(map(min, biomass)), maxBiomassKg=max(map(max, biomass)),
                   minDensityKgKm2=min(map(min, density)), maxDensityKgKm2=max(map(max, density)),
                   densitySource="native" if spatial else "B/A",
                   finalMassKg=masses[-1], cumulativeFrames=samples)
    if all(p["growthPerDay"] == 0 for p in populations):
        summary["massConservationMaxErrorKg"] = metric(m - masses[0] for m in masses)
    if spatial:
        delta = [metric(x - y for x, y in zip(q, b, strict=True))
                 for q, b in zip(native_density, derived_density, strict=True)]
        summary["maxNativeDensityMinusBiomassOverArea"] = max(delta)
        summary["maxSmallNativeDensityMinusBiomassOverArea"] = max(delta[i] for i in small)
    if complete:
        edges_degree = {i: 0 for i in ids}
        flux_expected = {i: 0.0 for i in ids}
        for edge in edges:
            eid, source, target = edge["id"], edge["sourceId"], edge["targetId"]
            initial = edge["conductanceKm2PerDay"] * (series(source, "density")[0] - series(target, "density")[0])
            assert abs(series(eid, "flux")[0] - initial) <= 1e-12
            flux_expected[source] -= initial
            flux_expected[target] += initial
            edges_degree[source] += 1
            edges_degree[target] += 1
        for i, p in zip(ids, populations, strict=True):
            capacity = p["areaKm2"] * p["capacityDensityKgKm2"]
            growth = p["growthPerDay"] * p["initialBiomassKg"] * (1 - p["initialBiomassKg"] / capacity)
            assert all(x == edges_degree[i] for x in series(i, "degree"))
            assert all(x == capacity for x in series(i, "K"))
            assert abs(series(i, "density")[0] - p["initialBiomassKg"] / p["areaKm2"]) < 1e-12
            assert abs(series(i, "growth")[0] - growth) < 1e-12
            assert abs(series(i, "diffusion")[0] - flux_expected[i]) < 1e-12
        summary["maxFluxAntisymmetryResidualKgPerDay"] = max(
            metric(a+b for a,b in zip(series(e["id"], "flux"), series(e["id"], "reverse"), strict=True)) for e in edges)
        summary["maxDerivativeResidualKgPerDay"] = max(
            metric(d-g-f for d,g,f in zip(series(i, "derivative"), series(i, "growth"), series(i, "diffusion"), strict=True))
            for i in ids)
        summary["maxDiffusionBalanceResidualKgPerDay"] = metric(
            math.fsum(frame) for frame in zip(*(series(i, "diffusion") for i in ids), strict=True))
        summary["degreesChecked"] = len(ids)
        summary["initialFluxesChecked"] = len(edges)

    summary["daily"] = {}
    for day, expected in reference.items():
        t = round(day / step)
        if t >= samples:
            break
        errors = [b[t] - want for b, want in zip(biomass, expected, strict=True)]
        relative = [abs(err / b) for err, b in zip(errors, expected, strict=True)]
        density_errors = [d[t] - want / a for d, want, a in zip(density, expected, areas, strict=True)]
        summary["daily"][day] = dict(massKg=masses[t], odeMassKg=math.fsum(expected),
                                     massErrorKg=masses[t] - math.fsum(expected), weightedDensityKgKm2=masses[t] / area,
                                     maxBiomassErrorKg=metric(errors), maxRelativeBiomassError=max(relative),
                                     maxDensityErrorKgKm2=metric(density_errors),
                                     maxSmallDensityErrorKgKm2=metric(density_errors[i] for i in small))
    summary["smallParts"] = {}
    final_reference = reference.get(config["simulation"]["endDay"])
    for i in small:
        summary["smallParts"][ids[i]] = dict(minBiomassKg=min(biomass[i]), maxBiomassKg=max(biomass[i]),
                                           minDensityKgKm2=min(density[i]), maxDensityKgKm2=max(density[i]),
                                           finalDensityKgKm2=density[i][-1], finalBiomassKg=biomass[i][-1])
        if final_reference:
            summary["smallParts"][ids[i]].update(finalOdeDensityKgKm2=final_reference[i] / areas[i],
                                                finalOdeBiomassKg=final_reference[i])
        if config["simulation"]["endDay"] >= 50:
            tail_start = max(40, config["simulation"]["endDay"] - 20)
            recent = density[i][round(tail_start / step):]
            increments = [b - a for a, b in zip(recent, recent[1:]) if abs(b - a) > 1e-8]
            summary["smallParts"][ids[i]].update(lateStartDay=tail_start, lateDensityRangeKgKm2=max(recent) - min(recent),
                                               lateDirectionChanges=sum(a * b < 0 for a, b in zip(increments, increments[1:])))
    return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("runner", "source", "data", "output"):
        parser.add_argument(key, type=Path)
    parser.add_argument("--group", choices=("short", "medium", "long", "quantum-short", "quantum-long", "limits", "boundary"),
                        required=True)
    args = parser.parse_args()
    args.output.mkdir()
    audit = json.loads((args.data / "audit.json").read_bytes())
    small_ids = {p["id"] for p in audit["smallParts"]}
    groups = {
        "short": [(1, "complete", 0.1, "kg", 0.001), (1, "spatial", 0.1, "kg", 0.001)],
        "medium": [(days, "spatial", 0.5, "kg", 0.001) for days in (10, 20)],
        "long": [(100, profile, 1, "kg", 0.001) for profile in ("biomass", "spatial")],
        "quantum-short": [(1, "complete", 0.1, "kg/km2", q) for q in (0.1, 0.01, 0.001)],
        "quantum-long": [(days, "spatial", 0.5, "kg/km2", q) for days in (10, 20, 100) for q in (0.1, 0.01, 0.001)],
        "limits": [(100, profile, 1, "kg", 0.001) for profile in ("spatial-flux", "complete")]
                  + [(260, "biomass", 1, "kg/km2", 0.001)],
        "boundary": [(1, "spatial-flux", 0.1, "kg", 0.001), (50, "spatial", 0.1, "kg", 0.001)]
                    + [(day, "spatial", 0.1, "kg/km2", q) for day, q in
                       ((50, 0.1), (50, 0.01), (50, 0.001), (80, 0.1), (80, 0.01))],
    }
    index = {}
    for scenario in ("pure", "logistic"):
        config = json.loads((args.data / f"guiers-{scenario}.json").read_bytes())
        reference = load_reference(args.source / f"reference_{scenario}.csv", config["populations"])
        variants = groups[args.group]
        if args.group == "short":
            variants = [*variants, (100, "spatial", 1, "kg", 0.001)]
        for day, profile, step, unit, quantum in variants:
            config["simulation"].update(endDay=day, sampleStepDay=step, quantum=dict(unit=unit, value=quantum))
            config["observationProfile"] = profile
            export = args.group == "short" and (day == 100 or profile == "spatial")
            tag = f"{scenario}-{day}d-{profile}-{'QB' if unit == 'kg' else 'QRHO'}-{quantum:g}"
            job = args.output / tag
            if export:
                export_result, export_metrics = run_native(args.runner.resolve(), config, "--graph-generic-export",
                                                           args.output / f"{tag}-export")
                if export_result is None:
                    raise RuntimeError(export_metrics)
                for name, content in export_result.items():
                    dest = args.output / f"{tag}-export" / name
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    with dest.open("xb") as stream:
                        stream.write(content.encode("utf-8"))
                index[f"{tag}-export"] = export_metrics
                if day == 100:
                    continue
            native, metrics = run_native(args.runner.resolve(), config, "--graph-generic", job)
            if native:
                assert (native["declaredModelCount"], native["nativeModelCount"], native["couplingCount"]) == (11707, 12987, 16601)
                stats = diagnostics(native, config, reference, small_ids)
                with (job / "diagnostics.json").open("x", encoding="utf-8") as stream:
                    json.dump(stats, stream, indent=2, allow_nan=False)
                metrics.update({k: v for k, v in native.items()
                                if k in ("status", "steps", "rawCount", "publicationCount", "frameCount")
                                or k.endswith(("Count", "Ms"))})
            index[tag] = metrics
            print(tag, metrics, flush=True)
    with (args.output / "metrics.json").open("x", encoding="utf-8") as stream:
        json.dump(index, stream, indent=2, allow_nan=False)


if __name__ == "__main__":
    main()
