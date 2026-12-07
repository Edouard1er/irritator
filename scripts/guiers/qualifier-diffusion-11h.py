"""Compare native QSS to exact discrete and continuous closed-domain modes."""

import argparse
from itertools import product
import json
import math
from pathlib import Path
from time import perf_counter

from native_benchmark import run_native


def cosine_mean(i, n):
    return n / math.pi * (math.sin(math.pi * (i+1)/n) - math.sin(math.pi * i/n))


def rectangle(n, dimensions, quantum):
    h, diffusivity, end = 2/n, .05, 1.
    nrows = n if dimensions == 2 else 1
    area = h*h if dimensions == 2 else h
    conductance = diffusivity if dimensions == 2 else diffusivity/h
    modes = [cosine_mean(x, n) * (cosine_mean(y, n) if dimensions == 2 else 1)
             for y, x in product(range(nrows), range(n))]
    cells = [dict(areaKm2=area, initialBiomassKg=area*(10+3*mode), growthPerDay=0,
                  capacityDensityKgKm2=100) for mode in modes]
    edges = []
    for y, x in product(range(nrows), range(n)):
        a = y*n+x
        if x+1 < n:
            edges.append({"from": a, "to": a+1, "conductance": conductance})
        if y+1 < nrows:
            edges.append({"from": a, "to": a+n, "conductance": conductance})
    continuum = dimensions * diffusivity * (math.pi/2)**2
    discrete = dimensions * diffusivity * 4 * math.sin(math.pi/(2*n))**2 / h**2
    return cells, edges, end, quantum, [10+3*m*math.exp(-discrete*end) for m in modes], [
        10+3*m*math.exp(-continuum*end) for m in modes]


def connected_pair(quantum, area, conductance):
    areas, start, end = [area, .25], [0., 40.], 1.
    total = math.fsum(a*rho for a, rho in zip(areas, start))
    decay = (start[0]-start[1]) * math.exp(-conductance*(1/areas[0]+1/areas[1])*end)
    result = [(total + areas[1]*decay)/sum(areas), (total - areas[0]*decay)/sum(areas)]
    return [dict(areaKm2=a, initialBiomassKg=a*rho, growthPerDay=0, capacityDensityKgKm2=100)
            for a, rho in zip(areas, start)], [{"from": 0, "to": 1, "conductance": conductance}], end, quantum, result, result


def measure(runner, path, case):
    cells, edges, end, quantum, exact, continuum = case
    payload = dict(schemaVersion=1, endDay=end, netCount=0, trips=[],
                   ecology=dict(cells=cells, edges=edges, shares=[], bandDiagnostics=True, reactionVersion=1,
                                quantumDensity=quantum, sampleStepDay=1))
    encoded = json.dumps(payload, separators=(',', ':')).encode()
    path.with_suffix('.input.json').write_bytes(encoded)
    began = perf_counter()
    status, stdout, stderr, peak = run_native(str(runner), encoded)
    row = dict(case=path.name, status=status, cells=len(cells), interfaces=len(edges), quantum=quantum, days=end,
               peakWorkingSetBytes=peak, elapsedMs=1000*(perf_counter()-began), outputBytes=len(stdout))
    if status != 0:
        row['diagnostic'] = stderr.decode(errors='replace').strip() or stdout.decode(errors='replace')[:1000]
        return row
    result = json.loads(stdout)
    path.with_suffix('.output.json').write_bytes(stdout)
    native = result['coupled']
    stocks = native['cells']
    frame = stocks[-6*len(cells):]
    expected_flux = [edge['conductance'] * (exact[edge['from']] - exact[edge['to']]) for edge in edges]
    flux = native['flux'][-len(edges):]
    differences = [frame[6*i+1] - expected for i, expected in enumerate(exact)]
    row.update(maxDensityError=max(map(abs, differences)),
               rmsDensityError=math.sqrt(math.fsum(e*e for e in differences)/len(differences)),
               maxSpatialError=max(abs(a-b) for a,b in zip(exact, continuum)),
               maxStockError=max(abs(frame[6*i]-rho*cells[i]['areaKm2']) for i, rho in enumerate(exact)),
               maxFluxError=max(abs(a-b) for a,b in zip(flux, expected_flux)),
               massResidual=math.fsum(frame[::6])-math.fsum(c['initialBiomassKg'] for c in cells),
               minimumBiomass=native['minimumBiomassKg'], models=native['models'], connections=native['connections'],
               maximumQuantumRatio=native['stockBands']['maximumQuantumRatio'],
               physicalSteps=native['physicalSteps'], nativeMs=result.get('nativeMs'))
    row['qualified'] = (row['maxDensityError'] <= .01 and row['rmsDensityError'] <= .003 and
                        row['maxStockError'] <= .01 and row['maxFluxError'] <= .001 and
                        row['minimumBiomass'] >= 0 and abs(row['massResidual']) <= 1e-9 and
                        row['maximumQuantumRatio'] <= 1 + 1e-6)
    return row


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('runner', type=Path)
    parser.add_argument('out', type=Path)
    parser.add_argument('references', type=Path)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    for quantum in (.00025, .0000625):
        for dimensions, n in product((1, 2), (4, 8, 16)):
            case = rectangle(n, dimensions, quantum)
            print(json.dumps(measure(args.runner, args.out / f'D{dimensions}-N{n}-q{quantum}', case)), flush=True)
        for resolution in (500, 250, 100, 50):
            graph = json.loads((args.references / f'H-{resolution}' / 'graph.json').read_bytes())
            edge = min(graph['edges'], key=lambda edge: min(graph['cells'][edge[k]]['areaKm2'] for k in ('from', 'to')))
            area = min(graph['cells'][edge[k]]['areaKm2'] for k in ('from', 'to'))
            case = connected_pair(quantum, area, .05*edge['conductancePerDiffusivity'])
            print(json.dumps(measure(args.runner, args.out / f'pair-{resolution}-q{quantum}', case)), flush=True)


if __name__ == '__main__':
    main()
