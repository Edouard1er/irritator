"""Independent root and biomass references for the 11G.2 numerical qualification."""

import argparse
from collections import defaultdict
from copy import deepcopy
from decimal import Decimal, localcontext
from hashlib import sha256
import json
import math
from pathlib import Path
from random import Random
from runpy import run_path
import subprocess
from time import perf_counter

from native_benchmark import run_native


def decimal_crossing(coefficients):
    with localcontext() as context:
        context.prec = 85
        a, b, c, upper, lower = map(Decimal.from_float, coefficients)
        first = c or b or a
        if (upper == 0 and first > 0) or (lower == 0 and first < 0):
            return 0.
        if not first:
            return math.inf
        extrema = []
        if a:
            discriminant = b*b - 3*a*c
            if discriminant >= 0:
                s = discriminant.sqrt()
                extrema = [(-b-s)/(3*a), (-b+s)/(3*a)]
        elif b:
            extrema = [-c/(2*b)]
        lead = a or b or c
        end = 2 * (1 + max(abs(value/lead) for value in (a, b, c, upper, lower)))
        left = Decimal(0)
        for right in sorted({date for date in extrema if 0 < date < end}) + [end]:
            def increment(t):
                return t * (c + t * (b + t * a))

            value = increment(right)
            error = Decimal('1e-75') * max(abs(value), upper, lower)
            direction, gap = (1, upper) if value > upper + error else (-1, lower)
            if direction * value > gap + error:
                for _ in range(2300):
                    middle = (left + right) / 2
                    if middle == left or middle == right:
                        break
                    if direction * increment(middle) > gap:
                        right = middle
                    else:
                        left = middle
                return float((left + right) / 2)
            left = right
        return math.inf


def certify_roots(executable):
    rng = Random(1102)
    cases = [
        (1., -4., 5., 2., 1.), (-1., 4., -5., 1., 2.),
        (1., -3., 3., 1., 1.), (1., 0., -1., 0., 1.),
        (-1., 0., 1., 0., 1.), (0., -1., 2., 1., 2.),
        (0., -1., 2., 1. - 2**-32, 2.), (1e-9, -1., 1., 1e-20, 1.),
        (0., 0., 0., 0., 0.), (0., 0., -2., 3., 1.),
        (0., 0., 1., math.ulp(0.), 1.),
        (0., 0., 2.**-1020, .25, .25),
        (2.**-970, -2.**-659, 2.**-200, 2.**-800, 1.),
        (2.**900, -2.**800, -2.**500, 2.**700, 2.**650),
    ]
    for _ in range(256):
        a, b, c = [rng.randrange(-32, 33) * 2.**rng.randrange(-28, 29) for _ in range(3)]
        cases.append((a, b, c, 2.**rng.randrange(-28, 29), 2.**rng.randrange(-28, 29)))
    encoded = '\n'.join(' '.join(map(str, case)) for case in cases)
    run = subprocess.run([str(executable.resolve()), '--crossings'], input=encoded, text=True,
                         check=True, capture_output=True)
    worst = 0.
    for case, value in zip(cases, run.stdout.splitlines(), strict=True):
        expected = decimal_crossing(case)
        actual = float(value)
        if math.isinf(expected) or expected == 0.:
            assert actual == expected, (case, expected, actual)
        else:
            relative = abs(actual / expected - 1.)
            worst = max(relative, worst)
            assert relative < 2e-10, (case, expected, actual, relative)
    print(json.dumps(dict(cases=len(cases), maximumRelativeCrossingError=worst)), flush=True)


def evolve(stock, r, capacity, k, duration):
    """Return the exact stock and its integral for one constant-coefficient period."""
    if stock == 0. or duration == 0.:
        return stock, 0.
    a = r - k
    b = r / capacity
    h = duration if a == 0. else math.expm1(a*duration) / a
    if b == 0.:
        return stock * math.exp(a*duration), stock * h
    correction = b * stock * h
    return stock * math.exp(a*duration) / (1. + correction), math.log1p(correction) / b


def analytical_cells(request, native, oracle):
    eco = request['ecology']
    arrivals = oracle['operations'](request)
    assert arrivals == [tuple(row[:3]) for row in native['netEmissions']]
    by_day = defaultdict(list)
    for day, net, operation in arrivals:
        by_day[day].append((net, operation))
    shares = defaultdict(list)
    for share in eco['shares']:
        shares[share['cell']].append(share)
    data = native['coupled']
    dates = data['dates']
    assert set(by_day).issubset(dates)
    cells = eco['cells']
    stock = [cell['initialBiomassKg'] for cell in cells]
    net_active = [False]*request['netCount']
    capture = previous_day = 0.
    errors = dict(stockKg=0., stateDensity=0., density=0., rms=0., stateRms=0.,
                  band=0., captureKg=0., captureRate=0., balanceKg=0.)
    total_area = sum(cell['areaKm2'] for cell in cells)
    for frame, day in enumerate(dates):
        pressure = oracle['pressure_at'](eco, previous_day)
        current_pressure = oracle['pressure_at'](eco, day)
        current_active = net_active.copy()
        for net, operation in by_day[day]:
            if operation != 1:
                current_active[net] = operation == 0
        squared_q = squared_x = 0.
        for i, cell in enumerate(cells):
            area = cell['areaKm2']
            k = pressure[i] * sum(share['lengthKm'] * share['beta'] for share in shares[i]
                                  if net_active[share['net']]) / area
            stock[i], integral = evolve(stock[i], cell.get('growthPerDay', 0.),
                                        area * cell.get('capacityDensityKgKm2', 100.), k, day - previous_day)
            capture += k * integral
            offset = 6 * (frame * len(cells) + i)
            x, q, _, harvest, _, balance = data['cells'][offset:offset+6]
            current_k = current_pressure[i] * sum(share['lengthKm'] * share['beta'] for share in shares[i]
                                                  if current_active[share['net']]) / area
            errors['stockKg'] = max(errors['stockKg'], abs(x - stock[i]))
            errors['stateDensity'] = max(errors['stateDensity'], abs(x - stock[i]) / area)
            errors['density'] = max(errors['density'], abs(q - stock[i] / area))
            squared_q += area * (q - stock[i] / area)**2
            squared_x += (x - stock[i])**2 / area
            errors['band'] = max(errors['band'], abs(x / area - q))
            errors['captureRate'] = max(errors['captureRate'], abs(harvest - current_k * stock[i]))
            errors['balanceKg'] = max(errors['balanceKg'], abs(balance))
        errors['rms'] = max(errors['rms'], math.sqrt(squared_q / total_area))
        errors['stateRms'] = max(errors['stateRms'], math.sqrt(squared_x / total_area))
        errors['captureKg'] = max(errors['captureKg'], abs(capture - data['mass'][3*frame+1]))
        net_active = current_active
        previous_day = day
    errors['finalReferenceStockKg'] = sum(stock)
    errors['finalReferenceCaptureKg'] = capture
    return errors


def low_stock_matrix(original):
    variants = {
        'above': {}, 'equal': {'density': .00025}, 'below': {'density': .000025}, 'zero': {'density': 0.},
        'areaAtConstantStock': {'area': 4e-5}, 'areaAtConstantDensity': {'area': 4e-5, 'density': 20.},
        'quantum': {'quantum': .000125}, 'catchability': {'beta': .025}, 'length': {'length': .002},
        'duration': {'remove': .7}, 'growth': {'growth': .1},
        'balancedGrowthAndFishing': {'beta': .001, 'growth': .1, 'area': .00001, 'density': .0001},
        'diffusion': {'diffusion': 1e-6},
        'zeroWithInflow': {'diffusion': 1e-6, 'density': 0., 'growth': .1},
        'zeroWithTwoInflowsAndFishing': {'diffusion': 1e-5, 'density': 0., 'extraInflow': True},
        'veryLowStock': {'density': 1e-9},
        'largeArea': {'area': .04, 'density': 20.},
        'twoNets': {'secondNet': .35},
        'closureReopening': {'closure': (.9, 2.)},
    }
    for name, change in variants.items():
        request = deepcopy(original)
        eco = request['ecology']
        cell, = eco['cells']
        share, = eco['shares']
        cell['areaKm2'] = change.get('area', cell['areaKm2'])
        if 'density' in change:
            cell['initialBiomassKg'] = change['density'] * cell['areaKm2']
        cell['growthPerDay'] = change.get('growth', cell['growthPerDay'])
        eco['quantumDensity'] = change.get('quantum', eco['quantumDensity'])
        share['beta'] = change.get('beta', share['beta'])
        share['lengthKm'] = change.get('length', share['lengthKm'])
        eco['bandDiagnostics'] = True
        if 'remove' in change:
            request['trips'].append({**request['trips'][0], 'startDay': change['remove'], 'operation': 2})
        if 'diffusion' in change:
            eco['cells'].append({**cell, 'initialBiomassKg': 40*cell['areaKm2']})
            eco['edges'].append({'from': 0, 'to': 1, 'conductance': change['diffusion']})
        if 'extraInflow' in change:
            eco['cells'].append({**cell, 'initialBiomassKg': 5*cell['areaKm2']})
            eco['edges'].append({'from': 0, 'to': 2, 'conductance': change['diffusion'] / 10})
        if 'secondNet' in change:
            request['netCount'] = 2
            request['trips'].append({**request['trips'][0], 'startDay': change['secondNet'], 'net': 1})
            eco['shares'].append({**share, 'net': 1})
            eco['recovery'] = {'boatCount': 2, 'netBoats': [0, 1]}
        if 'closure' in change:
            start, end = change['closure']
            eco['reservePressure'] = {'schemaVersion': 1, 'reserves': [
                dict(id='J', startDay=start, endDay=end, mode='residual-pressure', coefficient=0., cells=[0])
            ]}
        yield name, json.dumps(request, separators=(',', ':')).encode()


def campaign(args):
    oracle = run_path(str(Path(__file__).with_name('oracle-11d-1.py')))
    runner = args.runner.resolve()
    identity = sha256(runner.read_bytes()).hexdigest()
    args.output.mkdir(parents=True, exist_ok=True)
    inputs = [path.read_bytes() for path in args.inputs]
    cases = [(f'P{i:02}', content) for i, content in enumerate(inputs, 1)]
    if args.matrix:
        cases.extend(low_stock_matrix(json.loads(inputs[0])))
    failures = []
    for name, encoded in cases:
        (args.output / f'{name}.input.json').write_bytes(encoded)
        began = perf_counter()
        code, stdout, stderr, peak = run_native(str(runner), encoded)
        row = dict(case=name, code=code, runnerSha256=identity, nativeSha256=sha256(encoded).hexdigest(),
                   peakBytes=peak, elapsedMs=(perf_counter() - began) * 1000)
        if code:
            row['error'] = stderr.decode(errors='replace').strip()
            failures.append(name)
        else:
            (args.output / f'{name}.output.json').write_bytes(stdout)
            request, native = json.loads(encoded), json.loads(stdout)
            data = native['coupled']
            row.update({key: data[key] for key in ('minimumBiomassKg', 'minimumDensityKgKm2', 'physicalSteps')})
            if 'stockBands' in data:
                row['stockBands'] = data['stockBands']
            if request['ecology']['edges']:
                row['errors'], row['failedCriteria'] = oracle['check'](request, native, step_factor=.025)
            else:
                row['errors'] = analytical_cells(request, native, oracle)
                limits = dict(stockKg=.01, stateDensity=.01, density=.01, rms=.003, stateRms=.003,
                              captureKg=.01, captureRate=.001, balanceKg=1e-7,
                              band=request['ecology']['quantumDensity'] + 1e-9)
                row['failedCriteria'] = [key for key, limit in limits.items() if row['errors'][key] > limit]
            if min(row['minimumBiomassKg'], row['minimumDensityKgKm2']) < 0.:
                row['failedCriteria'].append('positivity')
            if row['failedCriteria']:
                failures.append(name)
        print(json.dumps(row), flush=True)
    return bool(failures)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='mode', required=True)
    sub.add_parser('roots').add_argument('executable', type=Path)
    simulations = sub.add_parser('campaign')
    simulations.add_argument('runner', type=Path)
    simulations.add_argument('output', type=Path)
    simulations.add_argument('inputs', nargs='+', type=Path)
    simulations.add_argument('--matrix', action='store_true')
    args = parser.parse_args()
    if args.mode == 'roots':
        certify_roots(args.executable)
    else:
        raise SystemExit(campaign(args))


if __name__ == '__main__':
    main()
