"""Apply the independent 11D.1 RK4 oracle to the original objects in 11F archives."""

import argparse
import hashlib
import json
from pathlib import Path
from runpy import run_path


def load_object(store, reference):
    content = (store / 'objects' / reference['sha256']).read_bytes()
    if len(content) != reference['bytes'] or hashlib.sha256(content).hexdigest() != reference['sha256']:
        raise ValueError(f"Objet altéré : {reference['sha256']}")
    return json.loads(content)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('store', type=Path)
    parser.add_argument('campaigns', type=Path)
    args = parser.parse_args()
    oracle = run_path(str(Path(__file__).with_name('oracle-11d-1.py')))['check']
    failures = 0
    for detail in json.loads(args.campaigns.read_bytes()):
        identifier = detail['id']
        entry = json.loads((args.store / 'runs' / f'{identifier}.json').read_bytes())
        manifest = entry['manifest']
        if entry['manifestSha256'] != detail['manifestSha256'] or manifest['status'] != 'completed':
            raise ValueError(f'Archive inattendue : {identifier}')
        request = load_object(args.store, manifest['objects']['native'])
        native = load_object(args.store, manifest['objects']['nativeOutput'])
        residuals, checks = oracle(request, native)
        archived = load_object(args.store, manifest['objects']['science'])
        for name in ('dates', 'cells', 'shares', 'flux', 'mass', 'productionKg', 'productionTotalKg', 'edgeIntegralsKg'):
            if archived['series'].get(name) != native['coupled'].get(name):
                checks.append(f'archive differente pour {name}')
        failures += bool(checks)
        print(json.dumps({'id': identifier, 'boats': manifest['summary']['boats'], 'status': 'failed' if checks else 'checked',
                          'errors': residuals, 'failures': checks}), flush=True)
    return int(bool(failures))


if __name__ == '__main__':
    raise SystemExit(main())
