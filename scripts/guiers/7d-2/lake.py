"""Apply the recorded fixture gate and progress each H program to its first rejection."""

import argparse
import json
from pathlib import Path

import numpy as np

from qualify import assess, maximum, sha, write


def read(path):
    return json.loads(path.read_bytes())


def equivalence(reserved, unrestricted):
    a, b = (value['coupled'] for value in (reserved, unrestricted))
    assert reserved['netEmissions'] == unrestricted['netEmissions']
    assert reserved['emissions'] == unrestricted['emissions']
    assert a['recovery']['transfers'] == b['recovery']['transfers']
    ia, ib = zip(*[(a['dates'].index(day), b['dates'].index(day)) for day in sorted(set(a['dates']) & set(b['dates']))])
    maximum_difference = {}
    for key in ('cells', 'flux', 'shares', 'mass', 'edgeIntegralsKg', 'productionKg'):
        left = np.asarray(a[key]).reshape(len(a['dates']), -1)[list(ia)]
        right = np.asarray(b[key]).reshape(len(b['dates']), -1)[list(ib)]
        maximum_difference[key] = maximum(left - right)
    assert max(maximum_difference.values()) == 0
    return {'commonDates': len(ia), 'maximumAbsoluteDifference': maximum_difference}


def campaign(runner, fixtures, planned, out):
    gate = read(fixtures / 'qualification.json')
    if not gate['minimalEcological'] or not gate['canProgressToLake'] or gate['runnerSha256'] != sha(runner):
        raise ValueError('Lake progression requires the qualified fixture run for this executable')
    index = read(planned / 'index.json')
    out.mkdir(parents=True, exist_ok=True)
    results = {'profile': gate['profile'], 'runnerSha256': gate['runnerSha256'],
               'reserveRejections': list(index['reserveRejections']), 'results': {}, 'stopped': {}}
    for item in index['cases']:
        name, family = item['name'], item['family']
        if family in results['stopped']:
            continue
        trial = read(planned / f'{name}.json')
        folder = out / name
        assessed = assess(runner, trial['request'], folder, trial | trial['options'])
        results['results'][name] = assessed
        if not assessed['ecological']:
            results['stopped'][family] = name
        write(folder / 'result.json', assessed)
        write(out / 'qualification.json', results)
        print(name, assessed['strict'], assessed['ecological'], assessed.get('error') or
              [key for key, value in assessed['checks'].items() if not value], flush=True)
    comparison = {'sameProgramWithAndWithoutReserve': {}, 'pairedGrowth': {}}
    for item in index['cases']:
        name = item['name']
        if name not in results['results']:
            continue
        if item.get('pair') in results['results'] and all('error' not in results['results'][key] for key in (name, item['pair'])):
            a, b = [read(out / key / 'native.json') for key in (name, item['pair'])]
            comparison['sameProgramWithAndWithoutReserve'][name] = equivalence(a, b)
        if not name.endswith('-r0'):
            continue
        with_growth = name.removesuffix('-r0')
        first = results['results'].get(with_growth, {})
        second = results['results'][name]
        if 'metrics' in first and 'metrics' in second:
            a, b = [read(out / key / 'native-request.json') for key in (with_growth, name)]
            for cell in a['ecology']['cells']:
                cell['growthPerDay'] = 0.
            assert a == b
            comparison['pairedGrowth'][with_growth] = {
                key: first['metrics'][key] - second['metrics'][key]
                for key in ('finalCatchesKg', 'minimumFreeObservedKg', 'finalFreeKg', 'finalProductionKg')
            } | {'qualifiedWithGrowth': first['ecological'], 'qualifiedWithoutGrowth': second['ecological']}
    write(out / 'comparaisons.json', comparison)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for argument in ('runner', 'fixtures', 'planned', 'output'):
        parser.add_argument(argument, type=Path)
    args = parser.parse_args()
    campaign(args.runner.resolve(), args.fixtures, args.planned, args.output)
