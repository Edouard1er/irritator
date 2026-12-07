param(
    [Parameter(Mandatory)][string]$Python,
    [string]$SitePackages
)

$ErrorActionPreference = 'Stop'
$previous = $env:PYTHONPATH
Push-Location (Join-Path $PSScriptRoot '../..')
try {
    if ($SitePackages) { $env:PYTHONPATH = (Resolve-Path -LiteralPath $SitePackages).Path }
    @'
import platform
import pyproj
import shapefile
import shapely

actual = (platform.python_version(), shapely.__version__, shapely.geos_version_string,
          pyproj.__version__, pyproj.proj_version_str, shapefile.__version__)
expected = ('3.12.16', '2.2.0', '3.14.1', '3.8.0', '9.8.1', '3.1.9')
for label, version, target in zip(('Python', 'Shapely', 'GEOS', 'pyproj', 'PROJ', 'pyshp'), actual, expected):
    print(f'{label} {version} (référence {target})')
raise SystemExit(int(actual != expected))
'@ | & $Python -
    if ($LASTEXITCODE) { throw 'Versions SIG différentes de la référence 11B.' }
    & $Python -m unittest discover -s scripts/guiers -p 'test_*.py' -v
    if ($LASTEXITCODE) { throw 'Échec de la recette SIG.' }
} finally {
    $env:PYTHONPATH = $previous
    Pop-Location
}
