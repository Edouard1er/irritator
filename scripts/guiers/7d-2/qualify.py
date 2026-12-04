"""Qualify the preregistered P1 reaction, diffusion and fishing fixtures."""

import argparse
import csv
from copy import deepcopy
import hashlib
import json
from pathlib import Path
import re
import subprocess

import numpy as np
from numpy.polynomial.legendre import leggauss

from reference import Reference, analytic, operations


HERE = Path(__file__).resolve().parent


def write(path, value):
    path.write_text(json.dumps(value, indent=2, allow_nan=False) + '\n', encoding='utf-8')


def sha(path):
    with path.open('rb') as source:
        return hashlib.file_digest(source, 'sha256').hexdigest()


def maximum(value):
    return float(np.max(np.abs(value), initial=0.0))


def request_for(protocol, case):
    cells = [protocol['defaults'] | cell for cell in case['cells']]
    cells = [{key: cell[key] for key in ('areaKm2', 'initialBiomassKg', 'growthPerDay', 'capacityDensityKgKm2')}
             for cell in cells]
    shares = [dict(net=row[0], cell=row[1], lengthKm=row[2], beta=protocol['defaults']['beta'])
              for row in case.get('shares', [])]
    edges = [dict(zip(('from', 'to', 'conductance'), row, strict=True)) for row in case.get('edges', [])]
    trips = [dict(startDay=day, speedKmh=6, stages=[], arrivalStage=0, net=net, operation=port)
             for day, net, port in case.get('ops', [])]
    if case.get('navigation'):
        trips[0].update(startDay=0., stages=[{'lengthM': 18000}], arrivalStage=1)
    count = max((share['net'] for share in shares), default=-1) + 1
    end = case.get('endDay', protocol['defaults']['endDay'])
    ecology = dict(quantumDensity=protocol['quantumDensity'],
                   sampleStepDay=case.get('sampleStepDay', protocol['defaults']['sampleStepDay']),
                   cells=cells, edges=edges, shares=shares,
                   recovery=dict(boatCount=count, netBoats=list(range(count))))
    if 'closureDay' in case:
        ecology['observationDays'] = [case['closureDay'], case['reopeningDay']]
    return dict(profile=protocol['profile'], schemaVersion=1, endDay=end, trips=trips, netCount=count, ecology=ecology)


def run_native(executable, request, folder, name='native'):
    folder.mkdir(parents=True, exist_ok=True)
    request_path = folder / f'{name}-request.json'
    write(request_path, request)
    with request_path.open('rb') as source, (folder / f'{name}.json').open('wb') as output, \
            (folder / f'{name}.stderr').open('wb') as errors:
        result = subprocess.run([executable], stdin=source, stdout=output, stderr=errors, timeout=120)
    output = folder / f'{name}.json'
    payload = json.loads(output.read_bytes())
    if (result.returncode == 0) == ('error' in payload):
        raise RuntimeError(f'Inconsistent status in {output}')
    return payload, output.stat().st_size


def decomposed(folder, data, cells, dates, routed, reference):
    def integration(jets, rate, capacity):
        jets = np.asarray(jets)
        nodes, weights = leggauss(4)

        def segment(row, days):
            h = days * (nodes + 1) / 2
            stock = np.polynomial.polynomial.polyval(h, row[1:])
            return days * ((rate * stock * (1 - stock / capacity)) @ weights) / 2

        preceding = np.r_[0., np.cumsum([segment(row, stop - row[0]) for row, stop in zip(jets, jets[1:, 0])])]
        index = np.searchsorted(jets[:, 0], dates, side='right') - 1
        return np.array([preceding[j] + segment(jets[j], date - jets[j, 0]) for j, date in zip(index, dates)])

    summaries = []
    native = np.asarray(data['independentReactionIntegralsKg']).reshape(len(dates), len(cells), 2)
    quadrature_error = 0.
    with (folder / 'decomposition.csv').open('w', newline='', encoding='utf-8') as output:
        writer = csv.writer(output)
        writer.writerow(('jour', 'population', 'routé_kg', 'Fq_kg', 'FX_kg', 'référence_kg',
                         'opérateurs_kg', 'quantification_kg', 'trajectoire_kg'))
        for i, (cell, jets) in enumerate(zip(cells, data['biomassJets'], strict=True)):
            args = cell['growthPerDay'], cell['areaKm2'] * cell['capacityDensityKgKm2']
            q, x = (integration(jets[key], *args) for key in ('q', 'X'))
            quadrature_error = max(quadrature_error, maximum(q - native[:, i, 0]), maximum(x - native[:, i, 1]))
            terms = [routed[:, i] - q, q - x, x - reference[:, i]]
            writer.writerows(zip(dates, [i] * len(dates), routed[:, i], q, x, reference[:, i], *terms))
            summaries.append(dict(operatorsKg=float(terms[0][-1]), quantificationKg=float(terms[1][-1]),
                                  trajectoryKg=float(terms[2][-1])))
    return summaries, quadrature_error


def flux_directional(dates, jets):
    """Integrate each side of zero with linear interpolation between grid points."""
    left, right = jets[:-1], jets[1:]
    duration = np.diff(dates)[:, None]
    positive_left, positive_right = np.maximum(left, 0), np.maximum(right, 0)
    positive = (positive_left + positive_right) * duration / 2
    crossing = ((left > 0) & (right < 0)) | ((left < 0) & (right > 0))
    denominator = np.where(crossing, np.abs(left) + np.abs(right), 1)
    split = np.where(crossing, positive * (positive_left + positive_right) / denominator, positive)
    net = (left + right) * duration / 2
    return float(split.sum()), float((split - net).sum())


def first_crossing(error):
    match = re.search(r'on \[([^,]+), ([^\]]+)\].*jet (.+)$', error['message'])
    if match is None:
        return None
    start, detected = map(float, match.group(1, 2))
    jet = np.array([float(value) for value in match.group(3).split()])
    roots = np.polynomial.polynomial.polyroots(jet)
    downwards = [root.real for root in roots if abs(root.imag) <= 1e-12 and 0 <= root.real <= detected - start
                 and np.polynomial.polynomial.polyval(root.real, np.polynomial.polynomial.polyder(jet)) < 0]
    return dict(segmentStartDay=start, detectedDay=detected, jet=jet.tolist(),
                firstCrossingInSegmentDay=start + min(downwards) if downwards else None)


def assess(executable, request, folder, case):
    result, size = run_native(executable, request, folder)
    if 'error' in result:
        return dict(strict=False, ecological=False, error=result['error'],
                    firstCrossing=first_crossing(result['error']), bytes=size)
    coupled = result['coupled']
    physics = Reference(request['ecology'])
    dates = np.asarray(coupled['dates'])
    events = sorted((day, net, port) for day, net, port, _ in result['netEmissions'])
    planned = operations(request)
    calendar_ok = len(planned) == len(events) and all(
        abs(day - expected) <= 1e-12 and (net, port) == (expected_net, expected_port)
        for (day, net, port), (expected, expected_net, expected_port) in zip(events, planned))
    calendar_ok = calendar_ok and set(day for day, _, _ in events) <= set(dates)
    fine = physics.run(dates, events, request['netCount'], 1e-11, 1e-13)
    coarse = physics.run(dates, events, request['netCount'], 1e-9, 1e-11)
    np.savez_compressed(folder / 'reference.npz', dates=dates, **fine)
    convergence = {key: maximum(values - coarse[key]) for key, values in fine.items()}
    global_convergence = max(maximum((fine[k] - coarse[k]).sum(axis=1)) for k in ('stock', 'production', 'captures'))
    n, s, e = len(physics.area), len(physics.net), len(physics.a)

    def frames(key, shape, data=coupled):
        return np.asarray(data[key]).reshape(len(dates), *shape)

    cells = frames('cells', (n, 6))
    stock, rho, cell_effort, cell_rate, _diffusion, local_residual = cells.transpose(2, 0, 1)
    effort, rate, captures = frames('shares', (s, 3)).transpose(2, 0, 1)
    flux = frames('flux', (e,))
    production = frames('productionKg', (n,))
    net_count = request['netCount']
    net_capture = np.zeros((len(dates), net_count))
    reference_net_capture = net_capture.copy()
    for i, net in enumerate(physics.net):
        net_capture[:, net] += captures[:, i]
        reference_net_capture[:, net] += fine['captures'][:, i]
    mass = frames('mass', (3,))
    recovery = coupled['recovery']
    inventories = frames('mass', (3,), recovery)
    pre_transfer = np.asarray(coupled['beforeRecovery']).reshape(-1, 7)
    m0 = float(physics.initial.sum())
    tol = 1e-9 + 1e-11 * m0
    production_limit = 1e-4 * np.maximum(max(1., m0), np.abs(fine['production']).sum(axis=1))
    diag = coupled['segmentDiagnostics']['cells']
    errors = dict(density=maximum(rho - fine['density']),
                  rms=float(np.max(np.sqrt(((rho - fine['density'])**2) @ physics.area / physics.area.sum()))),
                  biomass=maximum(stock - fine['stock']),
                  catches=max(maximum(net_capture - reference_net_capture),
                              maximum((captures - fine['captures']).sum(axis=1))),
                  captureRate=maximum(rate - fine['capture_rate']), flux=maximum(flux - fine['flux']),
                  productionCell=maximum(production - fine['production']),
                  productionGlobalRatio=maximum((production - fine['production']).sum(axis=1) / production_limit))
    if e:
        row, edge = np.unravel_index(np.abs(flux - fine['flux']).argmax(), flux.shape)
        edge_input = request['ecology']['edges'][edge]
        errors['fluxLocation'] = dict(day=float(dates[row]), edge=edge_input.get('id', int(edge)),
                                      native=float(flux[row, edge]), reference=float(fine['flux'][row, edge]))
    density = stock / physics.area
    mean_density = mass[:, 0] / physics.area.sum()
    variance = (density - mean_density[:, None])**2 @ physics.area / physics.area.sum()
    cumulative_effort = np.r_[0., np.cumsum(effort[:-1].sum(axis=1) * np.diff(dates) * 24)]
    by_cell_effort, by_cell_rate = np.zeros_like(cell_effort), np.zeros_like(cell_rate)
    for i, cell_index in enumerate(physics.cell):
        by_cell_effort[:, cell_index] += effort[:, i]
        by_cell_rate[:, cell_index] += rate[:, i]
    integral_error = stock - physics.initial - frames('integralOfConsumedDerivativeKg', (n,))
    metrics = dict(localResidualKg=maximum(local_residual), globalResidualKg=maximum(mass[:, 2]),
                   inventoryResidualKg=maximum(inventories[:, 2]),
                   minimumStockKg=min(row['minimumStockKg'] for row in diag),
                   minimumDensity=min(row['minimumDensityKgKm2'] for row in diag),
                   maximumBandGap=max(row['maximumBandGapKgKm2'] for row in diag),
                   bandsOutside=[i for i, row in enumerate(diag) if 'firstBandViolation' in row],
                   maximumConsumedResidualKg=maximum(integral_error),
                   finalFreeKg=float(mass[-1, 0]), finalProductionKg=float(production[-1].sum()),
                   finalCatchesKg=float(mass[-1, 1]), finalRetainedKg=float(inventories[-1, 0]),
                   finalRecoveredKg=float(inventories[-1, 1]), initialFreeKg=m0,
                   minimumFreeObservedKg=float(mass[:, 0].min()),
                   finalMeanDensity=float(mean_density[-1]), finalDensityVariance=float(variance[-1]),
                   cumulativeEffortKmHours=float(cumulative_effort[-1]),
                   cpueKgPerKmHour=float(mass[-1, 1] / cumulative_effort[-1]) if cumulative_effort[-1] > 0 else None,
                   productionLessCatchKg=float(production[-1].sum() - mass[-1, 1]))
    if production[-1].sum() > 0 and mass[-1, 1] > 0:
        metrics['captureToNetProduction'] = float(mass[-1, 1] / production[-1].sum())
    checks = {
        'calendar': calendar_ok and dates[0] == 0 and dates[-1] == request['endDay'],
        'referenceConvergence': max(convergence.values()) <= 1e-4 and global_convergence <= 1e-3,
        'captureAndRates': errors['catches'] <= .01 and max(errors['captureRate'], errors['flux']) <= .001,
        'production': errors['productionCell'] <= .1 and errors['productionGlobalRatio'] <= 1,
        'areaQuantum': maximum(np.asarray(coupled['quantumBiomassKg']) - physics.area * result['quantumDensity']) == 0,
        'effort': maximum(effort - fine['effort']) <= 1e-9,
        'captureCouplings': (maximum(rate - physics.beta * effort * rho[:, physics.cell]) <= 1e-9 and
                             maximum(by_cell_effort - cell_effort) <= 1e-9 and maximum(by_cell_rate - cell_rate) <= 1e-9),
        'coherence': maximum(rho - density) <= .1,
        'positivity': min(metrics['minimumStockKg'], metrics['minimumDensity'], float(rate.min(initial=0)),
                          float(np.diff(captures, axis=0).min(initial=0))) >= -1e-12,
        'inventorySign': float(inventories[:, :2].min(initial=0)) >= 0,
        'band': not metrics['bandsOutside'],
        'localBalance': bool(np.all(np.abs(local_residual) <= 1e-9 + 1e-11 * physics.initial)),
        'globalBalance': max(metrics['globalResidualKg'], metrics['inventoryResidualKg']) <= tol,
        'consumedBalance': bool(np.all(np.abs(integral_error) <= 1e-9 + 1e-11 *
                               np.maximum(np.maximum(1., physics.initial), np.abs(stock)))),
        'captureStock': maximum(mass[:, 1] - inventories[:, :2].sum(axis=1)) <= tol,
    }
    expected_transfers = [(day, net) for day, net, port in events if port in (1, 2)]
    transfers = recovery['transfers']
    transfer_errors = []
    transfer_checks = []
    previous = np.zeros(net_count)
    previous_ref = np.zeros(net_count)
    for day, net, kg in transfers:
        index = np.searchsorted(dates, day)
        current, ref_current = net_capture[index, net], reference_net_capture[index, net]
        transfer_errors.append(float(kg - (ref_current - previous_ref[net])))
        transfer_checks.append(abs(kg - (current - previous[net])) <=
                               1e-12 + 8 * np.finfo(float).eps * max(abs(current), abs(previous[net])))
        previous[net], previous_ref[net] = current, ref_current
    checks['transfers'] = ([(day, net) for day, net, _ in transfers] == expected_transfers and
                          all(transfer_checks) and maximum(transfer_errors) <= .01)
    checks['bothSidesOfRecovery'] = list(pre_transfer[:, 0]) == sorted({day for day, _ in expected_transfers})
    for day, free, biological, retained, recovered, caught, residual in pre_transfer:
        i = np.searchsorted(dates, day)
        kg = sum(amount for transfer_day, _, amount in transfers if day == transfer_day)
        checks['bothSidesOfRecovery'] &= max(abs(residual), abs(free - mass[i, 0]),
                                           abs(biological - production[i].sum()), abs(caught - mass[i, 1]),
                                           abs(retained - kg - inventories[i, 0]),
                                           abs(recovered + kg - inventories[i, 1])) <= tol
    geography = {}
    for name, members in case.get('zones', {}).items():
        members = np.asarray(members, dtype=int)
        zone_catches = captures[:, np.isin(physics.cell, members)].sum(axis=1)
        zone_initial = physics.initial[members].sum()
        zone_stock = stock[:, members].sum(axis=1)
        zone_production = production[:, members].sum(axis=1)
        outward = np.isin(physics.a, members).astype(int) - np.isin(physics.b, members).astype(int)
        net_flux = frames('edgeIntegralsKg', (e,)) @ outward
        outward_flux, inward_flux = flux_directional(dates, flux * outward)
        balance = maximum(zone_stock - zone_initial - zone_production + zone_catches + net_flux)
        checks[f'zoneBalance:{name}'] = balance <= 1e-9 + 1e-11 * zone_initial
        geography[name] = dict(maximumBalanceKg=balance, finalProductionKg=float(zone_production[-1]),
                               finalCaptureKg=float(zone_catches[-1]), finalOutwardDiffusionKg=float(net_flux[-1]),
                               gridOutwardDiffusionKg=outward_flux, gridInwardDiffusionKg=inward_flux,
                               gridNetErrorKg=outward_flux - inward_flux - float(net_flux[-1]))
    closed = case.get('closed', [])
    for reserve in closed:
        start, end = reserve['startDay'], reserve['endDay'] or dates[-1]
        mask = (dates >= start) & ((dates <= end) if reserve['endDay'] is None else (dates < end))
        portions = np.isin(physics.cell, reserve['indices'])
        begin, finish = np.searchsorted(dates, [start, end])
        checks['reserve:' + reserve['id']] = (dates[begin] == start and dates[finish] == end and
            bool(np.all(effort[mask][:, portions] == 0) and np.all(rate[mask][:, portions] == 0)) and
            maximum(captures[finish, portions] - captures[begin, portions]) <= 1e-12)
        zone = geography[reserve['id']]
        zone_stock = stock[:, reserve['indices']].sum(axis=1)
        zone['stockVariationDuringClosureKg'] = float(zone_stock[finish] - zone_stock[begin])
        zone['stockVariationAfterReopeningKg'] = float(zone_stock[-1] - zone_stock[finish]) if finish < len(dates)-1 else None
    if closed:
        protected_area_days = 0.
        for start, stop in zip(dates, dates[1:]):
            active = [reserve['indices'] for reserve in closed if reserve['startDay'] <= start and
                      (reserve['endDay'] is None or start < reserve['endDay'])]
            protected_area_days += (stop - start) * physics.area[list(set().union(*active))].sum()
        metrics['protectedAreaDaysKm2'] = float(protected_area_days)
    if 'closureDay' in case:
        mask = (dates >= case['closureDay']) & (dates < case['reopeningDay'])
        portions = physics.cell == case['protectedCell']
        begin, finish = np.searchsorted(dates, [case['closureDay'], case['reopeningDay']])
        checks['reserveObservation'] = bool(np.all(effort[mask][:, portions] == 0) and
                                            np.all(rate[mask][:, portions] == 0) and
                                            maximum(captures[finish, portions] - captures[begin, portions]) <= 1e-12 and
                                            np.all(effort[finish, portions] > 0))
    if 'analyticEffort' in case:
        mu = case['analyticEffort'] * .05 / physics.area[0]
        exact_stock, exact_capture = analytic(dates, physics.initial[0], physics.area[0] * physics.kappa[0],
                                              physics.rate[0], mu)
        exact_production = exact_stock - physics.initial[0] + exact_capture
        errors['analyticalBiomass'] = maximum(stock[:, 0] - exact_stock)
        errors['analyticalCaptures'] = maximum(captures.sum(axis=1) - exact_capture)
        errors['analyticalProductionRatio'] = maximum((production[:, 0] - exact_production) / production_limit)
        checks['closedFormReference'] = max(maximum(fine['stock'][:, 0] - exact_stock),
                                           maximum(fine['captures'].sum(axis=1) - exact_capture)) <= 1e-4
        checks['analyticBalances'] = errors['analyticalCaptures'] <= .01 and errors['analyticalProductionRatio'] <= 1
    if case.get('decompose'):
        baseline = deepcopy(request)
        baseline.update(audit=False, decomposeReaction=False)
        unmonitored, _ = run_native(executable, baseline, folder, 'native-without-decomposition')
        if 'coupled' in unmonitored:
            same = unmonitored['coupled']
            keys = ('dates', 'cells', 'shares', 'flux', 'edgeIntegralsKg', 'mass', 'recovery', 'productionKg',
                    'calendarAndMessagesHash', 'transitions', 'messages', 'physicalSteps')
            checks['instrumentationNeutrality'] = all(coupled[key] == same[key] for key in keys)
        else:
            checks['instrumentationNeutrality'] = False
        metrics['decomposition'], metrics['quadratureErrorKg'] = decomposed(
            folder, coupled, request['ecology']['cells'], dates, production, fine['production'])
        checks['quadratureAgreement'] = metrics['quadratureErrorKg'] <= 1e-12 * max(1., maximum(production))
    if case.get('confluenceDay') is not None:
        publications = dict(np.asarray(coupled['activityPublications']).reshape(-1, 2))
        metrics['confluenceDay'] = case['confluenceDay']
        metrics['biomassPublicationsAtConfluence'] = int(publications.get(case['confluenceDay'], 0))
        checks['confluence'] = metrics['biomassPublicationsAtConfluence'] > 0
    if case.get('withoutFishing') and np.all(physics.rate == .1) and np.all(physics.kappa == 100):
        checks['historicalMass'] = (np.diff(mass[:, 0]).min(initial=0) >= -tol and
            np.all(mass[:, 0] <= (physics.area * physics.kappa).sum() + tol) and
            maximum((mass[:, 0] - fine['stock'].sum(axis=1)) / fine['stock'].sum(axis=1)) <= 1e-4)
    if case.get('gridReplay'):
        comparison = deepcopy(request)
        comparison['ecology']['sampleStepDay'] = 1
        comparison['decomposeReaction'] = False
        daily, _ = run_native(executable, comparison, folder, 'native-daily')
        if 'coupled' in daily:
            daily = daily['coupled']
            lookup = {day: i for i, day in enumerate(dates)}
            indices = [lookup.get(day) for day in daily['dates']]
            checks['gridInsensitivity'] = None not in indices and all(
                maximum(np.array(coupled[key]).reshape(len(dates), width)[indices] -
                        np.array(daily[key]).reshape(len(indices), width)) <= 1e-12
                for key, width in (('cells', 6*n), ('productionKg', n), ('shares', 3*s), ('flux', e), ('mass', 3)))
        else:
            checks['gridInsensitivity'] = False
    with (folder / 'series.csv').open('w', newline='', encoding='utf-8') as output:
        writer = csv.writer(output)
        writer.writerow(('jour', 'libre_kg', 'production_kg', 'capture_kg', 'retenu_kg', 'recupere_kg', 'bilan_kg',
                         'effort_km', 'effort_km_h', 'densite_moyenne_kg_km2', 'variance'))
        writer.writerows(zip(dates, mass[:, 0], production.sum(axis=1), mass[:, 1], *inventories.T,
                             effort.sum(axis=1), cumulative_effort, mean_density, variance))
    strict = errors['density'] <= .01 and errors['rms'] <= .003 and errors['biomass'] <= .01
    ecological = errors['density'] <= .1 and errors['rms'] <= .01 and errors['biomass'] <= .1
    performance = {key: result[key] for key in ('buildMs', 'executionMs', 'serializationMs',
                                                'maximumMicrostepsAtDate', 'stepLimit', 'peakWorkingSetBytes')}
    performance.update({key: coupled[key] for key in ('models', 'connections', 'transitions', 'messages',
                                                    'physicalSteps', 'collectionMs')})
    return dict(strict=bool(strict and all(checks.values())), ecological=bool(ecological and all(checks.values())),
                checks={key: bool(value) for key, value in checks.items()}, errors=errors, metrics=metrics,
                geography=geography, referenceConvergence=convergence, globalConvergenceKg=global_convergence,
                performance=performance, bytes=size)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('runner', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--historical-j', type=Path)
    parser.add_argument('--protocol', type=Path, default=HERE / 'fixtures.json')
    args = parser.parse_args()
    protocol_path = args.protocol
    protocol = json.loads(protocol_path.read_bytes())
    criteria = HERE.parent / 'CRITERES_7D_2.md'
    runner = args.runner.resolve()
    args.output.mkdir(parents=True, exist_ok=True)
    summary = dict(profile=protocol['profile'], runnerSha256=sha(runner), criteriaSha256=sha(criteria),
                   protocolSha256=sha(protocol_path), fixtures={})

    def assess_case(name, case):
        request = request_for(protocol, case)
        if case.get('decompose'):
            request['decomposeReaction'] = True
        folder = args.output / name
        qualified = assess(runner, request, folder, case)
        summary['fixtures'][name] = qualified
        write(folder / 'result.json', qualified)
        write(args.output / 'qualification.json', summary)
        print(name, qualified['strict'], qualified['ecological'], qualified.get('error') or
              [key for key, val in qualified['checks'].items() if not val], flush=True)

    for effort in protocol['analyticEffortsKm']:
        shares = [[0, 0, effort]] if effort else []
        assess_case(f'E{effort}', dict(cells=[{}], shares=shares, ops=[[0, 0, 0]] if shares else [],
                                     analyticEffort=effort, decompose=True, gridReplay=True))
    summary['minimalStrict'] = all(result['strict'] for result in summary['fixtures'].values())
    summary['minimalEcological'] = all(result['ecological'] for result in summary['fixtures'].values())
    summary['fixtureOrder'] = list(protocol['cases'])
    for name, case in protocol['cases'].items():
        case = dict(case, gridReplay=case['endDay'] >= 1 if 'endDay' in case else True)
        if name in {'RDH1', 'RDH6', 'RDH8', 'RDH10'}:
            case['decompose'] = True
        if name == 'RDH11':
            case['zones'] = {'protected': [case['protectedCell']]}
        assess_case(name, case)
        if name == 'RDH13' and summary['fixtures'][name]['ecological']:
            original = json.loads((args.output / name / 'native.json').read_bytes())
            day = original['coupled']['segmentDiagnostics']['cells'][0]['firstPositivePublicationDay']
            aligned = deepcopy(case)
            aligned['ops'] = [[day if time else time, net, port] for time, net, port in aligned['ops']]
            aligned['confluenceDay'] = day
            assess_case('RDH13-publication', aligned)
    summary['canProgressToLake'] = all(result['ecological'] for result in summary['fixtures'].values())
    if args.historical_j:
        history = json.loads(args.historical_j.read_bytes())
        assert history['value']['error']['code'] == 'NUMERICAL_DOMAIN'
        experiments = {}
        for rate in (0., .1):
            candidate = deepcopy(history['request'])
            candidate['profile'] = protocol['profile']
            candidate['ecology']['quantumDensity'] = protocol['quantumDensity']
            candidate['ecology']['recovery'] = dict(boatCount=1, netBoats=[0])
            for cell in candidate['ecology']['cells']:
                cell.update(growthPerDay=rate, capacityDensityKgKm2=100.)
            for days in (1, 7):
                candidate['endDay'] = days
                name = f'J-r{rate:g}-{days}j'
                result = assess(runner, candidate, args.output / name, {})
                write(args.output / name / 'result.json', result)
                experiments[name] = result
                print(name, result.get('error') or result['checks'], flush=True)
                if not result['ecological']:
                    break
        summary['diagnosticsJ'] = experiments
    write(args.output / 'qualification.json', summary)


if __name__ == '__main__':
    main()
