$ErrorActionPreference = 'Stop'
if (!(Get-Command node.exe -ErrorAction SilentlyContinue)) { throw 'Node.js 24.x requis, voir README.md' }
if (!(Get-Command cl.exe -ErrorAction SilentlyContinue) -or !(Get-Command ninja.exe -ErrorAction SilentlyContinue)) {
    $locator = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio/Installer/vswhere.exe'
    if (!(Test-Path $locator)) { throw 'Installer les outils C++ x64 Visual Studio, CMake et Ninja.' }
    $vs = & $locator -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
    if (!$vs) { throw 'Outils C++ x64 de Visual Studio introuvables.' }
    Import-Module (Join-Path $vs 'Common7/Tools/Microsoft.VisualStudio.DevShell.dll')
    Enter-VsDevShell -VsInstallPath $vs -SkipAutomaticLocation -DevCmdArguments '-arch=x64 -host_arch=x64'
}
& node.exe (Join-Path $PSScriptRoot 'mbane/setup.mjs') setup
if ($LASTEXITCODE) { throw "Echec de setup Mbane ($LASTEXITCODE)." }
