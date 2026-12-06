param(
    [switch]$Verifier,
    [switch]$ArchivesSeules,
    [switch]$SansNavigateur,
    [switch]$Developpement,
    [switch]$SansSigParDefaut,
    [ValidateRange(1024, 65535)][int]$PortWeb = 4420,
    [ValidateRange(1024, 65535)][int]$PortApi = 4421,
    [string]$Runner,
    [string]$Node
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/../..").Path
$delivery = Join-Path $root 'build-atelier-11b'
if (!$Runner) {
    foreach ($relative in @('build-atelier-11b/runner', 'build-atelier-11a/runner', 'build-graphe-10f-r-1/runner')) {
        $directory = Join-Path $root $relative
        $Runner = Join-Path $directory 'irritator-runner.exe'
        if ((Test-Path -LiteralPath $Runner -PathType Leaf) -and
            (Test-Path -LiteralPath "$directory/graph6d/graph-6d-gain-observation/Weighted.pirt" -PathType Leaf)) { break }
    }
}

if (!$SansSigParDefaut) {
    $package = Join-Path $root 'web/apps/frontend/public/geography/guiers-sig-villages-presentation-corrige.json'
    $expected = 'b0489757f85cd47d66b3b1b6d1fd63554d0a8151c2d8dfd6f5a08b89c7757f9e'
    if (!(Test-Path -LiteralPath $package -PathType Leaf) -or (Get-FileHash -LiteralPath $package).Hash -ne $expected) {
        Write-Warning 'Paquet SIG de présentation manquant ou altéré. Les simulations et les archives restent accessibles.'
    } else {
        Write-Host "Paquet SIG de présentation vérifié ($expected)."
    }
}

$previous = [Environment]::GetEnvironmentVariable('GUIERS_11B_DISABLE_DEFAULT_SIG')
try {
    $env:GUIERS_11B_DISABLE_DEFAULT_SIG = if ($SansSigParDefaut) { '1' } else { '0' }
    & "$PSScriptRoot/atelier-stable.ps1" -Verifier:$Verifier -ArchivesSeules:$ArchivesSeules `
        -SansNavigateur:$SansNavigateur -Production:(!$Developpement) -CarteAuDemarrage -PortWeb $PortWeb -PortApi $PortApi `
        -Runner $Runner -Node $Node -RepertoireSessions (Join-Path $delivery 'sessions')
} finally {
    [Environment]::SetEnvironmentVariable('GUIERS_11B_DISABLE_DEFAULT_SIG', $previous)
}
