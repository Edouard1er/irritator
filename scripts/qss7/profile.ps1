param([string]$Proof = 'build-qss7-v4')
$ErrorActionPreference = 'Stop'
$toolchain = 'build-graphe-7a-final/toolchain.cmd'
$out = (New-Item -ItemType Directory -Force "$Proof/profile").FullName
$variants = @('p0', 'p1', 'p2-e0', 'p2-e3')
foreach ($variant in $variants) {
    $build = if ($variant -eq 'p1') {'build-qss7-v3'} else {"$Proof/$variant"}
    $source = "$build/source/lib/include"
    $dest = (New-Item -ItemType Directory -Force "$out/$variant").FullName
    $overlay = (New-Item -ItemType Directory -Force "$dest/include").FullName
    New-Item -ItemType Directory -Force "$overlay/irritator" | Out-Null
    Copy-Item -Force -Recurse "$source/irritator/*" "$overlay/irritator"
    node scripts/qss7/profile-stage.mjs "$source/irritator/core.hpp" "$overlay/irritator/core.hpp"
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
    $opts = @('/nologo','/MD','/std:c++20','/utf-8','/EHsc','/bigobj','/Zc:__cplusplus','/wd5030','/O2','/Ob2','/DNDEBUG')
    & $toolchain cl @opts /c "/I$overlay" /Iexternal/fmt/include /Iexternal/rapidjson/include `
        "/I$build/engine/lib/include" "$build/source/lib/src/simulation.cpp" "/Fo:$dest/simulation.obj" *> "$dest/compile.log"
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
    $objs = @('main','graph6d','graph6d-config','graph-generic') | ForEach-Object {
        "$build/runner/CMakeFiles/irritator-runner.dir/$_.cpp.obj"
    }
    & $toolchain link /nologo /machine:x64 /INCREMENTAL:NO /subsystem:console "/OUT:$dest/irritator-runner.exe" `
        "$dest/simulation.obj" @objs "$build/runner/irritator-native-wrapper.lib" `
        "$build/engine/lib/irritators-0.1.lib" kernel32.lib user32.lib gdi32.lib winspool.lib shell32.lib `
        ole32.lib oleaut32.lib uuid.lib comdlg32.lib advapi32.lib *> "$dest/link.log"
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
    New-Item -ItemType Directory -Force "$dest/graph6d" | Out-Null
    Copy-Item -Force -Recurse "$build/runner/graph6d/*" "$dest/graph6d"
}
node scripts/qss7/profile-runs.mjs $Proof
exit $LASTEXITCODE
