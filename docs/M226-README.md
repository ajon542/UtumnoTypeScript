# Utumno M2.26 — Regression Safety Net

## Scope
This patch adds **only** validation tooling and npm scripts. No production gameplay, bot, RNG or simulator code is modified. Existing validators are not replaced or deleted. The provided `package.json` is based on the uploaded November 1 snapshot; if package.json has since changed, merge only the four new npm script entries instead of replacing it.

## Files
- `scripts/compare-simulation-baseline.cjs`: compares extracted simulator outputs, including streaming line-by-line `events.jsonl` comparison; fails on first mismatch with seed/run/depth/tick/kind when available. Compares config, summary, failure diagnostics and three CSV files. Does not load the 729 MiB event file into RAM.
- `scripts/validate-all.cjs`: executes existing validation commands in separate child processes, captures logs and writes `simulation-results/validation-m226/report.json`.
- `package.json`: adds four npm scripts.

## Installation (PowerShell from project root)
Back up package.json if you've edited it since the uploaded snapshot. Extract the patch ZIP **into the Utumno project root**, preserving its directory structure. Do not extract it inside `scripts/`.

```powershell
npm run validate:quick
npm run validate:parity
npm run validate:full
```

The three modes do not change game logic. `quick` runs typecheck, Jest, occupancy, gameplay, level-transition and lifecycle checks. `parity` runs all 12 existing simulation/parity/runtime validators and the source-wiring audit. `full` runs both groups. Some existing validators spawn their own simulations, produce ZIPs, or take significant time. The runner continues after failures so its final report captures all checks. The runner considers a zero exit code a pass; it does not re-interpret each validator's internal claims or prove complete browser parity.

## Baseline comparison
Extract each archive to a separate directory (don't mix baseline outputs):

```powershell
New-Item -ItemType Directory -Force simulation-results/baselines/100,simulation-results/baselines/10 | Out-Null
Expand-Archive -LiteralPath 'simulation-results/m2513-regression.zip' -DestinationPath 'simulation-results/baselines/100' -Force
Expand-Archive -LiteralPath 'simulation-results/m2513-detailed-baseline.zip' -DestinationPath 'simulation-results/baselines/10' -Force
```

If your ZIPs are elsewhere, substitute their actual paths. Do **not** overwrite these baseline directories when generating new simulations.

Run the existing simulator with the exact same parameters, writing to a different output directory. For the detailed 10-run baseline:

```powershell
node scripts/simulate-dungeon.cjs --runs 10 --seed 12345 --max-ticks 6000 --max-depth 30 --strategy health-aware --recover-below 60 --resume-at 90 --clear-target 80 --detailed-runs 10 --failure-tail-events 3000 --out simulation-results/m226-candidate-10
node scripts/compare-simulation-baseline.cjs --baseline simulation-results/baselines/10 --candidate simulation-results/m226-candidate-10 --out simulation-results/m226-compare-10.json
```

For the 100-run baseline (run only when needed):

```powershell
node scripts/simulate-dungeon.cjs --runs 100 --seed 12345 --max-ticks 6000 --max-depth 30 --strategy health-aware --recover-below 60 --resume-at 90 --clear-target 80 --detailed-runs 0 --failure-tail-events 3000 --out simulation-results/m226-candidate-100
node scripts/compare-simulation-baseline.cjs --baseline simulation-results/baselines/100 --candidate simulation-results/m226-candidate-100 --out simulation-results/m226-compare-100.json
```

Or include already-produced candidate folders in the full runner:

```powershell
node scripts/validate-all.cjs full --baseline-100 simulation-results/baselines/100 --candidate-100 simulation-results/m226-candidate-100 --baseline-10 simulation-results/baselines/10 --candidate-10 simulation-results/m226-candidate-10
```

### Interpretation
- This comparator is **strict**. It compares every recorded JSON event line and all CSV lines exactly, and compares JSON files structurally (ignoring only object key ordering). Report/diagnostic changes may therefore cause a failure even if gameplay is unchanged; inspect the named file before classifying it as a gameplay regression.
- The 100-run baseline has no detailed events; it still compares the other outputs and its empty `events.jsonl`.
- The 10-run baseline contains detailed events and is the better first-divergence diagnostic.
- Full event parity does not prove full browser-game parity. Existing validators have explicit scoped limitations.
- Same seed alone is insufficient; preserve code revision and all simulation settings.
- The comparator reads extracted directories, **not ZIPs directly**. It never modifies the baseline files.
- Disk space: a new detailed run may produce another ~729 MiB uncompressed event file.

## Baseline revisions
- Original 100-run gameplay: `15f550c74dfed529252f1f95a1f8abd21a703652`
- Detailed writer fix / tag: `21b25f2` / `m2513-pre-refactor-baseline`

## Testing performed when patch was built
- `node --check` on both new scripts.
- Comparator smoke test: identical fixture => PASS; one changed JSONL event => FAIL with first record.
- Not run here: full Jest/typecheck/parity suite on your Windows development environment; run `npm run validate:quick` first.
