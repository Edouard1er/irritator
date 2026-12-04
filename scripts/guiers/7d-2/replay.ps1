param(
    [string]$Output = 'build-graphe-7d-2',
    [string]$Python = 'build-graphe-8c-n2/sig-historical-runtime/sig-python.exe',
    [string]$Packages = 'build-graphe-7d-1/python',
    [string]$Toolchain = 'build-graphe-7a-final/toolchain.cmd'
)
$ErrorActionPreference = 'Stop'
$outFolder = (New-Item -ItemType Directory -Force $Output).FullName
$pythonExe = (Resolve-Path $Python).Path
$pythonPackages = (Resolve-Path $Packages).Path
$nodeExe = (Resolve-Path build-guiers-tools/node.exe).Path
$sources = 'scripts/guiers/7d-2'
$entry = 'import runpy,sys; from pathlib import Path; script,packages,*args=sys.argv[1:]; sys.path[:0]=[str(Path(script).parent),packages]; sys.argv=[script,*args]; runpy.run_path(script,run_name="__main__")'
Get-FileHash scripts/guiers/CRITERES_7D_2.md,"$sources/fixtures.json" | ConvertTo-Json |
    Set-Content -Encoding utf8 "$outFolder/criteres-empreintes.json"

& $pythonExe -B -X utf8 "$sources/replay_prior.py" build-graphe-7d-1-q "$outFolder/temoins" *> "$outFolder/rejeu-temoins.log"
if ($LASTEXITCODE) { throw "Rejeu préalable interrompu, voir $outFolder/rejeu-temoins.log" }
& "$sources/replay_history.ps1" -Output "$outFolder/non-regression"
& $Toolchain cmake -S $sources -B "$outFolder/native" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DSTAGE_PYTHON=$pythonExe" *> "$outFolder/config.log"
if ($LASTEXITCODE) { throw "Configuration du banc interrompue, voir $outFolder/config.log" }
& $Toolchain cmake --build "$outFolder/native" --parallel 2 *> "$outFolder/build-final.log"
if ($LASTEXITCODE) { throw "Construction du banc interrompue, voir $outFolder/build-final.log" }
$native = "$outFolder/native/guiers-rdh.exe"
& $pythonExe -B -X utf8 -c $entry "$sources/qualify.py" $pythonPackages $native "$outFolder/fixtures-final" `
    --historical-j "$outFolder/non-regression/fixtures-8c-2/historical-J.json" *> "$outFolder/fixtures-final.log"
if ($LASTEXITCODE) { throw "Recette des fixtures interrompue, voir $outFolder/fixtures-final.log" }

& $nodeExe "$sources/lake-inputs.mjs" build-graphe-8c-2/api/apps/api/src/app.js `
    "$outFolder/non-regression/lac" "$outFolder/lac-entrees" *> "$outFolder/lac-entrees.log"
if ($LASTEXITCODE) { throw "Planification des programmes interrompue, voir $outFolder/lac-entrees.log" }
& $pythonExe -B -X utf8 -c $entry "$sources/lake.py" $pythonPackages $native `
    "$outFolder/fixtures-final" "$outFolder/lac-entrees" "$outFolder/lac-final" *> "$outFolder/lac-final.log"
if ($LASTEXITCODE) { throw "Recette du lac interrompue, voir $outFolder/lac-final.log" }
$env:MPLCONFIGDIR = (New-Item -ItemType Directory -Force "$outFolder/matplotlib-cache").FullName
& $pythonExe -B -X utf8 -c $entry "$sources/figures.py" $pythonPackages $outFolder *> "$outFolder/figures.log"
if ($LASTEXITCODE) { throw "Figures interrompues, voir $outFolder/figures.log" }
& $pythonExe -B -X utf8 -c $entry "$sources/review.py" $pythonPackages $outFolder
if ($LASTEXITCODE) { throw "Le dossier de revue n’a pas pu être extrait." }
