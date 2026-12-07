"""Independent continuous reference with exact breaks at native operation dates."""

import argparse
from collections import defaultdict
import json
import math
import mmap
import os
from pathlib import Path
import re
import subprocess
import tempfile
import time

import numpy as np
from native_benchmark import peak_working_set, run_native


def operations(request):
    rows = []
    for trip in request['trips']:
        day = trip['startDay']
        for stage in trip['stages'][:trip['arrivalStage']]:
            day += stage.get('waitDay', stage.get('lengthM', 0) / (24000 * trip['speedKmh']))
        rows.append((day, trip['net'], trip['operation']))
    return sorted(rows)


def pressure_at(ecology, day):
    factors = np.ones(len(ecology['cells']))
    for rule in ecology.get('reservePressure', {}).get('reserves', []):
        if rule['startDay'] <= day and (rule['endDay'] is None or day < rule['endDay']):
            cells = rule['cells']
            factors[cells] = np.minimum(factors[cells], rule.get('coefficient', 0.))
    return factors


def integrate(ecology, dates, events, net_count, step_factor, *, unweighted_density=False):
    area, initial, rate, capacity = np.asarray([
        [c['areaKm2'], c['initialBiomassKg'], c.get('growthPerDay', 0), c.get('capacityDensityKgKm2', 100)]
        for c in ecology['cells']]).T
    n = len(area)
    edges = ecology['edges']
    a, b = (np.array([e[key] for e in edges], dtype=int) for key in ('from', 'to'))
    conductance = np.asarray([e['conductance'] for e in edges])
    shares = ecology['shares']
    net, cell = (np.array([s[key] for s in shares], dtype=int) for key in ('net', 'cell'))
    intensity = np.asarray([s['beta'] * s['lengthKm'] for s in shares])
    diffusion_scale = (np.bincount(a, weights=conductance, minlength=n) +
                       np.bincount(b, weights=conductance, minlength=n)) / area
    state = np.zeros((3, n))
    state[0] = initial / area
    result = np.empty((len(dates), 3, n))
    active = np.zeros(net_count, dtype=bool)
    changes = defaultdict(list)
    for day, index, port in events:
        if port != 1:
            changes[day].append((index, port == 0))

    def rhs(value, harvest, pressure):
        density = value[0]
        flux = conductance * (density[a] - density[b])
        diffusion = (np.bincount(b, weights=flux, minlength=n) - np.bincount(a, weights=flux, minlength=n)) / area
        growth = rate * density * (1 - density / capacity)
        return np.array([growth + diffusion - harvest * density, growth * area,
                         density if unweighted_density else pressure * density])

    previous = 0.
    for frame, day in enumerate(dates):
        for index, opened in changes[previous]:
            active[index] = opened
        pressure = pressure_at(ecology, previous)
        harvest = pressure * np.bincount(cell, weights=active[net] * intensity, minlength=n) / area
        stiffness = max(1., np.max(diffusion_scale + harvest + rate * (1 + 2 * np.abs(state[0]) / capacity)))
        count = max(1, math.ceil((day - previous) * stiffness / step_factor))
        h = (day - previous) / count
        if h:
            for _ in range(count):
                k1 = rhs(state, harvest, pressure)
                k2 = rhs(state + h / 2 * k1, harvest, pressure)
                k3 = rhs(state + h / 2 * k2, harvest, pressure)
                k4 = rhs(state + h * k3, harvest, pressure)
                state += h / 6 * (k1 + 2 * k2 + 2 * k3 + k4)
        result[frame] = state
        previous = day
    return result, area, a, b, conductance, net, cell, intensity


def check(request, native, *, step_factor=.20, integrator=integrate):
    data = native['coupled']
    dates = np.asarray(data['dates'])
    events = operations(request)
    if events != [tuple(row[:3]) for row in native['netEmissions']]:
        raise ValueError('Chronologie native différente des étapes nautiques planifiées.')
    if not {event[0] for event in events}.issubset(dates):
        raise ValueError('Date d’opération absente de la collecte.')
    boundaries = {day for rule in request['ecology'].get('reservePressure', {}).get('reserves', [])
                  for day in (rule['startDay'], rule['endDay']) if day is not None and day <= request['endDay']}
    if not boundaries.issubset(dates):
        raise ValueError('Date réglementaire absente de la collecte.')
    args = request['ecology'], dates, events, request['netCount']
    fine, area, a, b, g, net, cell, intensity = integrator(*args, step_factor)
    coarse = integrator(*args, 2 * step_factor)[0]
    density, production, integral = fine.transpose(1, 0, 2)
    flux = g * (density[:, a] - density[:, b])
    cells = np.asarray(data['cells']).reshape(len(dates), len(area), 6)
    shares = np.asarray(data['shares']).reshape(len(dates), len(net), 3)
    accumulated = np.zeros(len(net))
    opens = np.full(len(net), -1, dtype=int)
    actual_dates = {day: i for i, day in enumerate(dates)}
    net_shares = [np.flatnonzero(net == i) for i in range(request['netCount'])]
    by_day = defaultdict(list)
    for day, index, port in events:
        by_day[day].append((index, port))
    maximum_capture = maximum_rate = maximum_total = maximum_transfer = 0.
    postings = np.zeros(request['netCount'])
    transfers = defaultdict(list)
    for day, index, quantity in data.get('recovery', {}).get('transfers', []):
        transfers[day].append((index, quantity))
    for i, day in enumerate(dates):
        for index, port in by_day[day]:
            selected = net_shares[index]
            if port == 0:
                opens[selected] = actual_dates[day]
            elif port == 2:
                accumulated[selected] += intensity[selected] * (integral[i, cell[selected]] - integral[opens[selected], cell[selected]])
                opens[selected] = -1
        active = opens >= 0
        caught = accumulated.copy()
        caught[active] += intensity[active] * (integral[i, cell[active]] - integral[opens[active], cell[active]])
        maximum_capture = max(maximum_capture, maximum(shares[i, :, 2] - caught))
        pressure = pressure_at(request['ecology'], day)
        maximum_rate = max(maximum_rate, maximum(shares[i, :, 1] - active * intensity * density[i, cell] * pressure[cell]))
        maximum_total = max(maximum_total, abs(sum(caught) - data['mass'][3 * i + 1]))
        for index, quantity in transfers[day]:
            expected = sum(caught[net_shares[index]])
            maximum_transfer = max(maximum_transfer, abs(quantity - (expected - postings[index])))
            postings[index] = expected
    errors = dict(density=maximum(cells[:, :, 1] - density), stock=maximum(cells[:, :, 0] - density * area),
                  rms=maximum(np.sqrt(np.average((cells[:, :, 1] - density) ** 2, weights=area, axis=1))),
                  rmsUnweighted=maximum(np.sqrt(np.mean((cells[:, :, 1] - density) ** 2, axis=1))),
                  flux=maximum(np.asarray(data['flux']).reshape(flux.shape) - flux),
                  capture_rate=maximum_rate, captures=maximum_capture, totalCaptures=maximum_total, transfers=maximum_transfer,
                  oracleConvergence=maximum(coarse - fine))
    limits = dict(density=.01, stock=.01, rms=.003, rmsUnweighted=.003, flux=.001, capture_rate=.001, captures=.01,
                  totalCaptures=.01, transfers=.01, oracleConvergence=1e-4)
    if 'productionKg' in data:
        errors['production'] = maximum(np.asarray(data['productionKg']).reshape(production.shape) - production)
        limits['production'] = .10
    return errors, [key for key, limit in limits.items() if errors[key] > limit]


def maximum(values):
    return float(np.max(np.abs(values), initial=0))


def measure_volume(label, runner, request, directory):
    # Spool only this benchmark's stdout so its measurement process need not
    # hold another decoded copy of every observed value.
    encoded = json.dumps(request, separators=(',', ':')).encode()
    with tempfile.TemporaryFile(dir=directory) as output, subprocess.Popen([runner, '--guiers-coupled'],
            stdin=subprocess.PIPE, stdout=output, stderr=subprocess.PIPE) as process:
        start = time.perf_counter()
        try:
            _, stderr = process.communicate(encoded, timeout=180)
        except subprocess.TimeoutExpired:
            process.kill()
            _, stderr = process.communicate()
        elapsed = (time.perf_counter() - start) * 1000
        size = os.fstat(output.fileno()).st_size
        row = dict(id=label, elapsedMs=elapsed, inputBytes=len(encoded), stdoutBytes=size,
                   peakWorkingSetBytes=peak_working_set(process))
        if process.returncode or not size:
            output.seek(0)
            return {**row, 'status': 'native-error', 'exitCode': process.returncode,
                    'error': (stderr or output.read(2048)).decode(errors='replace')}
        began = time.perf_counter()
        with mmap.mmap(output.fileno(), 0, access=mmap.ACCESS_READ) as data:
            wanted = b'dates|cells|shares|flux|mass|productionKg|productionTotalKg|edgeIntegralsKg|netStock|boatStock'
            observed = 0
            for array in re.finditer(rb'"(' + wanted + rb')":\[([^\]]*)\]', data):
                first, last = array.span(2)
                count = int(last > first)
                for offset in range(first, last, 1024 * 1024):
                    count += data[offset:min(offset + 1024 * 1024, last)].count(b',')
                observed += count
                if array[1] == b'dates':
                    row['dates'] = count
            for name in ('nativeMs', 'constructionMs', 'initializationMs', 'simulationMs', 'finalizationMs', 'serializationMs',
                         'stdoutWriteMs', 'models', 'connections', 'physicalSteps', 'messages', 'transitions', 'collectionMs'):
                value = re.search(rb'"' + name.encode() + rb'":([-0-9.eE+]+)', data)
                if value:
                    row[name] = json.loads(value[1])
        return {**row, 'values': observed, 'status': 'executed', 'scanMs': (time.perf_counter() - began) * 1000}


def measure(label, runner, request):
    encoded = json.dumps(request, separators=(',', ':')).encode()
    start = time.perf_counter()
    code, stdout, stderr, peak = run_native(runner, encoded, timeout=180)
    summary = dict(id=label, elapsedMs=(time.perf_counter() - start) * 1000,
                   inputBytes=len(encoded), stdoutBytes=len(stdout), peakWorkingSetBytes=peak)
    if code or not stdout:
        raw = json.loads(stdout) if stdout else {}
        return {**summary, 'status': 'native-error', 'error': raw.get('error', stderr.decode(errors='replace')), 'exitCode': code}
    raw = json.loads(stdout)
    coupled = raw['coupled']
    arrays = ('dates', 'cells', 'shares', 'flux', 'mass', 'productionKg', 'productionTotalKg', 'edgeIntegralsKg')
    values = sum(len(coupled.get(key, [])) for key in arrays) + sum(
        len(array) for key, array in coupled.get('recovery', {}).items() if key in ('netStock', 'boatStock', 'mass'))
    summary.update({key: raw.get(key) for key in ('nativeMs', 'constructionMs', 'initializationMs', 'simulationMs', 'finalizationMs',
                                                 'serializationMs', 'stdoutWriteMs')})
    summary.update({key: coupled[key] for key in ('models', 'connections', 'physicalSteps', 'messages', 'transitions', 'collectionMs')})
    summary.update(dates=len(coupled['dates']), values=values)
    errors, failures = check(request, raw)
    return {**summary, 'status': 'accuracy-failed' if failures else 'checked', 'errors': errors, 'failures': failures}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('runner', type=Path)
    parser.add_argument('programmes', nargs='+', type=Path)
    parser.add_argument('--horizons', action='store_true', help='historical series with native net index zero only')
    parser.add_argument('--volumes', action='store_true')
    args = parser.parse_args()
    settings = dict(PROCESS_MEMORY_BYTES=805306368, NATIVE_BYTES=16777216, OBSERVATION_VALUES=25000000,
                    NAVIGATION_MODELS=300000, NAVIGATION_STAGES=285000, BOATS=1100, NETS=4000,
                    OPERATIONS=12000, CONTRIBUTIONS=12000, END_DAY=365, PHYSICAL_STEPS=2000000)
    for name, value in settings.items():
        os.environ.setdefault(f'GUIERS_{name}', str(value))
    for path in args.programmes:
        document = json.loads(path.read_bytes())
        payload = document.get('payload', document)
        cases = [(path.stem, payload)]
        if args.horizons:
            ecology = payload['ecology']
            cells_without_growth = [{**cell, 'growthPerDay': 0.} for cell in ecology['cells']]
            first_net = [share for share in ecology['shares'] if share['net'] == 0]
            simulations = [(name, growth, diffusion, fishing) for name, growth, diffusion, fishing in
                           [('growth', True, False, False), ('diffusion', False, True, False),
                            ('growth-diffusion', True, True, False), ('fishing', False, False, True),
                            ('complete', True, True, True)]]
            cases = [(f'H-{day}-{name}', {**payload, 'endDay': day, 'netCount': int(fishing),
                      'trips': [trip for trip in payload['trips'] if trip['net'] == 0] if fishing else [],
                      'ecology': {**{key: value for key, value in ecology.items() if key != 'recovery'},
                                  'shares': first_net if fishing else [], 'edges': ecology['edges'] if diffusion else [],
                                  'cells': ecology['cells'] if growth else cells_without_growth,
                                  **({'recovery': {'boatCount': 1, 'netBoats': [0]}} if fishing else {})}})
                     for day in [7, 14, 30, 60, 90, 180, 365] for name, growth, diffusion, fishing in simulations]
        if args.volumes:
            eco = payload['ecology']
            width = 5 + 7 * len(eco['cells']) + 2 * len(eco['edges']) + 3 * len(eco['shares'])
            width += eco['recovery']['boatCount'] + payload['netCount'] + 3
            cases = [(f'V-{values}', {**payload, 'ecology': {**eco, 'sampleStepDay': payload['endDay'] / (values / width)}})
                     for values in [1_000_000, 2_000_000, 5_000_000, 10_000_000, 20_000_000]]
        for label, configuration in cases:
            result = measure_volume(label, args.runner.resolve(), configuration, path.resolve().parent) if args.volumes \
                else measure(label, args.runner.resolve(), configuration)
            print(json.dumps(result), flush=True)


if __name__ == '__main__':
    main()
