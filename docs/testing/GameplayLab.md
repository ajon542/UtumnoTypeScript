# Utumno Gameplay Lab — engineering charter

Goal: make a real, interactive, rendered game environment that can be driven by a human, scenario script, or bot, with repeatable evidence of gameplay correctness. This is not a separate mock game, a replacement for original balance, or a claim of novelty. Use proven testing techniques and combine them into one coherent game-specific environment. Keep the four-week feature-parity sprint moving; automate each new mechanic rather than postponing gameplay for a test framework rewrite.

## Architecture and deliverable gates

| Layer | Design | Status |
| --- | --- | --- |
| Original rule oracle | Source-backed tables and independently calculated expected outcomes; fixtures identify source revision and rule | Existing, expand with each feature |
| Headless gameplay | Existing real Game, fixed clock, Arena and keyboard-driven scenario runner | Existing, extend coverage |
| Unified scenario contract | Versioned seed, initial setup, input sequence, checkpoints, expected state/events, tick budget; stable identifiers | Proposed |
| Rendered browser driver | Playwright Chromium uses real Webpack/PixiJS game, actual keyboard and mouse; fixed viewport/DPR; optional test-only step clock and read-only state bridge | Proposed |
| Evidence capture | Screenshot checkpoints, screenshot diffs, frame sequences, browser console/errors, input trace, final state and browser trace on failure | Proposed |
| Reproduction | Replay input traces from initial seed, verify ordered checkpoints; deterministic hashes of canonical gameplay state; no false claim of exact save-state restoration | Proposed |
| Lab dashboard | Select scenarios, run/replay, observe rendered game, pause/step, inspect state, view assertion and image diffs; later compare two Git revisions side by side | Proposed |
| CI | One command, machine-readable manifest, failure bundle and nonzero exit status; fast feature checks and scheduled expanded runs | Initial existing runner extension in M2.39.52 |

## Scenario example: ranged combat

Start the existing Arena scenario with an ordinary bow and 40 arrows. Dispatch F then Escape; assert ammunition unchanged. Dispatch F and real mouse direction; assert quiver decreases by one and a projectile appears and moves. Capture deterministic frames at known ticks. Check a hit or miss against an explicit controlled RNG setup, assert HP/XP, action cooldown and item conservation. Repeat against a wall and recover a surviving arrow. Record inputs, seed, logs, state checkpoints and selected rendered frames. The browser test exercises the actual production UI path; setup and read-only observation are test-only, never shortcuts for the action under test. God mode is permitted only when explicitly testing an Arena scenario.

## Non-negotiable safeguards

- No changes to original combat values, monster behaviour, probabilities or prices just to improve automation outcomes.
- Test hooks isolated from release runtime; no hidden game information for normal bots. Browser test setup may arrange known state, with explicit assertions and provenance.
- Seed and clock determinism must be demonstrated, not assumed; verify same input trace twice and compare canonical state, then compare headless with browser. Visual baselines reviewed, not auto-approved when a test fails. Screenshot tolerances explicit, not silently loosened.
- Capture only the useful frames by default; full video/traces opt-in or on failure. Browser timings and GPU rasterization differ; separate gameplay-state correctness from pixel fidelity.
- Track unimplemented capabilities, unsupported effects and outstanding acceptance checks explicitly. A green suite does not imply original parity or fun.

## Implementation order

1. Add unified report, discover validators (this milestone), then a small Playwright real-browser smoke scenario. Document local browser dependencies.
2. Define deterministic scenario schema and browser input/checkpoint adapter; port ranged acceptance, then every newly implemented gameplay system. Verify the test fails for a deliberately incorrect assertion before trusting it.
3. Add screenshots, reproducible failure bundles and replay; compare equivalent headless/browser state. Cover shops, inventory, combat, depth transitions, lighting, devices and death.
4. Build the interactive Lab UI using the same scenario runner and trace format; add compare/replay tools and CI tiers as needed. Prefer evidence quality over decorative dashboards.

Manual acceptance remains for subjective game feel, accessibility, and visual judgement; routine numerical and interaction checks should migrate into the lab. All proposed layers above are future work, not claims of implementation.
