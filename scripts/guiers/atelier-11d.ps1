param(
    [switch]$Verifier,
    [switch]$Arreter,
    [switch]$Redemarrer,
    [switch]$SansNavigateur,
    [ValidateRange(1024, 65535)][int]$PortWeb = 4420,
    [ValidateRange(1024, 65535)][int]$PortApi = 4421,
    [string]$Runner,
    [string]$Node,
    [string]$SessionInterne
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/../..").Path
$delivery = Join-Path $root 'build-atelier-11d'
$sessions = Join-Path $delivery 'sessions'
$null = New-Item -ItemType Directory -Force -Path $sessions
$reference = Join-Path $sessions "port-$PortWeb.json"
$page = '/guiers-natif?campagne=1'

function Get-Session {
    if (!(Test-Path -LiteralPath $reference)) { return }
    $entry = Get-Content -LiteralPath $reference -Raw | ConvertFrom-Json
    $process = Get-Process -Id $entry.pid -ErrorAction SilentlyContinue
    if ($process -and $process.StartTime.ToUniversalTime().Ticks.ToString() -eq $entry.started) { return $entry }
}

function Stop-Session {
    $entry = Get-Session
    if (!$entry) { return }
    $stopFile = Join-Path $sessions "$($entry.session).stop"
    $null = New-Item -ItemType File -Force -Path $stopFile
    Wait-Process -Id $entry.pid -Timeout 45 -ErrorAction SilentlyContinue
    if (Get-Session) { throw "Arrêt en cours. Voir $($entry.log)." }
}

if ($Arreter -or $Redemarrer) { Stop-Session }
if ($Arreter) { return }
if (!$Runner) { $Runner = Join-Path $delivery 'runner/irritator-runner.exe' }
$Runner = (Resolve-Path -LiteralPath $Runner).Path
if (!$Node) {
    $candidate = (Get-Command node.exe -ErrorAction SilentlyContinue).Source
    $Node = if ($candidate -and (& $candidate --version) -match '^v24\.') { $candidate }
        else { Join-Path $root 'build-guiers-tools/node.exe' }
}
$Node = (Get-Command $Node -CommandType Application).Source

if ($Verifier) {
    & $Node "$PSScriptRoot/verifier-11d.mjs" $Runner
    if ($LASTEXITCODE) { throw 'Le runner ne satisfait pas la sonde de campagne 11D.' }
    & "$PSScriptRoot/atelier-stable.ps1" -Verifier -SansNavigateur -PortWeb $PortWeb -PortApi $PortApi `
        -Runner $Runner -Node $Node -RepertoireSessions $sessions
    return
}

if ($SessionInterne) {
    if ($SessionInterne -notmatch '^11d-\d{8}-\d{6}-[0-9a-f]{8}$') { throw 'Identifiant de session invalide.' }
    & "$PSScriptRoot/atelier-stable.ps1" -Production -SansNavigateur -PortWeb $PortWeb -PortApi $PortApi `
        -Runner $Runner -Node $Node -Page $page -RepertoireSessions $sessions `
        -SignalArret (Join-Path $sessions "$SessionInterne.stop") -FichierPret (Join-Path $sessions "$SessionInterne.ready.json")
    return
}

$entry = Get-Session
if ($entry) { throw "Atelier 11D déjà démarré. Utilisez -Redemarrer. Journal $($entry.log)." }
$sessionId = '11d-{0}-{1}' -f (Get-Date -Format yyyyMMdd-HHmmss), ([Guid]::NewGuid().ToString('N').Substring(0, 8))
$log = Join-Path $sessions "$sessionId.log"
$stderr = Join-Path $sessions "$sessionId.stderr"
$yes = Join-Path $sessions "$sessionId.ready.json"
$shell = (Get-Process -Id $PID).Path
$arguments = "-NoProfile -File `"$PSCommandPath`" -SessionInterne $sessionId -PortWeb $PortWeb -PortApi $PortApi -Runner `"$Runner`" -Node `"$Node`""
$worker = Start-Process -FilePath $shell -ArgumentList $arguments -WorkingDirectory $root -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput $log -RedirectStandardError $stderr
@{ pid = $worker.Id; started = $worker.StartTime.ToUniversalTime().Ticks.ToString(); session = $sessionId; log = $log } |
    ConvertTo-Json | Set-Content -LiteralPath $reference -Encoding utf8

$elapsed = [Diagnostics.Stopwatch]::StartNew()
do {
    if ($worker.HasExited) { throw "Démarrage arrêté. Voir $log et $stderr." }
    if ($elapsed.Elapsed.TotalSeconds -gt 240) { throw "Démarrage hors délai. Voir $log et $stderr." }
    Start-Sleep -Milliseconds 400
} until (Test-Path -LiteralPath $yes)

$ready = Get-Content -LiteralPath $yes -Raw | ConvertFrom-Json
$health = Invoke-RestMethod -TimeoutSec 10 -Uri "$($ready.api)/api/v1/health"
if ($health.status -ne 'ok' -or !$health.runner.available) { throw 'Le statut de disponibilité du moteur est invalide.' }
if ((Invoke-WebRequest -UseBasicParsing -TimeoutSec 10 -Uri $ready.web).StatusCode -ne 200) { throw 'Le frontend est indisponible.' }
& $Node "$PSScriptRoot/verifier-11d.mjs" $Runner $ready.api "$($ready.journaux)/campagne-temoin.json"
if ($LASTEXITCODE) { throw "La campagne native témoin a échoué. Voir $($ready.journaux)." }
Write-Host "Web : $($ready.web)"
Write-Host "API : $($ready.api)"
Write-Host "Journaux : $($ready.journaux)"
Write-Host "Arrêt : ./scripts/guiers/atelier-11d.ps1 -Arreter -PortWeb $PortWeb"
Write-Host "Redémarrage : ./scripts/guiers/atelier-11d.ps1 -Redemarrer -PortWeb $PortWeb -PortApi $PortApi"
if (!$SansNavigateur) { Start-Process $ready.web }
