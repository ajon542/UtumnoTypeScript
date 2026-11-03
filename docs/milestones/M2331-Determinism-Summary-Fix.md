# M2.33.1 — Simulation determinism validation fix

## Root cause
`validate-simulation.cjs` compared `summary.json` byte-for-byte between seeded runs.
The simulator includes `results.elapsedSeconds`, a wall-clock measurement that can
differ even when all seeded gameplay traces are identical.

## Change
The validator now compares parsed `summary.json` while excluding **only**
`results.elapsedSeconds`. All other summary fields must still match.
`runs.csv`, `depths.csv`, `events.jsonl`, and `config.json` continue to require
byte-identical SHA-256 hashes.

This is a validation-only change. No game rules, simulation behavior, or RNG
are modified.

## Verification
`node scripts/validate-simulation.cjs`
`npm run validate:full`

Expected: determinism validator 24/24 and full suite 20/20, provided
there are no additional unrelated failures.
