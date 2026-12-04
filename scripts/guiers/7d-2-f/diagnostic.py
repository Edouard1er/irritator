"""Reproduce the archived rejection and measure interface errors in the isolated bench."""

import argparse
import csv
from copy import deepcopy
import hashlib
import json
from pathlib import Path
import sys

import numpy as np
from numpy.polynomial.legendre import leggauss

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'scripts/guiers/7d-2'))
from lake import read
from qualify import assess, maximum, run_native, sha, write
from reference import Reference

ARCHIVE = ROOT / 'build-graphe-7d-2'
TIMING = {'buildMs', 'executionMs', 'nativeMs', 'collectionMs', 'serializationMs', 'peakWorkingSetBytes'}
LIMIT = 0.001


def scientific(value):
    result = {key: val for key, val in value.items() if key not in TIMING}
    result['coupled'] = {key: val for key, val in value['coupled'].items()
                         if key not in {'collectionMs', 'fluxTrace'}}
    return result


def frame(data, key, dates):
    return np.asarray(data[key]).reshape(len(dates), -1)


def errors(routed, q, x, ref, a, b, g, dq):
    gradient = lambda value: g * (value[:, a] - value[:, b])
    error = routed - gradient(ref)
    operators = routed - gradient(q)
    quantization = gradient(q - x)
    trajectory = gradient(x - ref)
    residual = error - (operators + quantization + trajectory)
    scale = np.abs(q) + np.abs(x) + np.abs(ref)
    margin = 32 * np.finfo(float).eps * (np.abs(routed) + g * (scale[:, a] + scale[:, b]))
    tolerance = 1e-9 * np.maximum(1., np.abs(q))
    bound = g * (2 * dq + tolerance[:, a] + tolerance[:, b])
    assert np.all(np.abs(residual) <= margin), 'Flux decomposition failed to close'
    assert np.all(np.abs(q-x) <= dq + tolerance), 'Band at a diagnostic date failed'
    assert np.all(np.abs(quantization) <= bound + margin), 'Direct quantization bound failed'
    return dict(error=error, operators=operators, quantification=quantization,
                trajectoire=trajectory, fermeture=residual, borne=bound, arrondi=margin)


def stats(values):
    values = np.abs(values)
    q50, q95, q99 = np.quantile(values, [.5, .95, .99])
    return dict(max=float(values.max()), rms=float(np.sqrt(np.mean(values**2))),
                median=float(q50), q95=float(q95), q99=float(q99))


def segment_values(rows, dates):
    index = np.searchsorted(rows[:, 0], dates, side='right') - 1
    h = dates - rows[index, 0]
    a, b, c = rows[index, 3:].T
    return a + h * (b + h * c)


def localized(data, trace, physics, dense, edge, g, index, dq, output):
    transitions = np.asarray(trace['transitions']).reshape(-1, 6)
    emissions = np.asarray(trace['emissions']).reshape(-1, 6)
    closed = np.asarray(trace['closed']).reshape(-1, 8)
    forward, reverse = (emissions[emissions[:, 2] == role] for role in (5, 6))
    # Zero-length segments may have several publications. Retain the right jet.
    forward = forward[np.r_[forward[:-1, 0] != forward[1:, 0], True]]
    reverse = reverse[np.r_[reverse[:-1, 0] != reverse[1:, 0], True]]
    date = closed[:, 0]
    adjacent = [edge['from'], edge['to']]
    area = physics.area[adjacent]
    oracle = lambda times: dense(times)[adjacent].T
    reference = oracle(date)
    routed = segment_values(forward, date)
    opposite = segment_values(reverse, date)
    terms = errors(routed[:, None], closed[:, 1:3]/area, closed[:, 3:5]/area, reference,
                   [0], [1], np.array([g]), dq)
    native_observation_error = maximum(routed - closed[:, 5])
    reverse_observation_error = maximum(opposite - closed[:, 6])
    antisymmetry = maximum(routed + opposite)
    # Compare all right-hand coefficients at the union of publication dates.
    dates_both = np.union1d(forward[:, 0], reverse[:, 0])
    def reanchored(jets):
        index = np.searchsorted(jets[:, 0], dates_both, side='right') - 1
        h = dates_both - jets[index, 0]
        a, b, c = jets[index, 3:].T
        return np.column_stack([a+h*(b+h*c), b+2*h*c, c])
    antisymmetry_coefficients = np.abs(reanchored(forward) + reanchored(reverse)).max(axis=0)
    observation_margin = float(np.max(terms['arrondi']))
    assert max(native_observation_error, reverse_observation_error, antisymmetry,
               maximum(antisymmetry_coefficients)) <= observation_margin
    np.savez_compressed(output/'jets-E0572.npz', transitions=transitions, emissions=emissions, closed=closed,
                        reference=reference, routed=routed, inverse=opposite, **terms)
    day = np.asarray(data['dates'])
    stop = day[-1]
    knots = np.unique(np.r_[0., stop, forward[:, 0], dense.ts, day])
    begins, widths = knots[:-1], np.diff(knots)
    jets = forward[np.searchsorted(forward[:, 0], begins, side='right') - 1]
    def integral(h):
        a, b, c = jets[:, 3:].T
        return h * (a + h * (b/2 + h*c/3))
    h = begins - jets[:, 0]
    cumulative = np.r_[0., np.cumsum(integral(h+widths)-integral(h))]
    reference_net = dense(knots)[2*len(physics.area) + len(physics.net) + index]
    def abs_integral(order):
        nodes, weights = leggauss(order)
        dates = begins[:, None] + widths[:, None] * (nodes+1)/2
        rho = oracle(dates.ravel())
        flux = g * (rho[:, 0] - rho[:, 1])
        diff = np.abs(segment_values(forward, dates.ravel()) - flux)
        return float(np.sum(widths * (diff.reshape(dates.shape) @ weights) / 2))
    abs_low, abs_high = abs_integral(8), abs_integral(16)
    signed = cumulative - reference_net
    native_grid = frame(data, 'edgeIntegralsKg', day)[:, index]
    analytic_error = maximum(cumulative[np.searchsorted(knots, day)] - native_grid)
    assert analytic_error <= 1e-12
    np.savez_compressed(output/'integrales-E0572.npz', days=knots, native=cumulative,
                        reference=reference_net, error=signed)
    maximum_row = int(np.abs(terms['error'][:, 0]).argmax())
    return dict(transitions=len(transitions), emissions=len(emissions), closedDates=len(date),
                sameDateEmissions=int(len(emissions) - len(np.unique(emissions[:, [0, 2]], axis=0))),
                nativeModelIds=trace['modelIds'], observationMaxKgDay=native_observation_error,
                reverseObservationMaxKgDay=reverse_observation_error, antisymmetryMaxKgDay=antisymmetry,
                antisymmetryMaxJetCoefficients=antisymmetry_coefficients.tolist(),
                operatorsMaxKgDay=maximum(terms['operators']),
                maxFluxAtClosedNativeDate=dict(day=float(date[maximum_row]),
                    **{key: float(value[maximum_row, 0]) for key, value in terms.items()}),
                finalNativeKg=float(cumulative[-1]), finalReferenceKg=float(reference_net[-1]),
                finalSignedErrorKg=float(signed[-1]), maxAbsNetErrorAtKnotsKg=maximum(signed),
                integratedAbsoluteErrorKg=abs_high, gauss8Vs16Kg=abs(abs_low-abs_high),
                positiveErrorIntegralKg=float((abs_high+signed[-1])/2),
                negativeErrorIntegralMagnitudeKg=float((abs_high-signed[-1])/2),
                reconstructedNativeIntegralMaxDiffKg=analytic_error)


def diagnose(request, native, output):
    data = native['coupled']
    trace = data['fluxTrace']
    trace_index = trace['edgeIndex']
    ecology = request['ecology']
    physics = Reference(ecology)
    area = physics.area
    edges = ecology['edges']
    a, b = physics.a, physics.b
    g = np.array([edge['conductance'] for edge in edges])
    dq = ecology['quantumDensity']
    days = np.asarray(data['dates'])
    dense = []
    assert not request['trips']
    fine = physics.run(days, [], 0, 1e-11, 1e-13, dense_segments=dense)
    coarse = physics.run(days, [], 0, 1e-9, 1e-11)
    assert len(dense) == 1
    cells = np.asarray(data['cells']).reshape(len(days), len(area), 6)
    routed = frame(trace, 'routedFluxKgPerDay', days)
    observed = frame(data, 'flux', days)
    quantized = frame(trace, 'quantizedBiomassKg', days)/area
    exact = cells[:, :, 0]/area
    reference = fine['density']
    terms = errors(routed, quantized, exact, reference, a, b, g, dq)
    formula = g*(reference[:, a]-reference[:, b])
    assert maximum(formula-fine['flux']) <= float(terms['arrondi'].max())
    assert np.all(np.abs(routed-observed) <= terms['arrondi'])
    error = terms['error']
    transfers = frame(data, 'edgeIntegralsKg', days)
    net_error = transfers-fine['edge_integrals']
    peak = np.abs(error).max(axis=0)
    rows, indices = np.where(np.abs(error) > LIMIT)
    i, j = np.unravel_index(np.abs(error).argmax(), error.shape)
    adjacent = [a[trace_index], b[trace_index]]
    prod_error = frame(data, 'productionKg', days)-fine['production']
    ref_diffusion = np.zeros_like(prod_error)
    for k, (left, right) in enumerate(zip(a, b, strict=True)):
        ref_diffusion[:, left] -= fine['edge_integrals'][:, k]
        ref_diffusion[:, right] += fine['edge_integrals'][:, k]
    stock_error = cells[:, :, 0] - fine['stock']
    diffusion_error = cells[:, :, 4] - ref_diffusion
    assert maximum(stock_error - prod_error - diffusion_error) < 1e-9
    np.savez_compressed(output/'graphe.npz', days=days, flux=routed, observed=observed, ref=fine['flux'],
                        stock_error=stock_error, production_error=prod_error, diffusion_error=diffusion_error,
                        q=quantized, X=exact, ref_density=reference, cumul=transfers, ref_cumul=fine['edge_integrals'],
                        **terms)
    with (output/'interfaces.csv').open('w', newline='', encoding='utf-8') as file:
        columns = ('jour', 'interface', 'source', 'cible', 'natif', 'reference', *terms,
                   'abs_erreur', 'abs_operateurs', 'abs_quantification', 'abs_trajectoire',
                   'cumul_natif', 'cumul_reference', 'ecart_cumul')
        writer = csv.writer(file)
        writer.writerow(columns)
        for row, date in enumerate(days):
            for k, edge in enumerate(edges):
                writer.writerow((date, edge['id'], ecology['cells'][a[k]]['id'], ecology['cells'][b[k]]['id'],
                                 routed[row, k], fine['flux'][row, k], *(values[row,k] for values in terms.values()),
                                 *(abs(terms[key][row,k]) for key in ('error', 'operators', 'quantification', 'trajectoire')),
                                 transfers[row,k], fine['edge_integrals'][row,k], net_error[row,k]))
    peaks_at = np.abs(error).argmax(axis=0)
    cols = np.arange(len(edges))
    variables = [g, np.minimum(area[a], area[b]),
                 np.abs(reference[peaks_at,a]-reference[peaks_at,b]),
                 np.abs(terms['trajectoire'][peaks_at,cols]), peak]
    radau = physics.run(days, [], 0, 1e-11, 1e-13, method='Radau')
    return dict(
        profile=request['profile'], quantumDensity=dq,
        grid=dict(**stats(error), pairs=len(days)*len(edges), exceedingInterfaces=int(len(set(indices))),
                  exceedingPairs=len(indices), byDate=[dict(day=day, **stats(values),
                  exceeding=int(np.sum(np.abs(values)>LIMIT))) for day, values in zip(days, error, strict=True)]),
        exceeds=[dict(day=days[row], edge=edges[k]['id'],
                      error=error[row,k]) for row,k in zip(rows, indices, strict=True)],
        atGlobalMaximum=dict(day=days[i], edge=edges[j]['id'], native=routed[i,j], reference=fine['flux'][i,j],
                             **{key: values[i,j] for key,values in terms.items()}),
        atE0572Day6={key: values[int(np.flatnonzero(days == 6)[0]),trace_index] for key,values in terms.items()},
        maxAbsClosure=maximum(terms['fermeture']), observedVsRoutedMax=maximum(observed-routed),
        maxAbsDensityGainVsIntegratorQ=maximum(cells[:, :, 1]-quantized),
        correlations=dict(order=['conductance', 'minArea', 'absReferenceGradientAtPeak',
                                 'absTrajectoryAtPeak', 'peakAbsFluxError'],
                          pearson=np.corrcoef(variables).tolist()),
        cumulative=dict(allInterfaceDate=stats(net_error), finalAcrossInterfaces=stats(net_error[-1]),
                        maximumFinalEdge=edges[int(np.abs(net_error[-1]).argmax())]['id']),
        convergence=dict(BDF_density_E0572=maximum((fine['density']-coarse['density'])[:,adjacent]),
                         BDF_flux_E0572=maximum((fine['flux']-coarse['flux'])[:,trace_index]),
                         Radau_density_E0572=maximum((fine['density']-radau['density'])[:,adjacent]),
                         Radau_flux_E0572=maximum((fine['flux']-radau['flux'])[:,trace_index])),
        adjacentBalance=dict(finalStockErrorKg=stock_error[-1,adjacent].tolist(),
                             finalProductionErrorKg=prod_error[-1,adjacent].tolist(),
                             finalDiffusionErrorKg=diffusion_error[-1,adjacent].tolist()),
        trace=localized(data, trace, physics, dense[0], edges[trace_index], g[trace_index], trace_index, dq, output))


def replay(output):
    old = ARCHIVE / 'lac-final/H-rd-7'
    known = read(ARCHIVE / 'revue-mainteneurs/E0572.json')
    trial = read(ARCHIVE / 'lac-entrees/H-rd-7.json')
    request = read(old/'native-request.json')
    original = ARCHIVE / 'native/guiers-rdh.exe'
    assert known['fullRequestSha256'] == sha(old/'native-request.json') and request == trial['request']
    result = assess(original, request, output, trial | trial['options'])
    write(output/'result.json', result)
    historical = read(old/'result.json')
    assert {k:v for k,v in result.items() if k not in {'performance','bytes'}} == {
        k:v for k,v in historical.items() if k not in {'performance','bytes'}}
    previous, current = (read(path/'native.json') for path in (old, output))
    stable = scientific(current)
    assert scientific(previous) == stable
    write(output/'trajectoire.json', stable)
    with np.load(old/'reference.npz') as a, np.load(output/'reference.npz') as b:
        ref_diff = {key: maximum(a[key]-b[key]) for key in a.files}
    assert not any(ref_diff.values())
    assert sha(old/'native-request.json') == sha(output/'native-request.json')
    write(output/'empreintes.json', dict(
        runner=sha(original), archive=current['engineArchiveSha256'], core=stable['coupled']['coreSha256'],
        request=sha(output/'native-request.json'), trajectory=sha(output/'trajectoire.json'),
        historicalWitness=sha(ARCHIVE/'revue-mainteneurs/E0572.json'), historicalResponse=sha(old/'native.json'),
        newResponse=sha(output/'native.json'), referenceMaxDifferences=ref_diff))
    return trial, stable


def campaign(executable, root, candidate):
    trial, archived = replay(root/'rejeu')
    request = deepcopy(trial['request'])
    index = next(i for i,e in enumerate(request['ecology']['edges']) if e['id'] == 'E0572')
    if candidate:
        prior = read(root/'P1/diagnostic.json')
        result = read(root/'P1/result.json')
        assert not result['ecological'] and prior['atE0572Day6']['borne'] < LIMIT
        request['profile'] = 'P1-7D.2-F'
        request['ecology']['quantumDensity'] = 0.00025
    folder = root/('P1-7D.2-F' if candidate else 'P1')
    result = assess(executable, request, folder, trial | trial['options'])
    write(folder/'result.json', result)
    if 'error' in result:
        print(result['error'])
        return
    request['traceFluxEdge'] = index
    measured, _ = run_native(executable, request, folder, 'instrumented')
    stable = scientific(read(folder/'native.json'))
    assert stable == scientific(measured), 'Trace changed native trajectories or counters'
    if not candidate:
        assert stable == archived, 'Isolated bench changed the reference profile'
    diagnostic = diagnose(request, measured, folder)
    write(folder/'diagnostic.json', diagnostic)
    fingerprint = hashlib.sha256(json.dumps(stable, sort_keys=True, separators=(',', ':')).encode('utf-8'))
    write(folder/'empreintes.json', dict(runner=sha(executable), engine=measured['engineArchiveSha256'],
          request=sha(folder/'native-request.json'), instrumentedRequest=sha(folder/'instrumented-request.json'),
          trace=sha(folder/'jets-E0572.npz'), nativeResponse=sha(folder/'native.json'),
          scientificTrajectory=fingerprint.hexdigest(),
          instrumentedResponse=sha(folder/'instrumented.json'), neutral=True,
          traceCollectionMs=measured['coupled']['fluxTrace']['collectionMs']))
    print(request['profile'], result['strict'], result['ecological'], diagnostic['atGlobalMaximum'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('runner', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--candidate', action='store_true')
    args = parser.parse_args()
    campaign(args.runner.resolve(), args.output, args.candidate)
