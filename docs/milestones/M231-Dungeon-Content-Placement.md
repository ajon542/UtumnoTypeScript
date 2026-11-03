# M2.31 — Dungeon Content Placement Boundary

## Scope
- Extract monster placement attempt loop and chest row-major candidate enumeration from their orchestration classes into a pure coordinate-level placement module.
- Preserve monster spawn attempts, x/y random draw ordering, tile rejection order, and placement failure behavior.
- Preserve chest spawn probability draws, row-major candidate ordering, random index selection and renderer lifecycle.
- No changes to monster type selection, monster counts, chest rewards, player rules, or AI.

## Architectural rationale
MonsterSpawner now coordinates room counts, monster selection and entity creation. TreasureChestSystem coordinates spawning, reward granting and renderer lifecycle. The shared placement module owns spatial eligibility only. It does not import entities or rendering and does not mutate the dungeon.

## Validation
Run `npm run typecheck`, `npm test`, `npm run validate:full`, then the 10-run M2.25.13 baseline comparison once. The complete detailed baseline is required to establish equivalence; this patch alone is not certified.
