"""Measure 11A's two SIG differences against an isolated repository extraction."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import sys
from unittest.mock import patch

import pyproj
import shapefile
import shapely


def differences(reference, rebuilt, path=()):
    if reference == rebuilt:
        return
    if isinstance(reference, dict) and isinstance(rebuilt, dict) and reference.keys() == rebuilt.keys():
        for key, child in reference.items():
            yield from differences(child, rebuilt[key], (*path, key))
    elif isinstance(reference, list) and isinstance(rebuilt, list) and len(reference) == len(rebuilt):
        for a, b in zip(reference, rebuilt):
            yield from differences(a, b, path)
    else:
        yield path, reference, rebuilt


def summarize(reference, rebuilt):
    counts, maximum, examples = Counter(), {}, {}
    for path, a, b in differences(json.loads(reference), json.loads(rebuilt)):
        field = '.'.join(path)
        counts[field] += 1
        examples.setdefault(field, {'historique': a, 'regenere': b})
        if type(a) in (int, float) and type(b) in (int, float):
            maximum[field] = max(maximum.get(field, 0), abs(a - b))
    return {'sha256Historique': sha256(reference).hexdigest(), 'sha256Regenere': sha256(rebuilt).hexdigest(),
            'valeursDifferentes': counts, 'ecartNumeriqueMaximal': maximum, 'premiersEcarts': examples}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--baseline', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    baseline = args.baseline.resolve()
    sys.path.insert(0, str(baseline / 'scripts' / 'guiers'))
    from build_navigation import public_graph
    from test_audit_sig import TestGuiersAudit

    # Capture the actual generated file before unittest removes its temporary fixture.
    captures = []
    original = TestGuiersAudit.assertEqual

    def capture(test, first, second, msg=None):
        if isinstance(first, str) and first.startswith('{"kind":"irritator.guiers.reference"'):
            captures.append(first.encode('utf-8'))
        else:
            original(test, first, second, msg)

    case = TestGuiersAudit('test_optional_layers_and_authorized_local_export')
    with patch.object(TestGuiersAudit, 'assertEqual', capture):
        case.test_optional_layers_and_authorized_local_export()
    rebuilt_graph = (json.dumps(public_graph(), separators=(',', ':')) + '\n').encode('utf-8')
    data = baseline / 'web/apps/frontend/data/geography'
    nav = baseline / 'web/packages/contracts/guiers-navigation.json'
    report = {'python': sys.version, 'shapely': shapely.__version__, 'geos': shapely.geos_version_string,
              'pyproj': pyproj.__version__, 'proj': pyproj.proj_version_str, 'pyshp': shapefile.__version__,
              'entrees': {file.name: sha256(file.read_bytes()).hexdigest() for file in (
                  data / 'guiers-hydrolakes-1520.original.geojson',
                  baseline / 'web/apps/frontend/public/geography/guiers-native-parts.geojson')},
              'referenceH': summarize((data / 'guiers-metric-reference.json').read_bytes(), captures[0]),
              'navigation': summarize(nav.read_bytes(), rebuilt_graph)}
    args.out.write_text(json.dumps(report, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
