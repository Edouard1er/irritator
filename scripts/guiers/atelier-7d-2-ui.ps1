param(
    [switch]$ArchivesSeules,
    [int]$PortWeb = 3000,
    [int]$PortApi = 3001,
    [string]$RunnerHistorique = 'build-graphe-8c-2/runner/irritator-runner.exe'
)

$ErrorActionPreference = 'Stop'
$racine = (Resolve-Path "$PSScriptRoot/../..").Path
$web = Join-Path $racine 'web'
$frontend = Join-Path $web 'apps/frontend'
$preuve = Join-Path $racine 'build-graphe-7d-2-ui'
$compilation = Join-Path $web 'build-guiers-7d-2-ui-api'
$nodeLocal = Join-Path $racine 'build-guiers-tools/node.exe'
$nodeAtelier = if (Test-Path $nodeLocal) { $nodeLocal } else { (Get-Command node -CommandType Application).Source }
if ((& $nodeAtelier --version) -notmatch '^v24\.') { throw 'Node 24 est nécessaire à la recette Guiers.' }
$sources = Test-Path "$racine/build-graphe-7d-2-f/lac-raffine/qualification.json"

Push-Location $racine
$api = $null
try {
    if ($sources -or !$ArchivesSeules) {
        & $nodeAtelier "$web/node_modules/typescript/bin/tsc" -p "$web/apps/api/tsconfig.json" --outDir $compilation
        if ($LASTEXITCODE) { throw 'Échec de la compilation TypeScript.' }
    }
    if ($sources) {
        & $nodeAtelier scripts/guiers/prepare-7d-2-ui.mjs
        if ($LASTEXITCODE) { throw 'Échec de la préparation du catalogue.' }
    } else {
        Write-Host 'Archive source absente. Les paquets préparés restent accessibles depuis les ressources locales ou par import.'
    }
    $env:IRRITATOR_API_URL = "http://127.0.0.1:$PortApi"
    $env:HOST = '127.0.0.1'
    $env:PORT = "$PortApi"
    $env:NODE_ENV = 'development'
    $env:NEXT_TELEMETRY_DISABLED = '1'
    if (!$ArchivesSeules) {
        $env:IRRITATOR_RUNNER = (Resolve-Path $RunnerHistorique).Path
        $env:IRRITATOR_SPATIAL_NATIVE_OBSERVATION = '1'
        $env:IRRITATOR_GUIERS_7A_BIS = '1'
        $null = New-Item -ItemType Directory -Force $preuve
        $api = Start-Process -WindowStyle Hidden -PassThru -FilePath $nodeAtelier -WorkingDirectory $web `
            -ArgumentList 'build-guiers-7d-2-ui-api/apps/api/src/server.js' `
            -RedirectStandardOutput "$preuve/atelier-api.log" -RedirectStandardError "$preuve/atelier-api.stderr"
    }
    Set-Location $frontend
    & $nodeAtelier scripts/prepare-assets.mjs
    if ($LASTEXITCODE) { throw 'Échec de la préparation des ressources Web.' }
    Write-Host "Atelier local sur http://127.0.0.1:$PortWeb/guiers-natif"
    & $nodeAtelier node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port $PortWeb
    if ($LASTEXITCODE) { throw 'Échec du lancement du site Web.' }
} finally {
    if ($api -and !$api.HasExited) { Stop-Process -Id $api.Id }
    Pop-Location
}
