param(
    [Parameter(Mandatory)][string]$Python,
    [string]$Output = 'build-graphe-7d-1',
    [string]$Toolchain = 'build-graphe-7a-final/toolchain.cmd'
)
$ErrorActionPreference = 'Stop'
$trackedCore = (Get-FileHash lib/include/irritator/core.hpp).Hash
$p0 = 'build-graphe-8c-2/runner/irritator-runner.exe'
$p1 = 'build-qss7-v5/t1/runner/irritator-runner.exe'
$p0Engine = (Resolve-Path build-graphe-7a-final/engine).Path
$p1Engine = (Resolve-Path build-qss7-v5/t1/engine).Path
$p1Source = (Resolve-Path build-qss7-v5/t1/source).Path
$candidate = Get-Content -Raw scripts/qss7/qss7-v5-evidence.json | ConvertFrom-Json
if ((Get-FileHash "$p1Source/lib/include/irritator/core.hpp").Hash -ne $candidate.coreSha256) {
    throw 'Le core de P1 diffère du témoin QSS-7 v5'
}

$env:IRRITATOR_SPATIAL_NATIVE_OBSERVATION = '1'
$env:IRRITATOR_GUIERS_7A_BIS = '1'
foreach ($profile in 'p0', 'p1') {
    $runner = if ($profile -eq 'p0') { $p0 } else { $p1 }
    $history = "$Output/historique/$profile"
    New-Item -ItemType Directory -Force $history | Out-Null
    foreach ($mode in 'pure', 'logistic') {
        foreach ($step in '1', '0.1') {
            $source = "build-graphe-7a-bis/campaign/$mode-qrho-0.001/grid-$step/request.json"
            $launch = @{
                FilePath = (Resolve-Path $runner).Path
                ArgumentList = '--graph-generic'
                WindowStyle = 'Hidden'
                PassThru = $true
                Wait = $true
                RedirectStandardInput = $source
                RedirectStandardOutput = "$history/$mode-$step.json"
                RedirectStandardError = "$history/$mode-$step.stderr"
            }
            $process = Start-Process @launch
            if ($process.ExitCode -ne 0) { throw "Échec du rejeu historique $profile $mode $step" }
        }
    }
}

& $Toolchain cmake -S scripts/guiers/7d-1 -B "$Output/p0" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DENGINE_BUILD=$p0Engine"
if ($LASTEXITCODE) { throw 'Configuration P0' }
& $Toolchain cmake -S scripts/guiers/7d-1 -B "$Output/p1" -G Ninja -DCMAKE_BUILD_TYPE=Release "-DENGINE_BUILD=$p1Engine" "-DENGINE_SOURCE=$p1Source"
if ($LASTEXITCODE) { throw 'Configuration P1' }
foreach ($profile in 'p0', 'p1') {
    & $Toolchain cmake --build "$Output/$profile" --parallel 2
    if ($LASTEXITCODE) { throw "Compilation $profile" }
}
$arguments = @(
    $Output, '--profiles', 'p0', "$Output/p0/guiers-reaction.exe", $p0, 'build-graphe-7a-final/native',
    '--profiles', 'p1', "$Output/p1/guiers-reaction.exe", $p1, 'build-qss7-v5/t1/native'
)
& $Python -B scripts/guiers/7d-1/qualify.py @arguments
if ($LASTEXITCODE) { throw 'Exécution du banc 7D.1' }
& $Python -B scripts/guiers/7d-1/figures.py $Output
if ($LASTEXITCODE) { throw 'Graphiques 7D.1' }
if ((Get-FileHash lib/include/irritator/core.hpp).Hash -ne $trackedCore) {
    throw 'Modification du core de production pendant le banc'
}
