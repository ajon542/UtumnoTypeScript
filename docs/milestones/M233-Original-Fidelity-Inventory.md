# M2.33 — Original-fidelity inventory (no gameplay changes)

## Purpose
Establish a reproducible, source-grounded reference before adjusting combat, monsters, equipment, or shops. **Do not apply the earlier M2.33 Starter Economy Experiment patch.** This is a replacement milestone.

## Original evidence
- User-provided `original-utumno(2).zip`, README: Matt Craighead's Utumno v1.0a6 (Angband-derived). The reference file stores SHA-256 checksums of `dat/r_info.txt` and `dat/k_info.txt`.
- `dat/r_info.txt`: monster `N` (name), `W` (level), `I` (speed, HP dice), `B` (attack), `F` (flags). Records are **data definitions**, not a complete account of spawn selection or combat execution.
- `dat/k_info.txt`: item `N` (name), `W` (level and value), `P` (combat properties). An item kind is not a generated item instance or guaranteed shop stock.
- To establish actual behavior, trace `src/melee1.cpp`, `src/melee2.cpp`, `src/store.cpp`, `src/object.cpp`, `src/xtra1.cpp` and generation code. No formulas are claimed from data fields alone.

## Findings and priorities
1. **First implementation patch: early-depth monster selection + attacks.** Trace original spawn weighting and attack effects, then implement a *small selected subset* with deterministic tests and headless/browser parity. Avoid simply making current Rat/Goblin/Orc stronger.
2. **Combat math:** document hit, damage, speed and armor behavior from original functions; distinguish faithful mechanics from deliberate real-time adaptation.
3. **Equipment and economy:** trace generated items, stock selection, price, buying and selling. Do not remove Mithril Sword merely to fix early power until the underlying economy is understood.
4. **Simulation:** compare depth-specific deaths, damage, encounters and inventory progression after each intentional gameplay patch. Exact byte-for-byte event equality is for behavior-preserving refactors only.

## Run
`node scripts/audit-original-fidelity.cjs --out simulation-results/validation/m233-original-fidelity.json`

This report inventories reference facts and current content definitions. It is **not** a gameplay parity certification and **does not change any gameplay code**. The original archive itself is not redistributed in this patch.

## Patch acceptance criteria
- Audit command succeeds and writes JSON.
- `npm run validate:full` remains at 20/20 (this patch does not modify the existing orchestrator).
- Existing detailed simulation baseline remains applicable because no production or simulator code is changed; no new 10-run baseline is needed.
