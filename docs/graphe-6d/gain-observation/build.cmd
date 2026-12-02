@echo off
setlocal
cd /d "%~dp0..\..\.."
if "%~1"=="" exit /b 2
if "%~2"=="" exit /b 2
if exist "%~2" exit /b 2
if not exist "%~1" exit /b 2
mkdir "%~2" || exit /b 2
call "%~1"
if errorlevel 1 exit /b %errorlevel%
cl /nologo /std:c++20 /Zc:__cplusplus /O2 /MD /DNDEBUG /utf-8 /EHsc /bigobj /wd5030 /Ilib\include /Iexternal\rapidjson\include /Fo"%~2\probe.obj" /Fe"%~2\probe.exe" docs\graphe-6d\gain-observation\probe.cpp build-graphe-6d-obs-fix\baseline-engine\lib\irritators-0.1.lib /link shell32.lib advapi32.lib ole32.lib
