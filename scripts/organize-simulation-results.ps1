# Run once from any directory: powershell -ExecutionPolicy Bypass -File .\scripts\organize-simulation-results.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$results = Join-Path $root 'simulation-results'
$baselines = Join-Path $results 'baselines'
$current = Join-Path $results 'current'
New-Item -ItemType Directory -Force -Path $baselines, $current | Out-Null

function Move-IfSafe([string]$name, [string]$destination) {
    $source = Join-Path $results $name
    $target = Join-Path $destination $name
    if (-not (Test-Path -LiteralPath $source)) { Write-Host "SKIP (missing): $name"; return }
    if (Test-Path -LiteralPath $target) { throw "Target exists, refusing overwrite: $target" }
    Move-Item -LiteralPath $source -Destination $target
    Write-Host "MOVED: $name"
}

Move-IfSafe 'm2513-detailed-baseline' $baselines
Move-IfSafe 'm2513-detailed-baseline.zip' $baselines
Move-IfSafe 'm2513-regression.zip' $baselines
Move-IfSafe 'm2272-reproduction' $current
Move-IfSafe 'm2272-comparison.json' $current

# Existing baselines/ content is intentionally left untouched.
# Keep the validation-m226/report.json file and remove successful-run logs only.
$reportDir = Join-Path $results 'validation-m226'
$report = Join-Path $reportDir 'report.json'
if (Test-Path -LiteralPath $report) {
    $data = Get-Content -LiteralPath $report -Raw | ConvertFrom-Json
    if ($data.status -eq 'PASS') {
        Get-ChildItem -LiteralPath $reportDir -Filter '*.log' -File | Remove-Item -Force
    }
}
Write-Host 'Organization complete. Existing baselines/ files were not modified.'
