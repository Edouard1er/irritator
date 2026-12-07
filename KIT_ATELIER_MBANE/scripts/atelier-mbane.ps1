param(
    [ValidateSet('Demarrer','Arreter','Redemarrer','Verifier')][string]$Action = 'Demarrer',
    [string]$Racine = (Resolve-Path "$PSScriptRoot/../..").Path,
    [int]$PortWeb = 4430,
    [int]$PortApi = 4431
)

$ErrorActionPreference = 'Stop'
$lanceur = Join-Path $Racine 'scripts/guiers/atelier-11h-1.ps1'
$dossier = Join-Path $Racine 'build-atelier-11h-1/mbane-donnees'
$configuration = @{
    PortWeb = $PortWeb
    PortApi = $PortApi
    SansNavigateur = $true
}
if ($Action -ne 'Demarrer') { $configuration[$Action] = $true }
$precedent = $env:GUIERS_EXPERIMENTS_DIR
try {
    $null = New-Item -Path $dossier -ItemType Directory -Force
    $env:GUIERS_EXPERIMENTS_DIR = $dossier
    & $lanceur @configuration
} finally {
    $env:GUIERS_EXPERIMENTS_DIR = $precedent
}
