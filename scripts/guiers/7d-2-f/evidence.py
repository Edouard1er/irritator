"""Package the compact operator witness, fixed-zone evidence and H program ledger."""

import argparse
from pathlib import Path
import shutil

import numpy as np

from diagnostic import ARCHIVE, scientific
from lake import read
from qualify import maximum, run_native, sha, write


ROLES = ('biomasse_i', 'biomasse_j', 'densité_i', 'densité_j', 'différence', 'flux_vers_j', 'flux_vers_i')


def witness(root):
    out = root/'revue-mainteneurs'
    out.mkdir(exist_ok=True)
    shutil.copyfile(root/'E0572-geographie.json', out/'E0572-geographie.json')
    coordinates = read(root/'E0572-geographie.json')
    rows = {row['id']:row for row in coordinates['populations']}
    focus = [rows[key] for key in (coordinates['interface']['source'],coordinates['interface']['target'])]
    full = {}
    edge_indices = {row['edge']:i for i,row in enumerate(read(root/'interfaces-geographie.json'))}
    edge = edge_indices['E0572']
    for name in ('P1','P1-7D.2-F'):
        folder = root/name
        if not (folder/'diagnostic.json').exists():
            continue
        data = read(folder/'diagnostic.json')
        native = read(folder/'instrumented.json')
        with np.load(folder/'jets-E0572.npz') as jets, np.load(folder/'graphe.npz') as graph:
            closed = jets['closed']
            history = jets['emissions']
            nearest = np.searchsorted(closed[:,0],6)
            nearby = slice(max(0,nearest-3),min(len(closed),nearest+3))
            begin, end = closed[nearby,0][[0,-1]]
            select = lambda table: table[(table[:,0] >= begin) & (table[:,0] <= end)].tolist()
            previous = {role:history[(history[:,2]==i) & (history[:,0]<=6)][-1].tolist()
                        for i,role in enumerate(ROLES) if np.any((history[:,2]==i) & (history[:,0]<=6))}
            oracle = graph['ref_density'][6]
            request = read(folder/'native-request.json')
            idx = request['ecology']['edges'][edge]
            members = [idx['from'],idx['to']]
            full[name] = dict(sha256=read(folder/'empreintes.json'), gridDay6=data['atE0572Day6'],
                gridDay6Routed=float(graph['flux'][6,edge]), gridDay6Oracle=float(graph['ref'][6,edge]),
                gridDay6Density=dict(quantized=graph['q'][6,members].tolist(), continuous=graph['X'][6,members].tolist(),
                                     reference=oracle[members].tolist()),
                modelIdsByRole=dict(zip(ROLES,data['trace']['nativeModelIds'],strict=True)),
                lastEmissionsAtOrBeforeDay6=previous, emissionsNearDay6=select(history),
                transitionsNearDay6=select(jets['transitions']),
                closedNearDay6=closed[nearby].tolist(),
                closureTermsNearDay6={k:jets[k][nearby,0].tolist() for k in
                     ('error','operators','quantification','trajectoire','fermeture','arrondi','borne')},
                peakAtObservedNativeDates=data['trace']['maxFluxAtClosedNativeDate'],
                responseBytes=(folder/'instrumented.json').stat().st_size,
                numericValues=int(sum(len(native['coupled']['fluxTrace'][k]) for k in
                    ('emissions','transitions','closed','quantizedBiomassKg','routedFluxKgPerDay'))))
    write(out/'E0572.json', dict(populations=focus, edge=coordinates['interface'], roles=ROLES,
          emissionsColumns=['day','microstep','role','a','b','c'],
          transitionsColumns=['day','microstep','role','origin','deadline','sigma'],
          closedColumns=['day','q_i','q_j','X_i','X_j','gain_forward','gain_reverse','native_integral'],
          profiles=full))
    for name in ('J-r0-7j','J-r0.1-7j','RDH13-publication'):
        folder = root/'validation-7d-2'/name
        if folder.exists():
            for file in ('native-request.json','result.json'):
                shutil.copyfile(folder/file, out/f'{name}-{file}')
    write(out/'empreintes.json', {path.name:sha(path) for path in sorted(out.glob('*.json'))
                                  if path.name!='empreintes.json'})


def geography(root):
    trial = read(ARCHIVE/'lac-entrees/H-rd-7.json')
    edges = trial['request']['ecology']['edges']
    a, b = (np.array([e[key] for e in edges]) for key in ('from','to'))
    results = {}
    for name in ('P1','P1-7D.2-F'):
        folder = root/name
        if not (folder/'graphe.npz').exists():
            continue
        rows = {}
        with np.load(folder/'graphe.npz') as graph:
            for zone,members in trial['zones'].items():
                outward = np.isin(a,members).astype(int)-np.isin(b,members)
                flux = graph['cumul'] @ outward
                ref = graph['ref_cumul'] @ outward
                rows[zone] = dict(finalDiffusionKg=float(flux[-1]), referenceDiffusionKg=float(ref[-1]),
                                  maxAbsDiffusionErrorKg=maximum(flux-ref),
                                  finalStockErrorKg=float(graph['stock_error'][-1,members].sum()))
        results[name] = rows
    write(root/'bilans-zones-reference.json',results)


def fishing(root, runner):
    outputs = {}
    names = ('H-reference-courte','H-reference','H-S0','H-S1','H-S2','H-trois-cycles','H-reouverture')
    for name in names:
        source = ARCHIVE/'lac-final'/name
        request = read(source/'native-request.json')
        edges = request['ecology']['edges']
        index = next(i for i,e in enumerate(edges) if e['id']=='E0572')
        native = read(source/'native.json')
        response, _ = run_native(runner, request | dict(traceFluxEdge=index), root/'peche-historique'/name)
        assert scientific(native) == scientific(response)
        data = response['coupled']
        events = np.array(data['fluxTrace']['emissions']).reshape(-1,6)
        days = np.asarray(data['dates'])
        rows = []
        for day, net, operation, *_ in response['netEmissions']:
            row = int(np.searchsorted(days,day))
            assert days[row]==day
            rows.append(dict(day=day,net=net,operation=operation,
                 e0572Publications=events[events[:,0]==day].tolist(),
                 e0572Flux=data['flux'][row*len(edges)+index]))
        outputs[name] = dict(netOperations=rows, sameDatePublications=sum(bool(row['e0572Publications']) for row in rows))
    write(root/'peche-historique'/'confluence-E0572.json',outputs)


def progression(root):
    target = root/'lac-raffine'
    if not (target/'qualification.json').exists():
        return
    history = read(root/'programmes.json')
    results = read(target/'qualification.json')
    phase = {}
    for name,result in results['results'].items():
        before = ARCHIVE/'lac-entrees'/f'{name}.json'
        after = root/'lac-entrees-raffinees'/f'{name}.json'
        original, now = read(before), read(after)
        now['request']['profile'] = original['request']['profile']
        now['request']['ecology']['quantumDensity'] = original['request']['ecology']['quantumDensity']
        assert now == original
        native = read(target/name/'native.json')
        req = now['request']
        recovery = req['ecology']['recovery']
        row = dict(configuredBoats=recovery['boatCount'], programBoats=len(now['program']['boats']),
            strict=result['strict'], ecological=result['ecological'], error=result.get('error'),
            horizon=req['endDay'], historicalRequestSha256=sha(before))
        if 'coupled' in native:
            wetted = {share['net'] for share in req['ecology']['shares']}
            nets = {net for _,net,port,_ in native['netEmissions'] if port==0 and net in wetted}
            row.update(activeBoats=len({recovery['netBoats'][net] for net in nets}),
                       capturesKg=result['metrics']['finalCatchesKg'], fluxMax=result['errors']['flux'],
                       stockErrorMax=result['errors']['biomass'], densityErrorMax=result['errors']['density'],
                       captureErrorMax=result['errors']['catches'], captureRateErrorMax=result['errors']['captureRate'],
                       finalRecoveredKg=result['metrics']['finalRecoveredKg'], performance=result['performance'])
            if name in history and 'finalCatchKg' in history[name]:
                row['captureDeltaVsP1Kg'] = row['capturesKg']-history[name]['finalCatchKg']
                row['recoveredDeltaVsP1Kg'] = row['finalRecoveredKg']-history[name]['finalRecoveredKg']
        phase[name] = row
    write(root/'programmes-raffines.json',dict(stopped=results['stopped'], programs=phase))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('runner', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    witness(args.output)
    geography(args.output)
    fishing(args.output, args.runner.resolve())
    progression(args.output)
