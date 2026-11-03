# M2.31C — Dungeon Level Lifecycle

## Scope
Extract non-rendering level initialization from `Game.loadLevel` into `DungeonLevelLifecycle`. The existing `DungeonContentOrchestrator` continues to own the two content phases.

## Preserved sequence
1. Game performs transition bookkeeping, cleanup, and clearing.
2. Lifecycle delegates level generation and player positioning.
3. Game updates HUD, stair prompt, and emits the balance entry log.
4. Lifecycle spawns monsters, constructs movement/navigation/monster/visibility systems, updates visibility, reveals town tiles, and optionally applies debug map reveal.
5. Game initializes dungeon/player renderers and the entrance prompt.
6. Game initializes monster renderers, then generates chests.
7. Game creates and updates the camera.

The lifecycle does not introduce random calls, alter placement rules, or change gameplay. Its returned monster array retains identity.

## Validation
Run `npm run typecheck` and `npm test` after applying. If both pass, run `npm run validate:full`. Only after full validation passes, run the established M2.25.13 detailed baseline comparison. Do not commit until equivalence is confirmed.

## Caveat
Prepared against the 2026-11-03 13:01 source ZIP plus M2.31B. Full project dependencies were unavailable in the patch-build environment; TypeScript/Jest execution remains required on the user's machine.
