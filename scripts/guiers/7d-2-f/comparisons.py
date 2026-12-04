"""Compare the archived H programs and export the verified geography."""

import argparse
from collections import Counter
from pathlib import Path
from statistics import median

import numpy as np

from diagnostic import ARCHIVE, ROOT, scientific
from qualify import maximum, run_native, sha, write
from lake import read


SOURCES = ROOT/'web/apps/frontend/public/geography'


def geography(output, request):
    edges = request['ecology']['edges']
    cells = request['ecology']['cells']
    links_path = SOURCES/'guiers-native-links.geojson'
    parts_path = SOURCES/'guiers-native-parts.geojson'
    links = {row['properties']['edge_id']: row for row in read(links_path)['features']}
    parts = {row['properties']['node_id']: row for row in read(parts_path)['features']}
    assert len(links) == len(edges) == 679 and len(parts) == len(cells) == 449
    verified = []
    for edge in edges:
        row = links[edge['id']]
        source, target = (cells[edge[key]]['id'] for key in ('from', 'to'))
        props = row['properties']
        assert (source, target) == (props['source'], props['target']) and source < target
        ends = [[parts[key]['properties'][c] for c in ('lon','lat')] for key in (source,target)]
        assert row['geometry']['coordinates'] == ends
        verified.append(dict(edge=edge['id'], source=source, target=target, conductanceKm2Day=edge['conductance'],
                             interfaceLengthM=props['interface_m'], centroidLink=row['geometry']))
    central = next(e for e in verified if e['edge'] == 'E0572')
    adjacent = {central['source'], central['target']}
    incident = [e for e in verified if {e['source'],e['target']} & adjacent]
    neighborhood = {p for e in incident for p in (e['source'],e['target'])}
    populations = []
    for row in cells:
        if row['id'] in neighborhood:
            features = parts[row['id']]['properties']
            assert abs(features['area_km2'] - row['areaKm2']) < 1e-12
            populations.append(row | dict(initialDensityKgKm2=row['initialBiomassKg']/row['areaKm2'],
                               capacityKg=row['areaKm2']*row['capacityDensityKgKm2'], geographic=features))
    write(output/'E0572-geographie.json', dict(interface=central, incidentEdges=incident, populations=populations,
          layers={file.name:sha(file) for file in (links_path, parts_path)}))
    write(output/'interfaces-geographie.json', verified)


def compare_programs(output):
    results = {}
    for path in sorted((ARCHIVE/'lac-final').glob('H-*')):
        request = read(path/'native-request.json')
        if request['endDay'] not in (1,7):
            continue
        native = read(path/'native.json')
        result = read(path/'result.json')
        program = read(ARCHIVE/'lac-entrees'/f'{path.name}.json')['program']
        row = dict(strict=result['strict'], ecological=result['ecological'], horizon=request['endDay'],
                   boatsInProgram=len(program['boats']), configuredBoats=request['ecology']['recovery']['boatCount'],
                   netCount=request['netCount'], program=dict(source='7D.2/lac-entrees', name=path.name))
        if 'error' in native:
            results[path.name] = row | dict(error=native['error'])
            continue
        ecology = request['ecology']
        data = native['coupled']
        edge = next((i for i,e in enumerate(ecology['edges']) if e['id'] == 'E0572'), None)
        boats = ecology['recovery']['netBoats']
        events = native['netEmissions']
        counts = Counter(port for _,_,port,_ in events)
        catch_active_nets = {share['net'] for share in ecology['shares']}
        active = {boats[net] for _,net,port,_ in events if port == 0 and net in catch_active_nets}
        row.update(activeBoats=len(active), deploy=counts[0], haul=counts[1], remove=counts[2],
                   finalCatchKg=result['metrics']['finalCatchesKg'],
                   finalRecoveredKg=result['metrics']['finalRecoveredKg'], fluxMax=result['errors']['flux'],
                   fluxLocation=result['errors'].get('fluxLocation'), requestSha256=sha(path/'native-request.json'))
        if edge is None:
            results[path.name] = row | dict(E0572=None)
            continue
        days = np.array(data['dates'])
        flux = np.asarray(data['flux']).reshape(len(days), -1)[:,edge]
        cumul = np.asarray(data['edgeIntegralsKg']).reshape(len(days), -1)[:,edge]
        with np.load(path/'reference.npz') as oracle:
            error = flux-oracle['flux'][:,edge]
            cumulative_error = cumul-oracle['edge_integrals'][:,edge]
        day = int(np.abs(error).argmax())
        index = {date:i for i,date in enumerate(days)}
        e_events = [dict(day=date, net=net, port=port, fluxError=float(error[index[date]]))
                    for date,net,port,_ in events]
        results[path.name] = row | dict(E0572=dict(maxErrorKgDay=float(error[day]), peakDay=float(days[day]),
                      finalNetErrorKg=float(cumulative_error[-1]), maxNetErrorKg=maximum(cumulative_error),
                      operationDates=e_events))
    write(output/'programmes.json', results)


def benchmarks(executable, output):
    results = {}
    for name in ('P1','P1-7D.2-F'):
        folder = output/name
        if not (folder/'instrumented-request.json').exists():
            continue
        paired = {'plain': [], 'traced': []}
        requests = {'plain':read(folder/'native-request.json'), 'traced':read(folder/'instrumented-request.json')}
        precedent = scientific(read(folder/'native.json'))
        for test in range(6):
            modes = list(paired) if test % 2 == 0 else list(reversed(paired))
            for mode in modes:
                response, size = run_native(executable, requests[mode], folder/'benchmark', f'{test}-{mode}')
                assert scientific(response) == precedent
                trace = response['coupled'].get('fluxTrace', {}).get('collectionMs', 0.)
                row = {key:response[key] for key in ('buildMs','executionMs','serializationMs','peakWorkingSetBytes')}
                row.update(traceMs=trace, executionExcludingTraceMs=row['executionMs']-trace, bytes=size)
                if test:
                    paired[mode].append(row)
        results[name] = {mode:dict(repetitions=rows, summary={key:dict(median=median(r[key] for r in rows),
                min=min(r[key] for r in rows), max=max(r[key] for r in rows)) for key in rows[0]})
                for mode,rows in paired.items()}
    write(output/'performances.json', results)


def replay_fixtures(executable, output):
    """Use the historical cases, including the original confluence and diagnostic J."""
    trials = ARCHIVE/'fixtures-final'
    results = {}
    for path in sorted(trials.glob('*/native-request.json')):
        name = path.parent.name
        response, _ = run_native(executable, read(path), output/'fixtures-7d-2'/name)
        archived = read(path.parent/'native.json')
        if 'error' in response:
            assert response == archived
        else:
            assert scientific(response) == scientific(archived)
        original = read(path.parent/'result.json')
        results[name] = {key:original.get(key) for key in ('strict','ecological','error','firstCrossing')}
        results[name].update(equal=True, requestSha256=sha(path), nativeAnswerSha256=sha(path.parent/'native.json'))
    write(output/'fixtures-7d-2'/'rejeu.json', results)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    parser.add_argument('--runner', type=Path)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    geography(args.output, read(ARCHIVE/'lac-final/H-rd-7/native-request.json'))
    compare_programs(args.output)
    if args.runner:
        replay_fixtures(args.runner.resolve(), args.output)
        benchmarks(args.runner.resolve(), args.output)
