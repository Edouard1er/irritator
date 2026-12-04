param(
    [string]$Output = 'build-graphe-7d-2/non-regression',
    [string]$Site = 'build-graphe-7d-1/non-regression/site',
    [switch]$LevelsOnly
)
$ErrorActionPreference = 'Stop'
$out = (New-Item -ItemType Directory -Force $Output).FullName
$siteRoot = (Resolve-Path $Site).Path
$node = (Resolve-Path build-guiers-tools/node.exe).Path
$frontend = "$siteRoot/web/apps/frontend"
$env:Path = "$(Split-Path $node);$env:Path"
$env:IRRITATOR_RUNNER = (Resolve-Path build-graphe-8c-2/runner/irritator-runner.exe).Path
$env:IRRITATOR_SPATIAL_NATIVE_OBSERVATION = '1'
$env:IRRITATOR_GUIERS_7A_BIS = '1'
$env:IRRITATOR_GUIERS_8C_REFERENCE = (Resolve-Path build-graphe-8c/guiers).Path
$env:IRRITATOR_GUIERS_SIG_FIXTURE = (Resolve-Path local-sig-guiers/8b-sig-synthetic/native-sig-synthetic.json).Path
$env:FRONTEND_URL = 'http://127.0.0.1:3282'
$env:IRRITATOR_API_URL = 'http://127.0.0.1:3283'
$env:NEXT_PUBLIC_API_URL = $env:IRRITATOR_API_URL
$env:PORT = '3283'
$env:NODE_ENV = 'development'
$label = if ($LevelsOnly) { 'chrome-niveaux' } else { 'chrome-original' }
$env:IRRITATOR_PLAYWRIGHT_REPORT = "$out/$label.json"
$pattern = if ($LevelsOnly) { 'levels-territory\.spec\.ts' } else {
    'guiers-(8b-r|8b-sig|8b-ui|8c-2|coupled|fishing|flux|mobility|native)\.spec\.ts|levels-territory\.spec\.ts'
}
$api = Start-Process -WindowStyle Hidden -PassThru -FilePath $node -WorkingDirectory "$siteRoot/web" `
    -ArgumentList '../build-graphe-8c-2/api/apps/api/src/server.js' `
    -RedirectStandardOutput "$out/$label-api.log" -RedirectStandardError "$out/$label-api.stderr"
try {
    $next = Start-Process -WindowStyle Hidden -PassThru -FilePath $node -WorkingDirectory $frontend `
        -ArgumentList 'node_modules/next/dist/bin/next','dev','--webpack','--hostname','127.0.0.1','--port','3282' `
        -RedirectStandardOutput "$out/$label-next.log" -RedirectStandardError "$out/$label-next.stderr"
    try {
        $ready = $false
        for ($attempt = 0; $attempt -lt 40; $attempt++) {
            try {
                $health = Invoke-RestMethod "$env:IRRITATOR_API_URL/api/v1/health" -TimeoutSec 3
                $null = Invoke-WebRequest "$env:FRONTEND_URL/guiers-natif" -TimeoutSec 15
                if ($health.runner.available) { $ready = $true; break }
            } catch { Start-Sleep -Seconds 1 }
        }
        if (!$ready) { throw 'Les serveurs de recette Chrome ne répondent pas.' }
        Get-ChildItem "$frontend/tests/e2e" -File | Where-Object {$_.Name -match $pattern} | ForEach-Object {
            "$((Get-FileHash -LiteralPath $_.FullName).Hash) tests/e2e/$($_.Name)"
        } | Set-Content "$out/$label-sources.log"
        Push-Location $frontend
        try {
            & $node node_modules/@playwright/test/cli.js test $pattern --output "$out/$label-results" *> "$out/$label.log"
            "$label $LASTEXITCODE" | Add-Content "$out/retours.log"
        } finally { Pop-Location }
    } finally {
        if (!$next.HasExited) { & taskkill.exe /PID $next.Id /T /F | Out-Null }
    }
} finally { if (!$api.HasExited) { Stop-Process -Id $api.Id } }
