"""Rejoue le corpus écologique épinglé à son quantum et à ses options d'origine."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess


def read(path):
    return json.loads(path.read_bytes())


def sha(path):
    with path.open('rb') as file:
        return hashlib.file_digest(file, 'sha256').hexdigest()


def replay(source, out):
    qualification = read(source / 'qualification.json')
    observed = {}
    for profile in ('p0', 'p1'):
        probe = (source / profile / 'guiers-reaction.exe').resolve()
        expected = qualification['profiles'][profile]['probeSha256']
        if sha(probe) != expected:
            raise ValueError(f'Empreinte de sonde incompatible pour {profile}')
        cases = ['sensibilite/L6-0.0005', 'lac/H-rd-7']
        if profile == 'p1':
            cases += [f'fixtures/{name}' for name in qualification['profiles'][profile]['fixtures']]
            cases += ['lac/H-rd-100']
        for case in cases + ['calendrier/C0430']:
            calendar = case.startswith('calendrier')
            archive = source / 'campagne' / profile / ('lac/H-rd-7' if calendar else case)
            if calendar:
                archive = source / 'calendrier' / profile
            folder = out / profile / case
            folder.mkdir(parents=True, exist_ok=True)
            request, options = (archive / name for name in ('request.json', 'options.json'))
            with request.open('rb') as native_input, (folder / 'native.json').open('wb') as output, \
                    (folder / 'native.stderr').open('wb') as diagnostic:
                env = dict(os.environ, IRRITATOR_GUIERS_7A_BIS='1')
                subprocess.run([probe, options.resolve()], env=env, stdin=native_input, stdout=output,
                               stderr=diagnostic, check=True, timeout=120)
            response = read(folder / 'native.json')
            expected_response = read(archive / 'native.json')
            for item in (response, expected_response):
                for key in ('buildMs', 'observationMs', 'nativeAndSegmentMs', 'peakWorkingSetBytes'):
                    item.pop(key)
            if response != expected_response:
                differences = [key for key in response if response[key] != expected_response.get(key)]
                raise ValueError(f'{profile}/{case}: écarts des champs {differences}')
            observed[f'{profile}/{case}'] = {
                'identical': True, 'probeSha256': sha(probe), 'requestSha256': sha(request),
                'optionsSha256': sha(options), 'referenceSha256': sha(archive / 'native.json'),
                'physicalSteps': response['physicalSteps'],
            }
            print(f'{profile}/{case} OK', flush=True)
    (out / 'rejeu.json').write_text(json.dumps(observed, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    parser.add_argument('out', type=Path)
    arguments = parser.parse_args()
    replay(arguments.archive, arguments.out)
