param(
    [switch]$Verifier,
    [switch]$Arreter,
    [switch]$Redemarrer,
    [switch]$SansNavigateur,
    [ValidateRange(1024, 65535)][int]$PortWeb = 4420,
    [ValidateRange(1024, 65535)][int]$PortApi = 4421,
    [string]$Runner,
    [string]$Node,
    [string]$SessionInterne,
    [ValidateSet('11d1', '11e')][string]$Increment = '11d1'
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/../..").Path
$delivery = Join-Path $root $(if ($Increment -eq '11e') { 'build-atelier-11e' } else { 'build-atelier-11d-1' })
$entryPoint = if ($Increment -eq '11e') { 'atelier-11e.ps1' } else { 'atelier-11d-1.ps1' }
$verifyScript = if ($Increment -eq '11e') { 'verifier-11e.mjs' } else { 'verifier-11d-1.mjs' }
$sessions = Join-Path $delivery 'sessions'
$null = New-Item -ItemType Directory -Force -Path $sessions
$reference = Join-Path $sessions "port-$PortWeb.json"
$page = if ($Increment -eq '11e') { '/guiers-natif?pression=1' } else { '/guiers-natif?campagne=1' }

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
    $elapsed = [Diagnostics.Stopwatch]::StartNew()
    while (Get-Session) {
        if ($elapsed.Elapsed.TotalSeconds -ge 45) { throw "Arrêt en cours. Voir $($entry.log)." }
        Start-Sleep -Milliseconds 250
    }
}

if ($Arreter -or $Redemarrer) { Stop-Session }
if ($Arreter) { return }
if (!$Runner) { $Runner = Join-Path $delivery 'runner-livraison/irritator-runner.exe' }
$Runner = (Resolve-Path -LiteralPath $Runner).Path
if (!$Node) {
    $candidate = (Get-Command node.exe -ErrorAction SilentlyContinue).Source
    $Node = if ($candidate -and (& $candidate --version) -match '^v24\.') { $candidate }
        else { Join-Path $root 'build-guiers-tools/node.exe' }
}
$Node = (Get-Command $Node -CommandType Application).Source

# The larger local profile is applied only by the verifier and the owned
# service process. The runner must install its OS process-memory budget.
function Set-AtelierBudget {
    $temporary = Join-Path $delivery 'temp'
    $null = New-Item -ItemType Directory -Force -Path $temporary
    $env:TEMP = $temporary
    $env:TMP = $temporary
    $settings = @{
        PROCESS_MEMORY_BYTES = '805306368'; REQUEST_BYTES = '4194304'; NATIVE_BYTES = '16777216'
        RESPONSE_BYTES = '167772160'; OBSERVATION_VALUES = '5000000'; TIMEOUT_MS = '180000'
        NAVIGATION_MODELS = '300000'; NAVIGATION_STAGES = '285000'; BOATS = '1100'
        NETS = '4000'; OPERATIONS = '12000'; CONTRIBUTIONS = '12000'; PREPARED_BOATS = '1500'
        PREPARED_CYCLES = '12000'; PREPARED_EQUIPMENT = '4000'; PREVIEW_COUNT = '4'; ECOLOGY_END_DAY = '30'
    }
    foreach ($name in $settings.Keys) {
        $variable = "GUIERS_$name"
        if (![Environment]::GetEnvironmentVariable($variable, 'Process')) {
            [Environment]::SetEnvironmentVariable($variable, $settings[$name], 'Process')
        }
    }
    $env:ENGINE_MAX_CONCURRENT = '1'
}

if ($Verifier) {
    Set-AtelierBudget
    & $Node "$PSScriptRoot/$verifyScript" $Runner
    if ($LASTEXITCODE) { throw "Le runner ne satisfait pas la sonde de campagne $Increment." }
    & "$PSScriptRoot/atelier-stable.ps1" -Verifier -SansNavigateur -PortWeb $PortWeb -PortApi $PortApi `
        -Runner $Runner -Node $Node -RepertoireSessions $sessions
    return
}

if ($SessionInterne) {
    if ($SessionInterne -notmatch "^$Increment-\d{8}-\d{6}-[0-9a-f]{8}$") { throw 'Identifiant de session invalide.' }
    Set-AtelierBudget
    & "$PSScriptRoot/atelier-stable.ps1" -Production -SansNavigateur -PortWeb $PortWeb -PortApi $PortApi `
        -Runner $Runner -Node $Node -Page $page -RepertoireSessions $sessions `
        -SignalArret (Join-Path $sessions "$SessionInterne.stop") -FichierPret (Join-Path $sessions "$SessionInterne.ready.json")
    return
}

$entry = Get-Session
if ($entry) { throw "Atelier $Increment déjà démarré. Utilisez -Redemarrer. Journal $($entry.log)." }
$sessionId = '{0}-{1}-{2}' -f $Increment, (Get-Date -Format yyyyMMdd-HHmmss), ([Guid]::NewGuid().ToString('N').Substring(0, 8))
$log = Join-Path $sessions "$sessionId.log"
$stderr = Join-Path $sessions "$sessionId.stderr"
$yes = Join-Path $sessions "$sessionId.ready.json"
$shell = (Get-Process -Id $PID).Path
$arguments = "-NoProfile -File `"$PSCommandPath`" -Increment $Increment -SessionInterne $sessionId -PortWeb $PortWeb -PortApi $PortApi -Runner `"$Runner`" -Node `"$Node`""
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
& $Node "$PSScriptRoot/$verifyScript" $Runner $ready.api "$($ready.journaux)/campagne-temoin.json"
if ($LASTEXITCODE) { throw "La campagne native témoin a échoué. Voir $($ready.journaux)." }
Write-Host "Web : $($ready.web)"
Write-Host "API : $($ready.api)"
Write-Host "Session : $sessionId"
Write-Host "Journaux : $($ready.journaux)"
Write-Host "Arrêt : ./scripts/guiers/$entryPoint -Arreter -PortWeb $PortWeb"
Write-Host "Redémarrage : ./scripts/guiers/$entryPoint -Redemarrer -PortWeb $PortWeb -PortApi $PortApi"
if (!$SansNavigateur) { Start-Process $ready.web }
