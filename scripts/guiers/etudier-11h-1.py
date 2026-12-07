"""Measure small wet parts and explore linear and finite-width fishing pressure."""

import argparse
from collections import Counter, defaultdict
import json
from math import exp, fsum
from pathlib import Path
from time import perf_counter

import numpy as np
from shapely.geometry import LineString, box

from build_multiresolution import ACTUAL, EXPECTED, FISHING, ROOT
from native_benchmark import run_native


def distribution(values):
    values = np.asarray(values)
    return dict(zip(('min', 'p01', 'p05', 'p50', 'p95', 'p99', 'p999', 'max'),
                    np.quantile(values, (0, .01, .05, .5, .95, .99, .999, 1), method='nearest').tolist()))


def load_graph(folder, name):
    if name != 'H-1000':
        bundle = folder / name
        return json.loads((bundle / 'graph.json').read_bytes())
    public = ROOT / 'web/apps/frontend/public/geography'
    raw = json.loads((public / 'guiers-native-pure.json').read_bytes())
    cells = raw['populations']
    indices = {cell['id']: i for i, cell in enumerate(cells)}
    return dict(cells=cells, nets=FISHING['geometries'], edges=[{
        'from': indices[edge['sourceId']], 'to': indices[edge['targetId']],
        'conductancePerDiffusivity': edge['conductanceKm2PerDay'] / .05,
        # The historical calibration uses G = 0.05 km/day × wet length in km.
        'lengthM': edge['conductanceKm2PerDay'] / .05 * 1000,
    } for edge in raw['edges']])


def incident(graph):
    area = np.asarray([cell['areaKm2'] for cell in graph['cells']])
    count = len(area)
    source, target, conductance, length = (np.asarray([edge[key] for edge in graph['edges']])
                                           for key in ('from', 'to', 'conductancePerDiffusivity', 'lengthM'))

    def total(values):
        return np.bincount(source, weights=values, minlength=count) + np.bincount(target, weights=values, minlength=count)

    length_rate = total(length) / (area * 1e6)
    diffusion = .05 * total(conductance) / area
    indices = {cell['id']: i for i, cell in enumerate(graph['cells'])}
    fishing = np.zeros(count)
    for net in graph['nets']:
        for piece in net['portions']:
            if piece['cellId'] is not None:
                i = indices[piece['cellId']]
                fishing[i] += .05 * piece['lengthKm'] / area[i]
    return area, length_rate, diffusion, fishing


def small_populations(graph, resolution):
    area, length_rate, diffusion, fishing = incident(graph)
    wet = area * 1e6 / resolution**2
    identifiers = [cell['id'] for cell in graph['cells']]

    def strongest(values):
        return [{"population": identifiers[i], "value": float(values[i]), "areaM2": float(area[i] * 1e6)}
                for i in np.argsort(-values, stable=True)[:10]]

    return dict(areaM2=distribution(area * 1e6), wetFraction=distribution(wet),
                interfaceMPerM2=distribution(length_rate), lambdaPerDay=distribution(diffusion),
                tauDay=distribution(1 / diffusion[diffusion > 0]), isolated=int(np.count_nonzero(diffusion == 0)),
                fishingPerDay=distribution(fishing), strongestDiffusion=strongest(diffusion),
                strongestFishing=strongest(fishing))


def aggregate(graph, threshold):
    """Join only smaller, same-sector neighbors with an existing wet interface."""
    cells, edges = graph['cells'], graph['edges']
    area = np.asarray([cell['areaKm2'] for cell in cells])
    candidates = defaultdict(list)
    for edge in edges:
        i, j = edge['from'], edge['to']
        if area[i] > area[j]:
            i, j = j, i
        if area[i] * 1e6 < threshold and area[j] > area[i] and cells[i]['sector'] == cells[j]['sector']:
            candidates[i].append((-edge['lengthM'], cells[j]['id'], j))
    parent = {i: min(rows)[2] for i, rows in candidates.items()}
    owners = list(range(len(cells)))
    for i in np.argsort(-area, stable=True):
        if i in parent:
            owners[i] = owners[parent[i]]
    groups = defaultdict(list)
    for i, owner in enumerate(owners):
        groups[owner].append(i)
    interfaces = defaultdict(list)
    removed = []
    for edge in edges:
        a, b = sorted((owners[edge['from']], owners[edge['to']]))
        if a == b:
            removed.append(edge)
        else:
            interfaces[a, b].append(edge)
    group_area = {owner: fsum(area[i] for i in group) for owner, group in groups.items()}
    group_mass = {owner: fsum(cells[i]['initialBiomassKg'] for i in group) for owner, group in groups.items()}
    exchange = Counter()
    for (i, j), rows in interfaces.items():
        g = .05 * fsum(edge['conductancePerDiffusivity'] for edge in rows)
        exchange[i] += g / group_area[i]
        exchange[j] += g / group_area[j]
    index = {cell['id']: i for i, cell in enumerate(cells)}
    lengths = defaultdict(list)
    for net in graph['nets']:
        for piece in net['portions']:
            if piece['cellId'] is not None:
                lengths[net['id'], owners[index[piece['cellId']]]].append(piece['lengthKm'])
    return dict(thresholdM2=threshold, merged=len(parent), groupCount=len(groups), interfaceCount=len(interfaces),
                absorbedAreaM2=fsum(area[i] * 1e6 for i in parent),
                affectedAreaM2=fsum(group_area[owner] * 1e6 for owner, group in groups.items() if len(group) > 1),
                areaResidualM2=(fsum(group_area.values()) - fsum(area)) * 1e6,
                initialMassResidualKg=fsum(group_mass.values()) - fsum(cell['initialBiomassKg'] for cell in cells),
                capacityResidualKg=fsum(100 * a for a in group_area.values()) - fsum(100 * a for a in area),
                externalLengthM=fsum(edge['lengthM'] for edges in interfaces.values() for edge in edges),
                internalLengthM=fsum(edge['lengthM'] for edge in removed), maxLambdaPerDay=max(exchange.values()),
                netLengthResidualKm={net['id']: fsum(fsum(values) for (key, _), values in lengths.items()
                                                     if key == net['id']) - net['lengthKm'] for net in graph['nets']},
                membership={cells[owner]['id']: [cells[i]['id'] for i in group] for owner, group in groups.items() if len(group) > 1})


def synthetic(resolution, width):
    # Kilometres in a 1 × 1 km square, away from the grid line y = 0.5.
    line = LineString(((.1, .501), (.9, .501)))
    influence = line.buffer(width / 2, cap_style='flat') if width else line
    cells = [box(x / resolution, y / resolution, (x + 1) / resolution, (y + 1) / resolution)
             for x in range(resolution) for y in range(resolution)]
    portions = [cell.intersection(influence).area if width else cell.intersection(influence).length for cell in cells]
    total = fsum(portions)
    lengths = [portion * line.length / total for portion in portions]
    area = 1 / resolution**2
    capture = fsum(10 * area * (1 - exp(-.05 * length / area)) for length in lengths)
    support = sum(length > 0 for length in lengths) * area
    return lengths, area, capture, support, line.length


def fishing(runner, resolution, width):
    lengths, area, exact, support, total = synthetic(resolution, width)
    cells = [dict(areaKm2=area, initialBiomassKg=10 * area, growthPerDay=0,
                  capacityDensityKgKm2=100) for _ in lengths]
    shares = [dict(net=0, cell=i, beta=.05, lengthKm=length) for i, length in enumerate(lengths) if length > 0]
    trips = [dict(startDay=day, speedKmh=6, stages=[], net=0, operation=op, arrivalStage=0)
             for day, op in ((0, 0), (1, 2))]
    payload = dict(schemaVersion=1, endDay=1, netCount=1, trips=trips, ecology=dict(cells=cells, edges=[], shares=shares,
                   quantumDensity=.00025, sampleStepDay=1, reactionVersion=1, recovery=dict(boatCount=1, netBoats=[0])))
    began = perf_counter()
    status, out, err, peak = run_native(str(runner), json.dumps(payload).encode(), timeout=35)
    row = dict(resolutionM=1000/resolution, widthM=width*1000, initialRateKgPerDay=.05 * total * 10,
               supportKm2=support, maxRatePerDay=.05 * max(lengths) / area,
               exactCaptureKg=exact, elapsedSeconds=perf_counter()-began, peakWorkingSetBytes=peak)
    result = json.loads(out) if out else None
    if status == 0:
        observed = result['coupled']['mass'][-2]
        row.update(nativeCaptureKg=observed, absoluteErrorKg=abs(observed-exact),
                   massResidualKg=result['coupled']['mass'][-1],
                   minimumBiomassKg=result['coupled']['minimumBiomassKg'])
    else:
        row.update(status=status, diagnostic=result or err.decode(errors='replace'))
    return row


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('references', type=Path)
    parser.add_argument('runner', type=Path)
    parser.add_argument('out', type=Path)
    args = parser.parse_args()
    if ACTUAL != EXPECTED:
        raise SystemExit(f'Unqualified GIS environment: {ACTUAL}')
    args.out.mkdir(parents=True, exist_ok=False)
    for resolution in (1000, 500, 250, 100, 50):
        graph = load_graph(args.references, f'H-{resolution}')
        report = small_populations(graph, resolution)
        (args.out / f'H-{resolution}.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
        if resolution == 100:
            for threshold in (.01, 1, 4, 100):
                result = aggregate(graph, threshold)
                (args.out / f'aggregation-{threshold:g}m2.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
    with (args.out / 'synthetique.jsonl').open('x', encoding='utf-8') as file:
        for divisions in (2, 4, 10, 20, 40, 80, 160):
            for width in (0, .05, .10):
                print(json.dumps(fishing(args.runner, divisions, width)), file=file, flush=True)


if __name__ == '__main__':
    main()
