# M2.31B — Dungeon Content Orchestration

## Scope
- Add a renderer-independent coordinator with explicit monster and chest phases.
- Route `Game`'s monster/chest population through the coordinator.
- Preserve the existing renderer initialization between phases.
- Keep town monster skipping, monster/chest generation implementations, room iteration, and RNG call order unchanged.
- Add unit tests for town handling, phase delegation, array identity and ordering.

## Boundaries
The coordinator does **not** generate dungeon geometry, roll content, render entities, or modify the headless simulator. Existing monster and chest systems still own their own rules and entities. This is an incremental architectural boundary, not a completed unification of browser and headless population.

## Verification
Run `npm run typecheck` and `npm test` after applying. Hold `npm run validate:full` and the 10-run detailed baseline until the entire M2.31 batch is complete.
