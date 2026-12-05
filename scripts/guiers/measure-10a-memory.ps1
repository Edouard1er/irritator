param(
    [string]$Output = 'build-graphe-10a',
    [ValidateSet('10a', '10b', '10c', '10d')][string]$Increment = '10a'
)

$ErrorActionPreference = 'Stop'
$directory = (Resolve-Path -LiteralPath $Output).Path
$runner = Join-Path $directory 'runner/irritator-runner.exe'
$ids = if ($Increment -eq '10d') {
    'adaptatif', 'M0-fixe', 'M1-fixe', 'M2-fixe'
} elseif ($Increment -eq '10c') {
    'A-P2-M1-persistance', 'B-decale-M1', 'B-simultane-M2', 'C-simultane-M1-M2', 'E-simultane-alpha-0.5'
} elseif ($Increment -eq '10b') {
    foreach ($mode in @('fixe', 'adaptatif')) {
        foreach ($model in @('M1', 'M2')) { "P2-$mode-$model-h2-mixed" }
    }
} else {
    foreach ($model in @('M0', 'M1')) {
        foreach ($programSet in @('repeated', 'mixed')) { "P2-fixe-$model-h2-$programSet" }
    }
}
$samples = foreach ($id in $ids) {
    $lake = if ($Increment -in '10c', '10d') { 'lac' } else { "lac-$Increment" }
    $request = Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $directory "$lake/$id-requete.json")
    $process = [System.Diagnostics.Process]::new()
    try {
        $process.StartInfo.FileName = $runner
        $process.StartInfo.Arguments = '--guiers-coupled'
        $process.StartInfo.UseShellExecute = $false
        $process.StartInfo.CreateNoWindow = $true
        $process.StartInfo.RedirectStandardInput = $true
        $process.StartInfo.RedirectStandardOutput = $true
        $process.StartInfo.RedirectStandardError = $true
        $process.StartInfo.StandardInputEncoding = [System.Text.UTF8Encoding]::new($false)
        $elapsed = [System.Diagnostics.Stopwatch]::StartNew()
        if (-not $process.Start()) { throw "Démarrage impossible pour $id" }
        $stdout = $process.StandardOutput.ReadToEndAsync()
        $stderr = $process.StandardError.ReadToEndAsync()
        $process.StandardInput.Write($request)
        $process.StandardInput.Close()
        $peak = 0L
        while (-not $process.WaitForExit(20)) {
            if ($Increment -eq '10d' -and $elapsed.ElapsedMilliseconds -ge 30000) {
                $process.Kill()
                throw "$id dépasse le budget de 30 s"
            }
            $process.Refresh()
            try { $peak = [Math]::Max($peak, $process.PeakWorkingSet64) }
            catch [System.InvalidOperationException] {
                if (-not $process.HasExited) { throw }
            }
        }
        $elapsed.Stop()
        if ($process.ExitCode -ne 0 -or $peak -eq 0) { throw "$id : $($stderr.Result)" }
        if ($Increment -in '10c', '10d' -and $peak -gt 1GB) { throw "$id dépasse le budget résident de 1 Gio" }
        if ($Increment -eq '10d' -and $elapsed.ElapsedMilliseconds -gt 30000) { throw "$id dépasse le budget de 30 s" }
        $result = $stdout.Result | ConvertFrom-Json
        [pscustomobject]@{ id = $id; peakWorkingSetBytes = $peak; experiments = $result.nativeSpatialChoice.anticipation.experiments
            nativeMs = $result.nativeMs; wallMs = $elapsed.Elapsed.TotalMilliseconds }
    }
    finally { $process.Dispose() }
}
$json = ConvertTo-Json -InputObject @($samples)
[IO.File]::WriteAllText((Join-Path $directory 'memoire-processus.json'), $json, [Text.UTF8Encoding]::new($false))
