param(
    [switch]$Verifier,
    [switch]$Arreter,
    [switch]$Redemarrer,
    [switch]$SansNavigateur,
    [ValidateRange(1024, 65535)][int]$PortWeb = 4420,
    [ValidateRange(1024, 65535)][int]$PortApi = 4421,
    [string]$Runner,
    [string]$Node
)

& "$PSScriptRoot/atelier-11d-1.ps1" -Increment 11g-2 @PSBoundParameters
