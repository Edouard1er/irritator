param(
    [string]$Output = 'build-graphe-10a',
    [ValidateSet('10a', '10b')][string]$Increment = '10a'
)

$ErrorActionPreference = 'Stop'
$directory = (Resolve-Path -LiteralPath $Output).Path
$runner = Join-Path $directory 'runner/irritator-runner.exe'
$ids = if ($Increment -eq '10b') {
    foreach ($mode in @('fixe', 'adaptatif')) {
        foreach ($model in @('M1', 'M2')) { "P2-$mode-$model-h2-mixed" }
    }
} else {
    foreach ($model in @('M0', 'M1')) {
        foreach ($programSet in @('repeated', 'mixed')) { "P2-fixe-$model-h2-$programSet" }
    }
}
$samples = foreach ($id in $ids) {
    $request = Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $directory "lac-$Increment/$id-requete.json")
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
        if (-not $process.Start()) { throw "Démarrage impossible pour $id" }
        $stdout = $process.StandardOutput.ReadToEndAsync()
        $stderr = $process.StandardError.ReadToEndAsync()
        $process.StandardInput.Write($request)
        $process.StandardInput.Close()
        $peak = 0L
        while (-not $process.WaitForExit(20)) {
            $process.Refresh()
            try { $peak = [Math]::Max($peak, $process.PeakWorkingSet64) }
            catch [System.InvalidOperationException] {
                if (-not $process.HasExited) { throw }
            }
        }
        if ($process.ExitCode -ne 0 -or $peak -eq 0) { throw "$id : $($stderr.Result)" }
        $result = $stdout.Result | ConvertFrom-Json
        [pscustomobject]@{ id = $id; peakWorkingSetBytes = $peak; experiments = $result.nativeSpatialChoice.anticipation.experiments }
    }
    finally { $process.Dispose() }
}
ConvertTo-Json -InputObject @($samples) | Set-Content -Encoding utf8 -LiteralPath (Join-Path $directory 'memoire-processus.json')
