# Utumno documentation

This directory contains project development records and architecture documentation.

- [Original monster reference](reference/README.md): full source catalogue audit and capability reference.
- [Milestone notes](milestones/): historical release and implementation READMEs, retaining their original filenames and contents.
- `adr/` (when created): architectural decision records describing a decision, context, alternatives, consequences, and status.

The main project entry point remains `README.txt` in the repository root.

## Organizing existing milestone notes

From the repository root, run:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\organize-documentation.ps1
```

This moves root-level `README-M*.txt` / `.md` and `M*-README.txt` / `.md` milestone files into `docs/milestones/` without modifying their content. It checks for destination conflicts before moving anything and can be run again safely.

Existing documentation already under `docs/` is not moved automatically. Existing root `README.txt` is intentionally retained.
