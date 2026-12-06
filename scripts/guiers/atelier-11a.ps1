param(
    [switch]$Verifier,
    [switch]$ArchivesSeules,
    [switch]$SansNavigateur,
    [switch]$Developpement,
    [ValidateRange(1024, 65535)][int]$PortWeb = 4400,
    [ValidateRange(1024, 65535)][int]$PortApi = 4401,
    [string]$Runner,
    [string]$Node
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/../..").Path
if (!$Runner) {
    $Runner = Join-Path $root 'build-atelier-11a/runner/irritator-runner.exe'
    $model = Join-Path (Split-Path -Parent $Runner) 'graph6d/graph-6d-gain-observation/Weighted.pirt'
    if (!(Test-Path -LiteralPath $Runner -PathType Leaf) -or !(Test-Path -LiteralPath $model -PathType Leaf)) {
        $Runner = Join-Path $root 'build-graphe-10f-r-1/runner/irritator-runner.exe'
    }
}
& "$PSScriptRoot/atelier-stable.ps1" -Verifier:$Verifier -ArchivesSeules:$ArchivesSeules `
    -SansNavigateur:$SansNavigateur -Production:(!$Developpement) -PortWeb $PortWeb -PortApi $PortApi `
    -Runner $Runner -Node $Node -RepertoireSessions (Join-Path $root 'build-atelier-11a/sessions')
