$ErrorActionPreference = 'Stop'
if (!(Get-Command node.exe -ErrorAction SilentlyContinue)) { throw 'Node.js 24.x requis, voir README.md' }
& node.exe (Join-Path $PSScriptRoot 'mbane/services.mjs') stop
if ($LASTEXITCODE) { throw "Echec de stop Mbane ($LASTEXITCODE)." }
