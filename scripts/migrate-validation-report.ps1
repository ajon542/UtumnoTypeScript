# One-time migration; never overwrite an existing report directory.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$results = Join-Path $root 'simulation-results'
$old = Join-Path $results 'validation-m226'
$new = Join-Path $results 'validation'
if (-not (Test-Path -LiteralPath $old)) {
    Write-Host 'No legacy validation-m226 directory to migrate.'
    exit 0
}
if (Test-Path -LiteralPath $new) {
    throw 'Both validation-m226 and validation exist. Resolve manually; nothing was overwritten.'
}
Move-Item -LiteralPath $old -Destination $new
Write-Host 'Migrated validation-m226 to validation (report and logs preserved).'
