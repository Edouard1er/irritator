"""Run coupled H experiments at fixed physical parameters and measure the native runner."""

import argparse
from copy import deepcopy
from hashlib import sha256
import json
from pathlib import Path
from runpy import run_path
from time import perf_counter

import numpy as np
from native_benchmark import run_native


def sustain_fishing(request, selected_boats):
    """Repeat the original three-cycle programme on a subset of boats."""
    eco = request['ecology']
    recovery = eco['recovery']
    nets = [net for net, boat in enumerate(recovery['netBoats']) if boat < selected_boats]
    remap = {net: index for index, net in enumerate(nets)}
    programme = [dict(trip, net=remap[trip['net']]) for trip in request['trips'] if trip['net'] in remap]
    if not programme:
        raise ValueError('No original cycles for the selected boats')
    eco['shares'] = [dict(share, net=remap[share['net']]) for share in eco['shares'] if share['net'] in remap]
    eco['recovery'] = {'boatCount': selected_boats, 'netBoats': [recovery['netBoats'][net] for net in nets]}
    request['netCount'] = len(nets)
    request['trips'] = [dict(trip, startDay=trip['startDay'] + week)
                        for week in range(0, request['endDay'] - 6, 7)
                        for trip in programme]


def qualify(run, request, oracle, analytical):
    result = run['coupled']
    eco = request['ecology']
    days = result['dates']
    events = oracle['operations'](request)
    errors, failures = oracle['check'](request, run)
    reference, area, a, b, g, *_ = oracle['integrate'](eco, days, events, request['netCount'], .20,
                                                    unweighted_density=True)
    cells = np.asarray(result['cells']).reshape(len(days), len(area), 6)
    state = cells[:, :, 0] / area
    quantized = cells[:, :, 1]
    density, _, integral = reference.transpose(1, 0, 2)
    maximum = oracle['maximum']
    state_error = state - density
    errors.update(stateDensity=maximum(state_error),
                  stateRms=maximum(np.sqrt(np.average(state_error**2, weights=area, axis=1))),
                  densityQuantization=maximum(state - quantized), localBalance=maximum(cells[:, :, 5]),
                  stateFlux=maximum(g * (state_error[:, a] - state_error[:, b])),
                  fluxRouting=maximum(np.asarray(result['flux']).reshape(len(days), len(g)) -
                                      g * (quantized[:, a] - quantized[:, b])),
                  edgeIntegral=maximum(np.asarray(result['edgeIntegralsKg']).reshape(len(days), len(g)) -
                                       g * (integral[:, a] - integral[:, b])),
                  totalProduction=maximum(np.asarray(result['productionTotalKg']) - reference[:, 1, :].sum(axis=1)))
    extra = dict(stateDensity=.01, stateRms=.003, densityQuantization=eco['quantumDensity'] + 1e-9,
                 fluxRouting=1e-10, localBalance=1e-7)
    qualified = {'errors': errors, 'failures': failures,
                 'diagnosticFailures': [k for k, v in extra.items() if errors[k] > v],
                 'minStockKg': result['minimumBiomassKg'], 'minQuantizedDensityKgKm2': result['minimumDensityKgKm2']}
    if analytical and not eco['edges'] and eco['shares']:
        exact = analytical(request, run, oracle)
        limits = dict(stockKg=.01, stateDensity=.01, density=.01, rms=.003, stateRms=.003,
                      captureKg=.01, captureRate=.001, balanceKg=1e-7, band=eco['quantumDensity'] + 1e-9)
        qualified['analyticalErrors'] = exact
        qualified['analyticalFailures'] = [key for key, value in limits.items() if exact[key] > value]
    return qualified


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('runner', type=Path)
    parser.add_argument('input', type=Path)
    parser.add_argument('directory', type=Path)
    parser.add_argument('--quanta', nargs='+', type=float)
    parser.add_argument('--horizons', nargs='+', type=int)
    parser.add_argument('--families', nargs='+', choices=['full', 'reactionDiffusion', 'growth', 'diffusion', 'fishing',
                                                         'growthFishing', 'diffusionFishing'],
                        default=['full'])
    parser.add_argument('--repetitions', type=int, default=1)
    parser.add_argument('--band-diagnostics', action='store_true')
    parser.add_argument('--sustained-boats', type=int)
    parser.add_argument('--analytical-harvest', action='store_true')
    args = parser.parse_args()
    oracle = run_path(str(Path(__file__).with_name('oracle-11d-1.py')))
    analytical = run_path(str(Path(__file__).with_name('qualifier-11g-2.py')))['analytical_cells'] if args.analytical_harvest else None
    original = json.loads(args.input.read_bytes())
    runner = args.runner.resolve()
    args.directory.mkdir(parents=True, exist_ok=True)
    identity = sha256(runner.read_bytes()).hexdigest()
    for family in args.families:
        for horizon in args.horizons or [original['endDay']]:
            for quantum in args.quanta or [original['ecology']['quantumDensity']]:
                case = f'{family}-J{horizon}-q{quantum}'
                request = deepcopy(original)
                request['endDay'] = horizon
                eco = request['ecology']
                eco['quantumDensity'] = quantum
                if family in ('reactionDiffusion', 'growth', 'diffusion'):
                    request.update(trips=[], netCount=0)
                    eco.update(shares=[], recovery={'boatCount': 0, 'netBoats': []})
                elif args.sustained_boats:
                    sustain_fishing(request, args.sustained_boats)
                if family in ('diffusion', 'fishing', 'diffusionFishing'):
                    for cell in eco['cells']:
                        cell['growthPerDay'] = 0.
                if family in ('growth', 'fishing', 'growthFishing'):
                    eco['edges'] = []
                if args.band_diagnostics:
                    eco['bandDiagnostics'] = True
                encoded = json.dumps(request, separators=(',', ':')).encode()
                (args.directory / f'{case}.input.json').write_bytes(encoded)
                for repetition in range(args.repetitions):
                    began = perf_counter()
                    code, stdout, stderr, peak = run_native(str(runner), encoded, timeout=240)
                    row = dict(case=case, repetition=repetition + 1, runnerSha256=identity,
                               nativeSha256=sha256(encoded).hexdigest(), code=code, bytes=len(stdout), peakBytes=peak,
                               elapsedMs=(perf_counter() - began) * 1000)
                    if code:
                        row['error'] = stderr.decode(errors='replace').strip()
                        print(json.dumps(row), flush=True)
                        break
                    native = json.loads(stdout)
                    data = native['coupled']
                    row.update({key: native[key] for key in ('constructionMs', 'initializationMs', 'simulationMs',
                                                           'maximumMicrostepsAtDate')})
                    row.update({key: data[key] for key in ('physicalSteps', 'transitions', 'messages', 'models', 'connections')})
                    if 'stockBands' in data:
                        row['stockBands'] = data['stockBands']
                    row['observations'] = len(data['dates'])
                    if repetition == 0:
                        (args.directory / f'{case}.output.json').write_bytes(stdout)
                        row.update(qualify(native, request, oracle, analytical))
                    print(json.dumps(row), flush=True)


if __name__ == '__main__':
    main()
