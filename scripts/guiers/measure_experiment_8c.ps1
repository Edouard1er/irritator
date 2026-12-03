param(
    [Parameter(Mandatory=$true)][string]$Runner,
    [Parameter(Mandatory=$true)][string]$Campaign,
    [string[]]$Scenarios = @('reference', 'S2', 'repeated')
)

$executable = (Resolve-Path -LiteralPath $Runner).Path
$directory = (Resolve-Path -LiteralPath $Campaign).Path
$measures = foreach ($scenario in $Scenarios) {
    $inputFile = Join-Path $directory "$scenario-native-request.json"
    $startInfo = [System.Diagnostics.ProcessStartInfo]::new($executable, '--guiers-coupled')
    $startInfo.UseShellExecute = $false
    $startInfo.CreateNoWindow = $true
    $startInfo.RedirectStandardInput = $true
    $startInfo.RedirectStandardOutput = $true
    $startInfo.RedirectStandardError = $true
    $child = [System.Diagnostics.Process]::Start($startInfo)
    try {
        $stdout = $child.StandardOutput.ReadToEndAsync()
        $stderr = $child.StandardError.ReadToEndAsync()
        $child.StandardInput.Write([System.IO.File]::ReadAllText($inputFile))
        $child.StandardInput.Close()
        $peak = 0L
        while (!$child.WaitForExit(2)) {
            $child.Refresh()
            try { $peak = [Math]::Max($peak, $child.PeakWorkingSet64) }
            catch [System.InvalidOperationException] { break }
        }
        $child.WaitForExit()
        $result = $stdout.GetAwaiter().GetResult()
        if ($child.ExitCode -ne 0) { throw "$result $($stderr.GetAwaiter().GetResult())" }
        [pscustomobject]@{
            scenario = $scenario
            sampledPeakWorkingSetBytes = $peak
            bytes = [System.Text.Encoding]::UTF8.GetByteCount($result)
        }
    } finally {
        $child.Dispose()
    }
}
$measures | ConvertTo-Json | Set-Content -Encoding utf8 -LiteralPath (Join-Path $directory 'memory.json')
$measures
