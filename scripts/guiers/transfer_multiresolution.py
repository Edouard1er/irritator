"""Transfer ecological stocks and capacity totals via exact metric intersections."""

import argparse
import json
from math import fsum, isfinite
from pathlib import Path

from shapely import transform
from shapely.geometry import shape

from audit_sig import TO_UTM
from build_multiresolution import ACTUAL, EXPECTED, REFERENCE, ROOT, digest, project_extensive


def load_mesh(folder, name):
    if name == 'H-1000':
        public = ROOT / 'web/apps/frontend/public/geography'
        geo = (public / 'guiers-native-parts.geojson').read_bytes()
        graph = (public / 'guiers-native-pure.json').read_bytes()
        if digest(geo) != REFERENCE['partsSha256'] or digest(graph) != REFERENCE['pureSha256']:
            raise ValueError('Frozen H fingerprints differ')
        by_id = {row['properties']['node_id']: transform(shape(row['geometry']), TO_UTM, interleaved=False)
                 for row in json.loads(geo)['features']}
        cells = json.loads(graph)['populations']
        return cells, [by_id[cell['id']] for cell in cells], digest(graph)
    bundle = folder / name
    manifest = json.loads((bundle / 'manifest.json').read_bytes())
    graph, metric = ((bundle / name).read_bytes() for name in ('graph.json', 'metric.json'))
    if manifest['contourSha256'] != REFERENCE['hydroSha256'] or manifest['id'] != name or (
        digest(graph) != manifest['graphSha256'] or digest(metric) != manifest['geometrySha256']
    ):
        raise ValueError('Reference manifest or fingerprints differ')
    return json.loads(graph)['cells'], [shape(p) for p in json.loads(metric)['populations']], digest(graph)


def transfer(source, target, amounts):
    cells, polys, fingerprint = source
    dest, dest_polys, dest_fingerprint = target
    if amounts['referenceSha256'] != fingerprint or set(amounts['populations']) != {c['id'] for c in cells}:
        raise ValueError('Amounts do not match the entire source mesh')
    rows = [amounts['populations'][cell['id']] for cell in cells]
    values = {}
    for field in ('biomassKg', 'capacityKg'):
        initial = [row[field] for row in rows]
        if any(not isfinite(value) or value < 0 for value in initial):
            raise ValueError(f'Invalid source values: {field}')
        values[field], gap = project_extensive(polys, dest_polys, initial)
    balances = {key: fsum(values[key]) - fsum(row[key] for row in rows) for key in values}
    return dict(referenceSha256=dest_fingerprint, sourceSha256=fingerprint, method='metric-overlap-uniform-density-v1',
                overlapErrorM2=gap, balancesKg=balances,
                populations={c['id']: {key: series[i] for key, series in values.items()} for i, c in enumerate(dest)},
                distribution=dict(mode='manual', weights={c['id']: values['biomassKg'][i]/c['areaKm2']
                                                           for i, c in enumerate(dest)}))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--references', type=Path, required=True)
    parser.add_argument('--source', required=True)
    parser.add_argument('--target', required=True)
    parser.add_argument('--input', type=Path, help='By default use the reference stock and a capacity density of 100 kg/km²')
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    if ACTUAL != EXPECTED:
        raise SystemExit(f'Unqualified GIS environment: {ACTUAL}')
    source = load_mesh(args.references, args.source)
    target = load_mesh(args.references, args.target)
    amounts = json.loads(args.input.read_bytes()) if args.input else dict(
        referenceSha256=source[2],
        populations={c['id']: dict(biomassKg=c['initialBiomassKg'], capacityKg=100*c['areaKm2']) for c in source[0]},
    )
    result = transfer(source, target, amounts)
    with args.output.open('x', encoding='utf-8', newline='\n') as file:
        json.dump(result, file, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
    print(json.dumps({key: result[key] for key in ('referenceSha256', 'overlapErrorM2', 'balancesKg')}))


if __name__ == '__main__':
    main()
