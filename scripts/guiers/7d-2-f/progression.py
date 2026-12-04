"""Advance only the frozen profile through paired H programs and historical budgets."""

import argparse
from pathlib import Path

from diagnostic import ARCHIVE
from lake import campaign, read
from qualify import sha, write


SHORT = (
    'H-reference-courte', 'H-reference-courte-reserve', 'H-reference-courte-reserve-B',
    'H-reference', 'H-S0', 'H-S1', 'H-S2', 'H-trois-cycles',
    'H-reouverture-sans-reserve', 'H-reouverture',
)
RESERVE_FAMILIES = ('ER0', 'ER2', 'ER3', 'ER2-sans-reserve', 'ER3-sans-reserve')


def progress(executable, output):
    protocol_path = output/'protocole-raffine.json'
    protocol = read(protocol_path)
    gate7d1 = read(output/'validation-7d-1-q/qualification.json')
    fixtures = output/'validation-7d-2'
    gate7d2 = read(fixtures/'qualification.json')
    seed = read(output/'P1-7D.2-F/result.json')
    assert gate7d2['protocolSha256'] == gate7d1['protocolSha256'] == sha(protocol_path)
    assert protocol['profile'] == gate7d1['profile'] == gate7d2['profile']
    assert gate7d2['runnerSha256'] == sha(executable)
    if not (seed['ecological'] and gate7d1['passed'] and gate7d2['canProgressToLake']):
        write(output/'progression-arret.json', dict(seed=seed['ecological'], fixtures7d1=gate7d1['passed'],
              fixtures7d2=gate7d2['canProgressToLake']))
        return

    source = ARCHIVE/'lac-entrees'
    original = read(source/'index.json')
    lookup = {row['name']: row for row in original['cases']}
    names = list(SHORT)
    for day in (7, 30, 60, 90):
        if day > 7:
            names.append(f'H-rd-{day}')
        names.extend(f'H-{family.split("-", 1)[0]}-{day}'+
                     ('-sans-reserve' if family.endswith('-sans-reserve') else '') for family in RESERVE_FAMILIES)
    planned = output/'lac-entrees-raffinees'
    planned.mkdir(exist_ok=True)
    index = dict(original, cases=[lookup[name] for name in names])
    write(planned/'index.json', index)
    for name in names:
        trial = read(source/f'{name}.json')
        request = trial['request']
        assert request['profile'] == 'P1-7D.2' and request['ecology']['quantumDensity'] == 0.0005
        request['profile'] = protocol['profile']
        request['ecology']['quantumDensity'] = protocol['quantumDensity']
        write(planned/f'{name}.json', trial)
    campaign(executable, fixtures, planned, output/'lac-raffine')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('runner', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    progress(args.runner.resolve(), args.output)
