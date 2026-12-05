param(
    [switch]$ArchivesSeules,
    [int]$PortWeb = 3000,
    [int]$PortApi = 3001,
    [string]$Runner = 'build-graphe-10e-1/runner-final/irritator-runner.exe'
)

$ErrorActionPreference = 'Stop'
& "$PSScriptRoot/atelier-7d-2-ui.ps1" -AtelierReflexif -ArchivesSeules:$ArchivesSeules `
    -PortWeb $PortWeb -PortApi $PortApi -RunnerHistorique $Runner
