param(
    [switch]$Verifier,
    [switch]$ArchivesSeules,
    [switch]$SansNavigateur,
    [switch]$Developpement,
    [ValidateRange(1024, 65535)][int]$PortWeb = 4420,
    [ValidateRange(1024, 65535)][int]$PortApi = 4421,
    [string]$Runner,
    [string]$Node
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/../..").Path
$delivery = Join-Path $root 'build-atelier-11c'
if (!$Runner) { $Runner = Join-Path $delivery 'runner/irritator-runner.exe' }

if (!$ArchivesSeules) {
    if (!(Test-Path -LiteralPath $Runner -PathType Leaf)) {
        throw "Runner 11C absent : $Runner. Compiler le runner ou fournir -Runner."
    }
    $Runner = (Resolve-Path -LiteralPath $Runner).Path
    $probe = '{"schemaVersion":1,"endDay":1,"netCount":0,"trips":[],"ecology":{"reactionVersion":1,"quantumDensity":0.00025,"sampleStepDay":1,"cells":[{"areaKm2":1,"initialBiomassKg":20,"capacityDensityKgKm2":100,"growthPerDay":0.1}],"edges":[],"shares":[]}}'
    $response = $probe | & $Runner --guiers-coupled
    if ($LASTEXITCODE) { throw 'La sonde écologique 11C a été rejetée.' }
    $trace = ($response | ConvertFrom-Json).coupled
    if ($trace.reactionVersion -ne 1 -or $trace.productionTotalKg.Count -ne 2 -or
        [Math]::Abs($trace.productionTotalKg[1] - 1.64809) -gt 0.001) {
        throw 'Runner incompatible avec le bilan de croissance 11C.'
    }
    Write-Host 'Sonde de croissance 11C vérifiée.'
}

& "$PSScriptRoot/atelier-stable.ps1" -Verifier:$Verifier -ArchivesSeules:$ArchivesSeules `
    -SansNavigateur:$SansNavigateur -Production:(!$Developpement) -CarteAuDemarrage -PortWeb $PortWeb -PortApi $PortApi `
    -Runner $Runner -Node $Node -RepertoireSessions (Join-Path $delivery 'sessions')
