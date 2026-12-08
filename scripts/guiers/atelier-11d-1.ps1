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
    [ValidateSet('11d1', '11e', '11f', '11g', '11g-1', '11g-2', '11h', '11h-1', 'mbane')][string]$Increment = '11d1'
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/../..").Path
$suffix = if ($Increment -eq '11d1') { '11d-1' } else { $Increment }
$delivery = Join-Path $root "build-atelier-$suffix"
$entryPoint = "atelier-$suffix.ps1"
$verifyScript = "verifier-$suffix.mjs"
$sessions = Join-Path $delivery 'sessions'
$null = New-Item -ItemType Directory -Force -Path $sessions
$reference = Join-Path $sessions "port-$PortWeb.json"
$multiresolution = $Increment -in @('11h', '11h-1', 'mbane')
$interactive = $multiresolution -or $Increment -in @('11g', '11g-1', '11g-2')
$page = switch ($Increment) {
    'mbane' { '/guiers-natif/atelier-mbane?demo=atelier' }
    '11h-1' { '/guiers-natif?resolution=H-250#comparaison' }
    '11h' { '/guiers-natif?resolution=H-500' }
    '11g-2' { '/guiers-natif?interactive=1' }
    '11g' { '/guiers-natif?interactive=1' }
    '11g-1' { '/guiers-natif?interactive=1' }
    '11f' { '/guiers-natif/experiences' }
    '11e' { '/guiers-natif?pression=1' }
    '11d1' { '/guiers-natif?campagne=1' }
}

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
if (!$Runner) {
    $Runner = if ($Increment -eq 'mbane') { Join-Path $root 'build-atelier-mbane/correctif-02/runner-02f/irritator-runner.exe' }
        elseif ($Increment -eq '11h-1') { Join-Path $delivery 'runner-final/irritator-runner.exe' }
        else { Join-Path $delivery 'runner-livraison/irritator-runner.exe' }
}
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
    if ($Increment -eq '11f' -or $interactive) {
        $settings.PROCESS_MEMORY_BYTES = '1610612736'
        $settings.NATIVE_BYTES = '33554432'
        $settings.NAVIGATION_MODELS = '900000'
        $settings.NAVIGATION_STAGES = '850000'
        $settings.PREVIEW_BYTES = '67108864'
        if (!$env:GUIERS_EXPERIMENTS_DIR) { $env:GUIERS_EXPERIMENTS_DIR = Join-Path $root '.guiers-experiments' }
        $env:GUIERS_BUILD_COMMIT = (& git -C $root rev-parse HEAD)
        if ($LASTEXITCODE) { Remove-Item Env:GUIERS_BUILD_COMMIT -ErrorAction SilentlyContinue }
        $dirty = & git -C $root status --porcelain --untracked-files=normal 2>$null
        if (!$LASTEXITCODE) { $env:GUIERS_BUILD_DIRTY = if ($dirty) { '1' } else { '0' } }
        $env:GUIERS_CONTRACTS_SHA256 = & $Node "$PSScriptRoot/fingerprint-11f.mjs" (Join-Path $root 'web/packages/contracts')
        $cache = Join-Path (Split-Path $Runner) 'CMakeCache.txt'
        if (Test-Path -LiteralPath $cache) {
            $buildType = (Get-Content -LiteralPath $cache | Select-String '^CMAKE_BUILD_TYPE:STRING=(.*)').Matches.Groups[1].Value
            $compilerFile = Get-ChildItem -LiteralPath (Join-Path (Split-Path $Runner) 'CMakeFiles') -Recurse -Filter CMakeCXXCompiler.cmake |
                Select-Object -First 1
            if ($compilerFile) {
                $compiler = (Get-Content -LiteralPath $compilerFile.FullName | Select-String '^set\(CMAKE_CXX_COMPILER_VERSION "([^"]+)"\)').Matches.Groups[1].Value
                $env:GUIERS_BUILD_ENVIRONMENT = "CMake $buildType / C++ $compiler"
            }
        }
    }
    if ($interactive) {
        $env:GUIERS_INTERACTIVE_LOCAL = '1'
        $env:GUIERS_INTERACTIVE_WEB_ORIGIN = "http://127.0.0.1:$PortWeb"
    }
    if ($multiresolution) {
        if (!$env:GUIERS_REFERENTIALS_DIR) {
            $env:GUIERS_REFERENTIALS_DIR = Join-Path $root 'build-atelier-11h/referentiels'
        }
        $env:GUIERS_HISTORICAL_MAP = Join-Path $root 'web/apps/frontend/public/geography/guiers-native-parts.geojson'
        $settings.CONTRIBUTIONS = '120000'
        $settings.OBSERVATION_VALUES = '8000000'
        $settings.PHYSICAL_STEPS = '20000000'
        $settings.END_DAY = '365'
        $settings.ECOLOGY_END_DAY = '365'
    }
    if ($Increment -in @('11h-1', 'mbane')) {
        $env:GUIERS_11H1_FINE_ARCHIVE = '1'
        $settings.PHYSICAL_STEPS = '100000000'
    }
    if ($Increment -eq 'mbane' -and !$env:GUIERS_MBANE_REFERENCE_DIR) {
        $env:GUIERS_MBANE_REFERENCE_DIR = Join-Path $root 'build-atelier-mbane/correctif-02/scenarios'
    }
    if ($Increment -eq 'mbane' -and !$env:GUIERS_MBANE_03_REFERENCE_DIR) {
        $env:GUIERS_MBANE_03_REFERENCE_DIR = Join-Path $root 'build-atelier-mbane/correctif-03/scenarios'
    }
    if ($Increment -eq 'mbane' -and !$env:GUIERS_MBANE_05_REFERENCE_DIR) {
        $env:GUIERS_MBANE_05_REFERENCE_DIR = Join-Path $root 'build-atelier-mbane/correctif-05/scenarios'
    }
    if ($Increment -eq 'mbane' -and !$env:GUIERS_MBANE_WORKSHOP_LIBRARY) {
        $env:GUIERS_MBANE_WORKSHOP_LIBRARY = Join-Path $root 'KIT_ATELIER_MBANE/01_SCENARIOS'
    }
    foreach ($name in $settings.Keys) {
        $variable = "GUIERS_$name"
        if (![Environment]::GetEnvironmentVariable($variable, 'Process')) {
            [Environment]::SetEnvironmentVariable($variable, $settings[$name], 'Process')
        }
    }
    if ($Increment -in @('11h-1', 'mbane')) {
        $env:ENGINE_AUTO_CONCURRENT = '1'
    } elseif ($Increment -ne '11g-2' -or !$env:ENGINE_MAX_CONCURRENT) {
        $env:ENGINE_MAX_CONCURRENT = '1'
    }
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
        -SignalArret (Join-Path $sessions "$SessionInterne.stop") -FichierPret (Join-Path $sessions "$SessionInterne.ready.json") `
        -ArretApiPropre:($Increment -eq '11f' -or $interactive)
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
$evidence = "$($ready.journaux)/campagne-temoin.json"
if ($Increment -eq '11f') {
    $previous = Join-Path $sessions "temoin-port-$PortWeb.json"
    if ($Redemarrer -and (Test-Path -LiteralPath $previous)) {
        & $Node "$PSScriptRoot/$verifyScript" $Runner $ready.api $previous reopen
        if (!$LASTEXITCODE) { Copy-Item -LiteralPath $previous -Destination $evidence }
    } else {
        & $Node "$PSScriptRoot/$verifyScript" $Runner $ready.api $evidence
        if (!$LASTEXITCODE) { Copy-Item -LiteralPath $evidence -Destination $previous }
    }
} else { & $Node "$PSScriptRoot/$verifyScript" $Runner $ready.api $evidence }
if ($LASTEXITCODE) { throw "La campagne native témoin a échoué. Voir $($ready.journaux)." }
if ($Increment -eq 'mbane') {
    $witnessDirectory = Join-Path $delivery 'correctif-05/scenarios'
    & $Node "$PSScriptRoot/verifier-mbane-05.mjs" $Runner $ready.api $witnessDirectory (Join-Path $ready.journaux 'api/packages/contracts')
    if ($LASTEXITCODE) { throw "La qualification native 05 a échoué. Voir $witnessDirectory." }
}
Write-Host "Web : $($ready.web)"
Write-Host "API : $($ready.api)"
Write-Host "Session : $sessionId"
Write-Host "Journaux : $($ready.journaux)"
if ($Increment -eq '11f') {
    $witness = Get-Content -LiteralPath $evidence -Raw | ConvertFrom-Json
    $data = if ($env:GUIERS_EXPERIMENTS_DIR) { $env:GUIERS_EXPERIMENTS_DIR } else { Join-Path $root '.guiers-experiments' }
    Write-Host "Données : $data"
    Write-Host "Témoin : $($witness.id) · session d’atelier $($witness.sessionId)"
}
if ($interactive -and !$multiresolution) {
    $witness = Get-Content -LiteralPath $evidence -Raw | ConvertFrom-Json
    Write-Host "Témoin interactif : $($witness.id) · runner SHA-256 $($witness.runnerSha256)"
}
if ($multiresolution) {
    $witness = Get-Content -LiteralPath $evidence -Raw | ConvertFrom-Json
    Write-Host "Témoins natifs : $($witness.runs.id -join ', ') · runner SHA-256 $($witness.runnerSha256)"
}
Write-Host "Arrêt : ./scripts/guiers/$entryPoint -Arreter -PortWeb $PortWeb"
Write-Host "Redémarrage : ./scripts/guiers/$entryPoint -Redemarrer -PortWeb $PortWeb -PortApi $PortApi"
if (!$SansNavigateur) {
    $destination = if ($Increment -in @('11g-1', '11g-2')) { "$($ready.web)&session=$($witness.id)" }
        elseif ($Increment -eq '11h-1') { $ready.web.Replace('#comparaison', "&comparaison=$($witness.runs[0].id)#comparaison") }
        else { $ready.web }
    Start-Process $destination
}
