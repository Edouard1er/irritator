"""Apply the independent, archived 7D.1-Q fixture protocol to the frozen profile."""

import argparse
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[3]
BASE = ROOT/'build-graphe-7d-1-q'
sys.path.insert(0, str(ROOT/'scripts/guiers/7d-1'))
from qualify import read, sha, write
from qualify_quantum import quantum, run_case


def validate(protocol_path, output):
    protocol = read(protocol_path)
    selection = read(BASE/'qualification.json')['profiles']['p1']
    runner = BASE/'p1/guiers-reaction.exe'
    assert sha(runner) == selection['probeSha256']
    results = {}
    for name in selection['fixtures']:
        original = BASE/'campagne/p1/fixtures'/name
        options = read(original/'options.json')
        frozen = quantum(read(original/'request.json'), protocol['quantumDensity'])
        result = run_case(runner, name, frozen, output/name, detail=options.get('decomposeReaction', False))
        write(output/name/'result.json', result)
        results[name] = result
        print(name, result['passed'], [k for k,v in result.get('checks', {}).items() if not v], flush=True)
    write(output/'qualification.json', dict(profile=protocol['profile'], quantumDensity=protocol['quantumDensity'],
          passed=all(row['passed'] for row in results.values()), independentRunnerSha256=sha(runner),
          protocolSha256=sha(protocol_path), fixtures=results))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('protocol', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    validate(args.protocol, args.output)
