# M2.27 documentation organization. Run from the Utumno repository root.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$target = Join-Path $root 'docs\milestones'
New-Item -ItemType Directory -Path $target -Force | Out-Null
$files = @(Get-ChildItem -LiteralPath $root -File | Where-Object {
    $_.Name -match '^README-M\d+(?:\.\d+)*\.(?:txt|md)$' -or
    $_.Name -match '^M\d+(?:\.\d+)*-README\.(?:txt|md)$'
} | Sort-Object Name)
$conflicts = @()
foreach ($file in $files) {
    $dest = Join-Path $target $file.Name
    if (Test-Path -LiteralPath $dest) {
        $a = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash
        $b = (Get-FileHash -LiteralPath $dest -Algorithm SHA256).Hash
        if ($a -ne $b) { $conflicts += $file.Name }
    }
}
if ($conflicts.Count -gt 0) {
    throw "Migration stopped: destination contains different content for: $($conflicts -join ', '). No files moved."
}
foreach ($file in $files) {
    $dest = Join-Path $target $file.Name
    if (Test-Path -LiteralPath $dest) {
        Remove-Item -LiteralPath $file.FullName
        Write-Host "Already migrated (identical): $($file.Name)"
    } else {
        Move-Item -LiteralPath $file.FullName -Destination $dest
        Write-Host "Moved: $($file.Name) -> docs/milestones/"
    }
}
Write-Host "Documentation migration complete. $($files.Count) root milestone README file(s) processed."
Write-Host 'Main root README.txt was preserved.'
