"""Replay the exact prepared campaign loads and measure the native process."""

import argparse
import json
from math import fsum
from pathlib import Path
from time import perf_counter

from native_benchmark import run_native


def measure(runner, path, timeout):
    encoded = path.read_bytes()
    request = json.loads(encoded)
    started = perf_counter()
    code, stdout, stderr, peak = run_native(str(runner), encoded, timeout=timeout)
    elapsed = perf_counter() - started
    row = dict(input=path.name, status=code, horizon=request['endDay'], outputBytes=len(stdout),
               elapsedSeconds=elapsed, peakWorkingSetBytes=peak, inputBytes=len(encoded),
               cells=len(request['ecology']['cells']), edges=len(request['ecology']['edges']),
               shares=len(request['ecology']['shares']))
    if code != 0:
        row['diagnostic'] = stderr.decode(errors='replace').strip() or stdout.decode(errors='replace')[:500]
        return row
    result = json.loads(stdout)
    ecology = result['coupled']
    retained, recovered, inventory_residual = ecology['recovery']['mass'][-3:]
    free, caught, global_residual = ecology['mass'][-3:]
    production = ecology['productionTotalKg'][-1]
    initial = fsum(cell['initialBiomassKg'] for cell in request['ecology']['cells'])
    local_residual = max(map(abs, ecology['cells'][5::6]))
    row.update(boats=request['ecology']['recovery']['boatCount'], nativeMs=result['nativeMs'],
               models=ecology['models'], connections=ecology['connections'], physicalSteps=ecology['physicalSteps'],
               transitions=ecology['transitions'], messages=ecology['messages'], collectionMs=ecology['collectionMs'],
               retainedKg=retained, recoveredKg=recovered, freeKg=free, caughtKg=caught, productionKg=production,
               globalResidualKg=global_residual, localResidualKg=local_residual, inventoryResidualKg=inventory_residual,
               globalReconstructedResidualKg=free+retained+recovered-production-initial,
               minBiomassKg=ecology['minimumBiomassKg'], minDensityKgKm2=ecology['minimumDensityKgKm2'])
    row['balancesPassed'] = (
        row['minBiomassKg'] >= 0 and row['minDensityKgKm2'] >= 0 and
        max(local_residual, abs(global_residual), abs(inventory_residual),
            abs(row['globalReconstructedResidualKg']), abs(caught-retained-recovered)) < 1e-8
    )
    return row


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('runner', type=Path)
    parser.add_argument('inputs', nargs='+', type=Path)
    parser.add_argument('--timeout', type=float, default=180)
    args = parser.parse_args()
    for source in args.inputs:
        print(json.dumps(measure(args.runner, source, args.timeout)), flush=True)


if __name__ == '__main__':
    main()
