"""Check archived interactive pressure campaigns against the independent 11D.1 RK4."""

import argparse
from collections import defaultdict
import json
from pathlib import Path
from runpy import run_path

import numpy as np

def check(store, identifier):
    directory = Path(__file__).parent
    load = run_path(str(directory / 'oracle-11f.py'))['load_object']
    archive = json.loads((store / 'interactive' / f'{identifier}.json').read_bytes())
    request = load(store, archive['input'])['native']
    steps = [load(store, ref) for ref in archive['entries']]
    return check_steps(request, steps, identifier)


def check_steps(request, steps, identifier):
    """Compare original or repeated observations without modifying the input."""
    oracle = run_path(str(Path(__file__).with_name('oracle-11d-1.py')))
    materialized = oracle['operations'](request)
    events = sorted(tuple(row) for step in steps for row in step['reply']['operations'])
    if materialized != events:
        raise ValueError('Chronologie des opérations différente du programme matérialisé.')
    eco = dict(request['ecology'])
    planned_rules = eco.get('reservePressure', {}).get('reserves', [])
    rules = list(planned_rules)
    current = {}
    for step in steps:
        entry = step.get('intervention')
        if not entry or entry['status'] != 'accepted':
            continue
        day = entry['effectiveDay']
        for action in entry['actions']:
            if action['kind'] not in ('pressure', 'reopen'):
                raise ValueError('Ce banc étudie les décisions de pression à programme fixe.')
            for cell in action['cells']:
                if cell in current:
                    current.pop(cell)['endDay'] = day
                if action['kind'] == 'pressure':
                    current[cell] = dict(startDay=day, endDay=None, coefficient=action['coefficient'], cells=[cell])
                    rules.append(current[cell])
    eco['reservePressure'] = {'reserves': rules}
    replies = [step['reply'] for step in steps]
    dates = sorted({reply['simulatedDay'] for reply in replies} | {event[0] for event in events} |
                   {boundary for rule in rules for boundary in (rule['startDay'], rule['endDay'])
                    if boundary is not None and boundary <= replies[-1]['simulatedDay']})
    frame_index = {day: i for i, day in enumerate(dates)}
    args = eco, dates, materialized, request['netCount']
    fine, area, a, b, g, net, cell, intensity = oracle['integrate'](*args, .20)
    coarse = oracle['integrate'](*args, .40)[0]
    maxabs = oracle['maximum']
    by_day = defaultdict(list)
    for day, index, operation in materialized:
        by_day[day].append((index, operation))
    by_frame = defaultdict(list)
    transfers = defaultdict(list)
    for reply in replies:
        by_frame[reply['simulatedDay']].append(reply)
        for day, index, amount in reply['transfers']:
            transfers[day].append((index, amount))
    net_shares = [np.flatnonzero(net == i) for i in range(request['netCount'])]
    opens = np.full(len(net), -1, dtype=int)
    accumulated = np.zeros(len(net))
    postings = np.zeros(request['netCount'])
    initial_stock = np.asarray([population['initialBiomassKg'] for population in eco['cells']])
    errors = dict(oracleConvergence=maxabs(fine - coarse))
    worst = {}
    limits = dict(density=.01, stock=.01, rms=.003, flux=.001, capture_rate=.001, captures=.01,
                  totalCaptures=.01, transfers=.01, oracleConvergence=1e-4, balance=1e-7)

    def max_error(name, diff):
        absolute = maxabs(diff)
        if absolute > errors.get(name, -1.):
            errors[name] = absolute
            worst[name] = {'day': day, 'index': int(np.argmax(np.abs(diff))) if np.size(diff) else None}

    # Integrate physical density without the pressure mask used for captures.
    unweighted = oracle['integrate'](*args, .20, unweighted_density=True)[0][:, 2, :]

    for day in dates:
        i = frame_index[day]
        density, _, integral = fine[i]
        for index, operation in by_day[day]:
            selected = net_shares[index]
            if operation == 0:
                opens[selected] = i
            elif operation == 2:
                accumulated[selected] += intensity[selected] * (
                    integral[cell[selected]] - fine[opens[selected], 2, cell[selected]])
                opens[selected] = -1
        active = opens >= 0
        caught = accumulated.copy()
        caught[active] += intensity[active] * (integral[cell[active]] - fine[opens[active], 2, cell[active]])
        for index, amount in transfers[day]:
            expected = sum(caught[net_shares[index]])
            max_error('transfers', amount - (expected - postings[index]))
            postings[index] = expected
        for reply in by_frame[day]:
            frame = reply['frame']
            cells = np.asarray(frame['cells']).reshape(len(area), 6)
            shares = np.asarray(frame['shares']).reshape(len(net), 3)
            pressure = oracle['pressure_at']({'cells': eco['cells'],
                'reservePressure': {'reserves': planned_rules}}, day)
            for index, coefficient, _strict in reply['policy']:
                pressure[index] = min(pressure[index], coefficient)
            max_error('density', cells[:, 1] - density)
            max_error('stock', cells[:, 0] - density * area)
            max_error('rms', np.sqrt(np.average((cells[:, 1] - density)**2, weights=area)))
            state = cells[:, 0] / area
            native_flux = np.asarray(frame['fluxKgDay'])
            ideal_flux = g * (density[a] - density[b])
            max_error('flux', native_flux - ideal_flux)
            max_error('stateDensity', state - density)
            max_error('stateRms', np.sqrt(np.average((state - density)**2, weights=area)))
            max_error('densityQuantization', state - cells[:, 1])
            max_error('stateFlux', g * (state[a] - state[b]) - ideal_flux)
            max_error('fluxRouting', native_flux - g * (cells[a, 1] - cells[b, 1]))
            max_error('localBalance', cells[:, 5])
            if 'productionKg' in frame:
                max_error('production', frame['productionKg'][0] - fine[i, 1, :].sum())
                # The legacy interactive frame carries a lake-wide production
                # total. Recover each cell's native integral by its local ledger.
                landed_and_retained = np.bincount(cell, weights=shares[:, 2], minlength=len(area))
                production = cells[:, 0] + landed_and_retained - cells[:, 4] - initial_stock - cells[:, 5]
                max_error('productionPerCell', production - fine[i, 1, :])
                max_error('productionReconciliation', production.sum() - frame['productionKg'][0])
            if 'edgeIntegralsKg' in frame:
                max_error('edgeIntegrals', np.asarray(frame['edgeIntegralsKg']) -
                          g * (unweighted[i, a] - unweighted[i, b]))
            max_error('captures', shares[:, 2] - caught)
            max_error('capture_rate', shares[:, 1] - active * intensity * density[cell] * pressure[cell])
            max_error('totalCaptures', frame['mass'][1] - caught.sum())
            max_error('balance', frame['recovery'][2])
    failures = [key for key, limit in limits.items() if errors.get(key, 0.) > limit]
    physical_limits = dict(stateDensity=.01, stateRms=.003, fluxRouting=1e-10, localBalance=1e-7,
                           densityQuantization=eco['quantumDensity'] + 1e-9)
    if 'productionPerCell' in errors:
        physical_limits.update(productionPerCell=.10, productionReconciliation=1e-7)
    diagnostics = [key for key, limit in physical_limits.items() if errors[key] > limit]
    return {'id': identifier, 'errors': errors, 'worst': worst, 'failures': failures, 'diagnosticFailures': diagnostics,
            'dates': len(dates), 'observations': len(replies)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('store', type=Path)
    parser.add_argument('archive_ids', nargs='+')
    parser.add_argument('--repeated', action='store_true', help='Lire les fichiers du banc qualifier-11g-1.mjs')
    args = parser.parse_args()
    def evaluate(identifier):
        if not args.repeated:
            return check(args.store, identifier)
        data = json.loads((args.store / f'{identifier}.json').read_bytes())
        return check_steps(data['request'], data['steps'], identifier)

    results = [evaluate(identifier) for identifier in args.archive_ids]
    for row in results:
        print(json.dumps(row))
    return int(any(row['failures'] or row['diagnosticFailures'] for row in results))


if __name__ == '__main__':
    raise SystemExit(main())
