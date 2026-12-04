param([string]$Output = 'build-graphe-7d-2-f')
$ErrorActionPreference = 'Stop'
$out = (New-Item -ItemType Directory -Force $Output).FullName
$python = (Resolve-Path build-graphe-8c-n2/sig-historical-runtime/sig-python.exe).Path
$packages = (Resolve-Path build-graphe-7d-1/python).Path
$toolchain = (Resolve-Path build-graphe-7a-final/toolchain.cmd).Path
$here = $PSScriptRoot
$base = Join-Path (Split-Path $here) '7d-2'
$entry = 'import runpy,sys; from pathlib import Path; script,packages,*args=sys.argv[1:]; sys.path[:0]=[str(Path(script).parent),packages]; sys.argv=[script,*args]; runpy.run_path(script,run_name="__main__")'

function Invoke-Recipe($label, $script, [string[]]$arguments) {
    & $python -B -X utf8 -c $entry $script $packages @arguments *> "$out/$label.log"
    if ($LASTEXITCODE) { throw "Échec de $label, voir $out/$label.log" }
}

Get-FileHash scripts/guiers/CRITERES_7D_2_F.md,scripts/guiers/CRITERES_7D_2.md | ConvertTo-Json |
    Set-Content -Encoding utf8 "$out/criteres-empreintes.json"
& $toolchain cmake -S $here -B "$out/native" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DSTAGE_PYTHON=$python" *> "$out/config.log"
if ($LASTEXITCODE) { throw "Échec de configuration, voir $out/config.log" }
& $toolchain cmake --build "$out/native" --parallel 2 *> "$out/build.log"
if ($LASTEXITCODE) { throw "Échec de construction, voir $out/build.log" }
$runner = "$out/native/base/guiers-rdh.exe"
Invoke-Recipe 'diagnostic' "$here/diagnostic.py" @($runner, $out)
Invoke-Recipe 'candidat' "$here/diagnostic.py" @($runner, $out, '--candidate')
$initial = Get-Content -Raw "$out/P1-7D.2-F/result.json" | ConvertFrom-Json
if ($initial.ecological) {
    $protocol = "$out/protocole-raffine.json"
    $freeze = 'import hashlib,json,sys; from pathlib import Path; source,output=map(Path,sys.argv[1:]); payload=source.read_bytes(); data=json.loads(payload); data.update(profile="P1-7D.2-F",quantumDensity=0.00025,baselineProtocolSha256=hashlib.sha256(payload).hexdigest()); output.write_text(json.dumps(data,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")'
    & $python -B -X utf8 -c $freeze "$base/fixtures.json" $protocol
    if ($LASTEXITCODE) { throw 'Échec de la fixation du protocole raffiné' }
    Invoke-Recipe 'validation-7d-2' "$base/qualify.py" @($runner, "$out/validation-7d-2", '--protocol',
        $protocol, '--historical-j', 'build-graphe-7d-2/non-regression/fixtures-8c-2/historical-J.json')
    Invoke-Recipe 'validation-7d-1-q' "$here/validation-7d-1-q.py" @($protocol, "$out/validation-7d-1-q")
    Invoke-Recipe 'lac-raffine' "$here/progression.py" @($runner, $out)
}
Invoke-Recipe 'comparaisons' "$here/comparisons.py" @($out, '--runner', $runner)
Invoke-Recipe 'preuves' "$here/evidence.py" @($runner, $out)
$env:MPLCONFIGDIR = (New-Item -ItemType Directory -Force "$out/matplotlib-cache").FullName
Invoke-Recipe 'figures' "$here/figures.py" @($out)
