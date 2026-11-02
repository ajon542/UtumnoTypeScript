# M2.27 Documentation organization patch

Extract this ZIP into the Utumno repository root, then run:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\organize-documentation.ps1
```

Check with `git status --short` and `Get-ChildItem docs\milestones`.

Only adds `docs/README.md`, `scripts/organize-documentation.ps1`, and this explanatory file (which may be deleted after reading). No gameplay or validation code changes.

Root `README.txt` is preserved. Root milestone notes are moved, not rewritten. Existing `docs/M226-README.md` stays where it is; migration only targets root milestone notes. A future documentation-only pass can standardize historical notes and add genuine ADRs without mislabeling milestone records.
