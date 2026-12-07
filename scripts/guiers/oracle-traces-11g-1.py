"""Check X(t) and y0 of the 8P-Bis driver against its piecewise polynomial."""

import argparse
from collections import Counter
import json
from math import inf, nextafter
from pathlib import Path
import sys


def validate(path):
    counts = Counter()
    violations = []
    maximum = 0.
    for line in path.read_text(encoding='utf-8-sig').splitlines():
        if not line:
            continue
        kind, *fields = line.split()
        if kind in ('QSS1', 'QSS2', 'QSS3'):
            order = int(kind[-1])
            polynomial = fields[0] == 'polynomial=1'
            reset = (inf, .75, nextafter(1., 2.))[int(fields[2].split('=')[1])]
            configuration = line
            counts['cases'] += 1
            continue
        if kind not in ('X', 'y0'):
            raise ValueError(line)
        day, observed = map(float.fromhex, fields[:2])
        # event_tag sends (1,1,1). Each order sees the first n coefficients.
        initial = day + (day**2 / 2 if polynomial and order >= 2 else 0.)
        initial += day**3 / 3 if polynomial and order == 3 else 0.
        # Reset posts X=3 and the same bag installs derivative 2. At 1.25
        # the derivative changes to -1. X(t) is read after closing the date.
        expected = initial if day < reset else 3 + 2 * (min(day, 1.25) - reset) - max(day - 1.25, 0.)
        error = abs(observed - expected)
        if day == reset and kind == 'y0':
            # A confluent bag is allowed to publish its pre-transition jet.
            error = min(error, abs(observed - initial))
        maximum = max(maximum, error)
        counts[kind] += 1
        # Bound reconstruction round-off for these short, normal-range jets.
        if error > 32 * sys.float_info.epsilon * max(1., abs(expected)):
            counts[f'{kind}Violations'] += 1
            violations.append({'configuration': configuration, 'day': day, 'kind': kind,
                               'observed': observed, 'expected': expected, 'error': error})
    if counts['cases'] != 36 or counts['X'] != 324:
        raise ValueError(f'Trace incomplète : {path}, {dict(counts)}')
    return {'trace': str(path), 'counts': counts, 'maxError': maximum, 'violations': violations}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('current', type=Path)
    parser.add_argument('--historical', type=Path)
    args = parser.parse_args()
    current = validate(args.current)
    rows = [current]
    if args.historical:
        rows.append(validate(args.historical))
    print(json.dumps(rows, indent=2))
    return int(bool(current['violations']))


if __name__ == '__main__':
    raise SystemExit(main())
