"""Collect small native inputs and the two localized failure witnesses for review."""

import argparse
import json
from pathlib import Path
import shutil

import numpy as np

from qualify import sha, write


def read(path):
    return json.loads(path.read_bytes())


def assemble(root):
    output = root / 'revue-mainteneurs'
    output.mkdir(exist_ok=True)
    files = {}
    fixtures = root / 'fixtures-final'
    for name in ('E1', 'RDH10', 'RDH13-publication', 'J-r0-1j', 'J-r0.1-1j'):
        for kind in ('native-request', 'result'):
            source = fixtures / name / f'{kind}.json'
            target = output / f'{name}-{kind}.json'
            shutil.copyfile(source, target)
            files[target.name] = sha(target)
    calendar = Path('build-graphe-7d-1-q/calendrier/comparaison.json')
    shutil.copyfile(calendar, output / 'C0430.json')
    files['C0430.json'] = sha(calendar)

    failure = root / 'lac-final/H-rd-7'
    request = read(failure / 'native-request.json')
    answer = read(failure / 'native.json')
    location = read(failure / 'result.json')['errors']['fluxLocation']
    edges = request['ecology']['edges']
    index = next(i for i, edge in enumerate(edges) if edge['id'] == location['edge'])
    edge = edges[index]
    dates = answer['coupled']['dates']
    flux = np.array(answer['coupled']['flux']).reshape(len(dates), len(edges))[:, index]
    with np.load(failure / 'reference.npz') as oracle:
        reference = oracle['flux'][:, index].tolist()
    write(output / 'E0572.json', dict(profile=request['profile'], quantumDensity=request['ecology']['quantumDensity'],
          sourceCell=request['ecology']['cells'][edge['from']]['id'], targetCell=request['ecology']['cells'][edge['to']]['id'],
          conductance=edge['conductance'], maximum=location, days=dates, native=flux.tolist(), reference=reference,
          fullRequestSha256=sha(failure / 'native-request.json')))
    files['E0572.json'] = sha(output / 'E0572.json')
    write(output / 'empreintes.json', {'runnerSha256': sha(root / 'native/guiers-rdh.exe'), 'artifacts': files})


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    assemble(parser.parse_args().output)
