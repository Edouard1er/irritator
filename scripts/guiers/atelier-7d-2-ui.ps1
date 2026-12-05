param(
    [switch]$ArchivesSeules,
    [switch]$AtelierReflexif,
    [int]$PortWeb = 3000,
    [int]$PortApi = 3001,
    [string]$RunnerHistorique = 'build-graphe-8c-2/runner/irritator-runner.exe'
)

$ErrorActionPreference = 'Stop'
$racine = (Resolve-Path "$PSScriptRoot/../..").Path
$web = Join-Path $racine 'web'
$frontend = Join-Path $web 'apps/frontend'
$preuve = Join-Path $racine $(if ($AtelierReflexif) { 'build-graphe-10f' } else { 'build-graphe-7d-2-ui' })
$sortieApi = if ($AtelierReflexif) { 'build-graphe-10f-api' } else { 'build-guiers-7d-2-ui-api' }
$compilation = Join-Path $web $sortieApi
$nodeLocal = Join-Path $racine 'build-guiers-tools/node.exe'
$nodeAtelier = if (Test-Path $nodeLocal) { $nodeLocal } else { (Get-Command node -CommandType Application).Source }
if ((& $nodeAtelier --version) -notmatch '^v24\.') { throw 'Node 24 est nécessaire à la recette Guiers.' }
$sources = Test-Path "$racine/build-graphe-7d-2-f/lac-raffine/qualification.json"

Push-Location $racine
$api = $null
try {
    if ((!$AtelierReflexif -and $sources) -or !$ArchivesSeules) {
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
    if ($AtelierReflexif) {
        $env:GUIERS_10F_ARCHIVES_ONLY = if ($ArchivesSeules) { '1' } else { '0' }
        & $nodeAtelier scripts/guiers/prepare-10f-archives.mjs
        if ($LASTEXITCODE) { throw 'Échec de la préparation des cartes historiques.' }
    }
    if (!$ArchivesSeules) {
        $env:IRRITATOR_RUNNER = (Resolve-Path $RunnerHistorique).Path
        $env:IRRITATOR_SPATIAL_NATIVE_OBSERVATION = '1'
        $env:IRRITATOR_GUIERS_7A_BIS = '1'
        if ($AtelierReflexif) { $env:ENGINE_TIMEOUT_MS = '35000' }
        $null = New-Item -ItemType Directory -Force $preuve
        $api = Start-Process -WindowStyle Hidden -PassThru -FilePath $nodeAtelier -WorkingDirectory $web `
            -ArgumentList "$sortieApi/apps/api/src/server.js" `
            -RedirectStandardOutput "$preuve/atelier-api.log" -RedirectStandardError "$preuve/atelier-api.stderr"
        if ($AtelierReflexif) {
            $sha = (Get-FileHash -LiteralPath $env:IRRITATOR_RUNNER -Algorithm SHA256).Hash
            $statut = $null
            for ($i = 0; $i -lt 25 -and !$statut -and !$api.HasExited; $i++) {
                try {
                    $statut = Invoke-RestMethod "$env:IRRITATOR_API_URL/api/v2/guiers-atelier/status" -TimeoutSec 5
                } catch {
                    if ($_.Exception.Response) { throw "Le runner a échoué à la vérification 10D. $($_.ErrorDetails.Message)" }
                    Start-Sleep -Milliseconds 200
                }
            }
            if ($statut.runner.sha256 -ne $sha) { throw "Binaire 10D non confirmé par l’API. Vérifier le port et $preuve/atelier-api.stderr." }
            Write-Host "Runner 10D vérifié : $env:IRRITATOR_RUNNER ($sha)"
        }
    }
    Set-Location $frontend
    & $nodeAtelier scripts/prepare-assets.mjs
    if ($LASTEXITCODE) { throw 'Échec de la préparation des ressources Web.' }
    $parcours = if ($AtelierReflexif) { '/guiers-natif?atelier=1' } else { '/guiers-natif' }
    Write-Host "Atelier local sur http://127.0.0.1:$PortWeb$parcours"
    & $nodeAtelier node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port $PortWeb
    if ($LASTEXITCODE) { throw 'Échec du lancement du site Web.' }
} finally {
    if ($api -and !$api.HasExited) { Stop-Process -Id $api.Id }
    Pop-Location
}
