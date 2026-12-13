param(
    [switch]$Verifier,
    [switch]$ArchivesSeules,
    [switch]$SansNavigateur,
    [switch]$Production,
    [switch]$CarteAuDemarrage,
    [ValidateRange(1024, 65535)][int]$PortWeb = 3000,
    [ValidateRange(1024, 65535)][int]$PortApi = 3001,
    [string]$Runner = 'build-graphe-10f-r/runner/irritator-runner.exe',
    [string]$RepertoireSessions,
    [string]$Node,
    [string]$PythonSIG,
    [string]$Page,
    [string]$SignalArret,
    [string]$FichierPret,
    [switch]$ArretApiPropre
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/../..").Path
$web = Join-Path $root 'web'
$front = Join-Path $web 'apps/frontend'
$historicalNode = Join-Path $root 'build-guiers-tools/node.exe'
$tsc = Join-Path $web 'node_modules/typescript/bin/tsc'
$next = Join-Path $front 'node_modules/next/dist/bin/next'
$api = $null
$apiStop = $null
$frontend = $null
$environment = @{}
$settings = @('GUIERS_10F_ARCHIVES_ONLY', 'IRRITATOR_API_URL', 'NEXT_TELEMETRY_DISABLED', 'HOST', 'PORT',
    'IRRITATOR_RUNNER', 'IRRITATOR_SPATIAL_NATIVE_OBSERVATION', 'IRRITATOR_GUIERS_7A_BIS', 'ENGINE_TIMEOUT_MS', 'GUIERS_API_STOP_FILE')
foreach ($name in $settings) { $environment[$name] = [Environment]::GetEnvironmentVariable($name) }

function Confirm-Port([int]$port) {
    $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $port)
    try { $listener.Start() }
    catch {
        $owner = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
        throw "Port local $port indisponible (PID : $($owner.OwningProcess)). $($_.Exception.Message)"
    }
    finally { $listener.Stop() }
}

function Wait-Http([string]$url, [Diagnostics.Process]$process, [string]$log, [int]$seconds) {
    $deadline = [Diagnostics.Stopwatch]::StartNew()
    do {
        if ($SignalArret -and (Test-Path -LiteralPath $SignalArret)) { throw 'Arrêt demandé pendant le démarrage.' }
        if ($process.HasExited) { throw "Service arrêté ($($process.ExitCode)). Voir $log" }
        try {
            return Invoke-RestMethod -Uri $url -TimeoutSec 5 -ErrorAction Stop
        } catch {
            if ($_.Exception.Response -and $url.EndsWith('/status')) {
                throw "Sonde moteur rejetée : $($_.ErrorDetails.Message). Voir $log"
            }
        }
        Start-Sleep -Milliseconds 200
    } while ($deadline.Elapsed.TotalSeconds -lt $seconds)
    throw "Service indisponible à $url. Voir $log"
}

function Stop-OwnedProcess([Diagnostics.Process]$process) {
    if (!$process) { return }
    try {
        if (!$process.HasExited) {
            if ($PSVersionTable.PSVersion.Major -ge 7) { $process.Kill($true) }
            else { & taskkill.exe /PID $process.Id /T /F | Out-Null }
            $process.WaitForExit()
        }
    } finally { $process.Dispose() }
}

Push-Location $root
try {
    if (!$ArchivesSeules -and $PortApi -eq $PortWeb) { throw 'Les ports Web et API doivent être distincts.' }
    if (!$Verifier) {
        Confirm-Port $PortWeb
        if (!$ArchivesSeules) { Confirm-Port $PortApi }
    }

    if (!$Node) {
        $Node = (Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1).Source
        if ((!$Node -or (& $Node --version) -notmatch '^v24\.') -and (Test-Path -LiteralPath $historicalNode)) { $Node = $historicalNode }
    }
    if (!$Node -or (& $Node --version) -notmatch '^v24\.') { throw 'Node 24 est requis. Indiquer -Node <node.exe>.' }
    $Node = (Get-Command $Node -CommandType Application).Source
    Write-Host "Node : $(& $Node --version) ($Node)"
    if ($PythonSIG) {
        & $PythonSIG -B -c 'import sys, shapefile, pyproj, shapely; print(sys.version)'
        if ($LASTEXITCODE) { throw 'Python SIG ou ses bibliothèques sont indisponibles.' }
    }
    foreach ($dependency in @($next, "$front/node_modules/plotly.js-basic-dist-min/plotly-basic.min.js")) {
        if (!(Test-Path -LiteralPath $dependency -PathType Leaf)) { throw "Dépendance frontend absente : $dependency. Exécuter npm ci dans $front." }
    }
    if (!$ArchivesSeules) {
        if (!(Test-Path -LiteralPath $tsc -PathType Leaf) -or !(Test-Path "$web/node_modules/fastify/package.json")) {
            throw "Dépendances API absentes. Exécuter npm ci dans $web."
        }
        if (!(Test-Path -LiteralPath $Runner -PathType Leaf)) { throw "Runner absent : $Runner. Indiquer -Runner <irritator-runner.exe>." }
        $Runner = (Resolve-Path -LiteralPath $Runner).Path
        $sha = (Get-FileHash -LiteralPath $Runner -Algorithm SHA256).Hash.ToLowerInvariant()
        Write-Host "Runner SHA-256 : $sha ($Runner)"
    }
    & $Node "$PSScriptRoot/verify-stable-assets.mjs" "$front/public"
    if ($LASTEXITCODE) { throw 'Ressources de démonstration indisponibles ou altérées. Voir GUIDE_DEPANNAGE.md.' }

    if ($ArchivesSeules -and $Verifier) { return }
    $sessionBase = if ($RepertoireSessions) { $RepertoireSessions } else { Join-Path $web 'build-graphe-10f-r-sessions' }
    $session = Join-Path $sessionBase ("{0}-{1}-{2}" -f (Get-Date -Format yyyyMMdd-HHmmss), $PortWeb, $PID)
    $null = New-Item -ItemType Directory -Force -Path $session
    # Next.js traces the physical path of its build. Keep the same path at startup,
    # including when a Windows launcher reaches the workspace through a junction.
    $session = & $Node -e "process.stdout.write(require('node:fs').realpathSync.native(process.argv[1]))" $session
    if ($LASTEXITCODE -or !$session) { throw 'Impossible de déterminer le chemin de la session.' }
    Write-Host "Journaux : $session"
    if (!$ArchivesSeules) {
        $probe = Join-Path $session 'sonde-entree.json'
        Copy-Item -LiteralPath (Join-Path $web 'apps/api/src/services/guiers-workshop-probe.json') -Destination $probe
        $nativeProbe = Start-Process -FilePath $Runner -ArgumentList '--guiers-coupled' -WindowStyle Hidden -PassThru `
            -RedirectStandardInput $probe -RedirectStandardOutput "$session/sonde.json" -RedirectStandardError "$session/sonde.stderr"
        try {
            # Windows PowerShell needs an open process handle to read the exit code after the wait.
            $null = $nativeProbe.Handle
            if (!$nativeProbe.WaitForExit(10000)) { throw "Sonde native hors délai. Voir $session/sonde.stderr." }
            if ($nativeProbe.ExitCode -ne 0) { throw "Runner incompatible. Voir $session/sonde.stderr." }
            $trace = (Get-Content -LiteralPath "$session/sonde.json" -Raw | ConvertFrom-Json).nativeSpatialChoice
            if ($trace.anticipation.provenance -ne 'native-simulation-wrapper-guiers-10d-v1' -or
                $null -eq $trace.modelSelection.alpha -or $trace.modelSelection.alpha -ne 0) {
                throw "Runner incompatible avec le superviseur 10D. Voir $session/sonde.json."
            }
        } finally { Stop-OwnedProcess $nativeProbe }
    }
    if ($Verifier) { return }

    $env:GUIERS_10F_ARCHIVES_ONLY = if ($ArchivesSeules) { '1' } else { '0' }
    $env:IRRITATOR_API_URL = "http://127.0.0.1:$PortApi"
    $env:NEXT_TELEMETRY_DISABLED = '1'
    if (!$ArchivesSeules) {
        if ($RepertoireSessions) {
            $null = New-Item -ItemType Junction -Path "$session/node_modules" -Target "$web/node_modules"
        }
        & $Node $tsc -p "$web/apps/api/tsconfig.json" --outDir "$session/api" *> "$session/compilation-api.log"
        if ($LASTEXITCODE) { throw "Échec de l’émission de l’API. Voir $session/compilation-api.log." }
        $env:HOST = '127.0.0.1'
        $env:PORT = "$PortApi"
        $env:IRRITATOR_RUNNER = $Runner
        $env:IRRITATOR_SPATIAL_NATIVE_OBSERVATION = '1'
        $env:IRRITATOR_GUIERS_7A_BIS = '1'
        $env:ENGINE_TIMEOUT_MS = '35000'
        if ($ArretApiPropre) {
            $apiStop = Join-Path $session 'api.stop'
            $env:GUIERS_API_STOP_FILE = $apiStop
        }
        $api = Start-Process -FilePath $Node -ArgumentList ('"{0}"' -f "$session/api/apps/api/src/server.js") -WorkingDirectory $web `
            -WindowStyle Hidden -PassThru -RedirectStandardOutput "$session/api.log" -RedirectStandardError "$session/api.stderr"
        $status = Wait-Http "$env:IRRITATOR_API_URL/api/v2/guiers-atelier/status" $api "$session/api.stderr" 20
        if ($status.runner.sha256 -ne $sha) { throw "Le SHA-256 annoncé par l’API diffère du runner vérifié." }
    }

    $staging = Join-Path $session 'apps/frontend'
    $null = New-Item -ItemType Directory -Path $staging -Force
    foreach ($item in @('app', 'components', 'data', 'lib', 'public', 'scripts', 'types', 'AGENTS.md',
            'package.json', 'next.config.ts', 'tsconfig.json')) {
        Copy-Item -LiteralPath "$front/$item" -Destination $staging -Recurse
    }
    $null = New-Item -ItemType Junction -Path "$staging/node_modules" -Target "$front/node_modules"
    Copy-Item -LiteralPath "$web/packages" -Destination "$session/packages" -Recurse
    Copy-Item -LiteralPath "$web/examples" -Destination "$session/examples" -Recurse
    Push-Location $staging
    $nextMode = 'dev --webpack'
    try {
        & $Node scripts/prepare-assets.mjs
        if ($LASTEXITCODE) { throw 'Échec de la préparation des ressources dans la copie de session.' }
        if ($Production) {
            & $Node node_modules/next/dist/bin/next build --webpack *> "$session/compilation-web.log"
            if ($LASTEXITCODE) { throw "Échec de la compilation frontend. Voir $session/compilation-web.log." }
            $nextMode = 'start'
        }
    } finally { Pop-Location }

    $path = if ($Page) { $Page } elseif ($CarteAuDemarrage) { '/guiers-natif' } else { '/guiers-natif?atelier=1' }
    $url = "http://127.0.0.1:$PortWeb$path"
    $frontend = Start-Process -FilePath $Node -ArgumentList "node_modules/next/dist/bin/next $nextMode --hostname 127.0.0.1 --port $PortWeb" `
        -WorkingDirectory $staging -WindowStyle Hidden -PassThru -RedirectStandardOutput "$session/web.log" -RedirectStandardError "$session/web.stderr"
    $null = Wait-Http $url $frontend "$session/web.stderr" 100
    if ($FichierPret) {
        @{ web = $url; api = $env:IRRITATOR_API_URL; journaux = $session } | ConvertTo-Json |
            Set-Content -LiteralPath $FichierPret -Encoding utf8
    }
    Write-Host "Atelier prêt : $url"
    if (!$SansNavigateur) { Start-Process $url }
    while ((!$SignalArret -or !(Test-Path -LiteralPath $SignalArret)) -and !$frontend.WaitForExit(500)) {
        if ($api -and $api.HasExited) { throw "API arrêtée. Voir $session/api.stderr." }
    }
    if ($frontend.HasExited -and $frontend.ExitCode) { throw "Frontend arrêté. Voir $session/web.stderr." }
} finally {
    try { Stop-OwnedProcess $frontend }
    finally {
        try {
            if ($apiStop -and $api -and !$api.HasExited) {
                $null = New-Item -ItemType File -Path $apiStop -Force
                $null = $api.WaitForExit(15000)
            }
            Stop-OwnedProcess $api
        }
        finally {
            foreach ($name in $settings) { [Environment]::SetEnvironmentVariable($name, $environment[$name]) }
            Pop-Location
        }
    }
}
