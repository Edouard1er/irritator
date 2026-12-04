param([string]$Output = 'build-graphe-7d-2/non-regression')
$ErrorActionPreference = 'Stop'
$out = (New-Item -ItemType Directory -Force $Output).FullName
$node = (Resolve-Path build-guiers-tools/node.exe).Path
$runner = (Resolve-Path build-graphe-8c-2/runner/irritator-runner.exe).Path
$probe = (Resolve-Path build-graphe-8c-2/runner/guiers-probe.exe).Path
$api = (Resolve-Path build-graphe-8c-2/api/apps/api/src/app.js).Path
$cases = [ordered]@{
    '7c' = @('verify_experiment_7c.mjs', $runner, $probe, $api, 'build-graphe-7a-bis/source/graph-guiers-1000m', 'build-graphe-7a-final/http-node24', "$out/replay-7c")
    '8a' = @('verify_experiment_8a.mjs', $runner, $api, "$out/replay-8a")
    '8b' = @('verify_experiment_8b.mjs', $runner, $api, 'build-graphe-8b/analytic-geometries.json', "$out/replay-8b")
    '8c' = @('verify_experiment_8c.mjs', $runner, "$out/fixtures-8c")
    'guiers' = @('verify_guiers_8c.mjs', $runner, $api, "$out/guiers")
    'reserves' = @('verify_experiment_8b_r.mjs', $runner, $api, "$out/reserves", 'build-graphe-8c/guiers')
    '8c-2' = @('verify_experiment_8c_2.mjs', $runner, "$out/fixtures-8c-2")
    'lac' = @('verify_guiers_8c_2.mjs', $runner, $api, "$out/lac", 'build-graphe-8c-r')
}
& $node -v > "$out/node.log"
foreach ($test in $cases.GetEnumerator()) {
    $entry = $test.Value[0]
    $arguments = $test.Value[1..($test.Value.Length-1)]
    & $node "scripts/guiers/$entry" @arguments *> "$out/$($test.Key).log"
    "$($test.Key) $LASTEXITCODE" | Add-Content "$out/retours.log"
    if ($LASTEXITCODE) { throw "Échec de $entry dans $out" }
}
$comparison = Get-Content -Raw -LiteralPath build-graphe-7d-1-q/non-regression/verify-replay.mjs
$comparison.Replace("const root = resolve(here, '..', '..');", 'const root = process.cwd();') |
    Set-Content -Encoding utf8 "$out/verify-replay.mjs"
& $node "$out/verify-replay.mjs" *> "$out/equality.log"
if ($LASTEXITCODE) { throw "Écart de rejeu dans $out/equality.log" }
& build-graphe-8c-n2/sig-historical-runtime/sig-python.exe -X utf8 -B -m unittest discover -s scripts/guiers -p 'test_*.py' *> "$out/sig.log"
if ($LASTEXITCODE) { throw "Écart SIG dans $out/sig.log" }
$env:IRRITATOR_RUNNER = $runner
& $node --test '--test-name-pattern=reference oracle|native interfaces and flat oracle' `
    web/engine/runner/contract-tests.mjs web/engine/runner/hierarchy-tests.mjs *> "$out/runner-oracles.log"
"runner-oracles $LASTEXITCODE" | Add-Content "$out/retours.log"
