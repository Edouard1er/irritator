"""Rejoue les programmes natifs validés en TCP et mesure leur mémoire maximale."""

import argparse
import hashlib
import json
from pathlib import Path
from native_benchmark import run_native


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runner", required=True, type=Path)
    parser.add_argument("--programmes", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    measurements = []
    for source in sorted(args.programmes.glob("*.json")):
        document = json.loads(source.read_text(encoding="utf-8"))
        # Preserve the number spelling and ordering used in the JavaScript materialization.
        raw = source.read_bytes()
        first = raw.index(b'"payload":') + len(b'"payload":')
        end = raw.rindex(b',"sha256":')
        payload = raw[first:end]
        if hashlib.sha256(payload).hexdigest() != document["sha256"]:
            raise ValueError(f"Empreinte invalide pour {source.name}")
        code, stdout, stderr, peak = run_native(args.runner.resolve(), payload, document["command"])
        if code:
            raise RuntimeError(f"{source.name}: {stderr.decode(errors='replace')}")
        result = json.loads(stdout)
        measurements.append({"programme": source.stem, "requestBytes": len(payload), "responseBytes": len(stdout),
                             "peakWorkingSetBytes": peak, "diagnostics": result.get("diagnostics"),
                             "coupledDiagnostics": result.get("coupled", {}).get("diagnostics")})
    if not measurements:
        raise ValueError("Aucun programme de banc trouvé")
    args.output.write_text(json.dumps(measurements, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
