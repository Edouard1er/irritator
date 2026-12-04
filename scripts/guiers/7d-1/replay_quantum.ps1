param(
    [Parameter(Mandatory)][string]$Python,
    [string]$PythonPackages,
    [string]$Output = 'build-graphe-7d-1-q',
    [string]$Toolchain = 'build-graphe-7a-final/toolchain.cmd'
)
$ErrorActionPreference = 'Stop'
$core = 'lib/include/irritator/core.hpp'
$productionGraph = 'web/engine/runner/graph-generic.cpp'
$trackedCore = (Get-FileHash $core).Hash
$trackedGraph = (Get-FileHash $productionGraph).Hash
$p1Source = (Resolve-Path build-qss7-v5/t1/source).Path
$candidate = Get-Content -Raw scripts/qss7/qss7-v5-evidence.json | ConvertFrom-Json
if ((Get-FileHash "$p1Source/$core").Hash -ne $candidate.coreSha256) {
    throw 'Le core de P1 diffère du témoin QSS-7 v5'
}

New-Item -ItemType Directory -Force "$Output/prealable" | Out-Null
Get-FileHash scripts/guiers/CRITERES_7D_1_Q.md,scripts/guiers/7d-1/fixtures-validation.json |
    ConvertTo-Json | Set-Content -Encoding utf8 "$Output/prealable/empreintes.json"

foreach ($profile in 'p0', 'p1') {
    $archive = "build-graphe-7d-1/campagne/$profile/L6"
    $folder = "$Output/prealable/$profile"
    New-Item -ItemType Directory -Force $folder | Out-Null
    Copy-Item "$archive/request.json", "$archive/options.json" $folder
    $process = Start-Process -FilePath (Resolve-Path "build-graphe-7d-1/$profile/guiers-reaction.exe") `
        -ArgumentList "`"$folder/options.json`"" -WindowStyle Hidden -PassThru -Wait `
        -RedirectStandardInput "$folder/request.json" -RedirectStandardOutput "$folder/native.json" `
        -RedirectStandardError "$folder/native.stderr"
    if ($process.ExitCode) { throw "Rejeu L6 historique $profile" }
    $native = Get-Content -Raw "$folder/native.json" | ConvertFrom-Json -AsHashtable
    $reference = Get-Content -Raw "$archive/native.json" | ConvertFrom-Json -AsHashtable
    foreach ($key in 'buildMs', 'observationMs', 'nativeAndSegmentMs', 'peakWorkingSetBytes') {
        $native.Remove($key)
        $reference.Remove($key)
    }
    if ((ConvertTo-Json $native -Depth 20 -Compress) -cne (ConvertTo-Json $reference -Depth 20 -Compress)) {
        throw "Écart à l’archive L6 $profile"
    }
    $result = Get-Content -Raw "$archive/result.json" | ConvertFrom-Json
    [ordered]@{ profile = $profile; identique = $true; pireProduction = $result.worstProductionRatio
                 productionKg = $result.finalProductionKg; referenceKg = $result.refFinalProductionKg
                 pas = $native.physicalSteps } | ConvertTo-Json | Set-Content -Encoding utf8 "$folder/result.json"
}

foreach ($profile in 'p0', 'p1') {
    $source = if ($profile -eq 'p0') { (Get-Location).Path } else { $p1Source }
    $engine = if ($profile -eq 'p0') { 'build-graphe-7a-final/engine' } else { 'build-qss7-v5/t1/engine' }
    $engine = (Resolve-Path $engine).Path
    & $Toolchain cmake -S scripts/guiers/7d-1 -B "$Output/$profile" -G Ninja -DCMAKE_BUILD_TYPE=Release `
        -DGUIERS_FINE_QUANTUM=ON "-DENGINE_BUILD=$engine" "-DENGINE_SOURCE=$source" *> "$Output/config-$profile.log"
    if ($LASTEXITCODE) { throw "Configuration $profile · $Output/config-$profile.log" }
    & $Toolchain cmake --build "$Output/$profile" --parallel 2 *> "$Output/build-$profile.log"
    if ($LASTEXITCODE) { throw "Compilation $profile · $Output/build-$profile.log" }
}

$env:MPLCONFIGDIR = (New-Item -ItemType Directory -Force "$Output/matplotlib-cache").FullName
foreach ($script in 'qualify_quantum', 'figures_quantum') {
    $path = "scripts/guiers/7d-1/$script.py"
    if ($PythonPackages) {
        $entry = 'import runpy,sys; from pathlib import Path; script,out,packages=sys.argv[1:]; sys.path[:0]=[str(Path(script).parent),packages]; sys.argv=[script,out]; runpy.run_path(script,run_name="__main__")'
        & $Python -B -X utf8 -c $entry $path $Output $PythonPackages
    } else {
        & $Python -B -X utf8 $path $Output
    }
    if ($LASTEXITCODE) { throw "Échec du script $path" }
}
if ((Get-FileHash $core).Hash -ne $trackedCore -or (Get-FileHash $productionGraph).Hash -ne $trackedGraph) {
    throw 'Les sources de production ont changé pendant le rejeu'
}
