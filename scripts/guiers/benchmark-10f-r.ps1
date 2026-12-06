param(
    [Parameter(Mandatory)][string]$Runner,
    [Parameter(Mandatory)][string]$Entrees,
    [Parameter(Mandatory)][string]$Sortie,
    [ValidateRange(1, 100)][int]$Repetitions = 5
)

$ErrorActionPreference = 'Stop'
$runnerPath = (Resolve-Path -LiteralPath $Runner).Path
$requests = Get-ChildItem -LiteralPath $Entrees -Filter '*-requete.json' -File |
    Where-Object Name -in @('C-decale-M1-M2-requete.json', 'E-simultane-alpha-0-requete.json', 'E-simultane-alpha-0.5-requete.json')
if (@($requests).Count -ne 3) { throw 'Les trois requêtes historiques sont requises.' }
if (Test-Path -LiteralPath $Sortie) { throw "Dossier de benchmark déjà présent : $Sortie" }
$destination = (New-Item -ItemType Directory -Path $Sortie).FullName
$sha = (Get-FileHash -LiteralPath $runnerPath).Hash.ToLowerInvariant()
$journal = Join-Path $destination 'mesures.jsonl'

foreach ($request in $requests) {
    $id = $request.BaseName -replace '-requete$', ''
    $inputHash = (Get-FileHash -LiteralPath $request.FullName).Hash.ToLowerInvariant()
    for ($i = 1; $i -le $Repetitions; $i++) {
        $stdout = Join-Path $destination "$id-$i.json"
        $stderr = Join-Path $destination "$id-$i.stderr"
        $watch = [Diagnostics.Stopwatch]::StartNew()
        $process = Start-Process -FilePath $runnerPath -ArgumentList '--guiers-coupled' -WorkingDirectory (Get-Location).Path `
            -RedirectStandardInput $request.FullName -RedirectStandardOutput $stdout -RedirectStandardError $stderr -WindowStyle Hidden -PassThru
        $peak = 0L
        $timedOut = $false
        try {
            while (!$process.WaitForExit(100)) {
                $process.Refresh()
                try { $peak = [Math]::Max($peak, $process.PeakWorkingSet64) } catch [InvalidOperationException] {}
                if ($watch.Elapsed.TotalSeconds -ge 120) {
                    $timedOut = $true
                    $process.Kill()
                    break
                }
            }
            $process.WaitForExit()
            $wallMs = $watch.Elapsed.TotalMilliseconds
            $exit = $process.ExitCode
        } finally {
            if (!$process.HasExited) { $process.Kill() }
            $process.Dispose()
        }
        $native = if ($exit -eq 0) { Get-Content -LiteralPath $stdout -Raw -Encoding utf8 | ConvertFrom-Json }
        $record = [ordered]@{
            id = $id; repetition = $i; runnerSha256 = $sha; requestSha256 = $inputHash
            exit = $exit; diagnosticTimeout = $timedOut; wallMs = $wallMs; peakWorkingSetSampleBytes = $peak
            nativeMs = $native.nativeMs; underBudget = $exit -eq 0 -and $null -ne $native.nativeMs -and $native.nativeMs -lt 30000
            initializationMs = $native.initializationMs; globalInitializationMs = $native.globalInitializationMs
            economicConstructionMs = $native.economicConstructionMs; physicalGraphConstructionMs = $native.physicalGraphConstructionMs
            loopMs = $native.simulationLoopMs; executionMs = $native.executionMs; protocolCollectionMs = $native.protocolCollectionMs
            nativeSteps = $native.nativeSteps; maximumDateSteps = $native.maximumDateSteps
        }
        $line = ConvertTo-Json -InputObject $record -Compress
        Add-Content -LiteralPath $journal -Value $line -Encoding UTF8
        Write-Output $line
    }
}
