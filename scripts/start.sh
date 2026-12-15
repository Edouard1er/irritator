#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
command -v node >/dev/null || { echo "Node.js 24.x requis, voir README.md" >&2; exit 1; }
exec node scripts/mbane/services.mjs start
