# Utumno development handoff

This file records the code contained in the patch, not proof of installation or successful validation on the user's machine. The checked-out Git tree is authoritative. Update this file after applying subsequent milestones, and record local validation results separately from development-environment results.

## Current milestone — M2.39.53a (door foundations)

- Expected prior baseline: `utumno(20261127-041148).zip` plus `Utumno-M2.39.52de-device-economy-rebased.patch` (52c → combined 52d/52e).
- M2.39.52de: monster device effects, natural device loot, alchemist trade, identification and recharge; 52 of 86 device kinds functional. See `docs/milestones/M2.39.52d-device-monster-effects.md` and `docs/milestones/M2.39.52e-device-economy.md`.
- M2.39.53a: ordinary closed/open door terrain, collision, visibility, player opening/closing, path planning, provisional visuals and headless validation. No natural placement yet. See `docs/milestones/M2.39.53a-door-foundations.md`.
- Acceptance: `npm run validate:doors`, then `npm run validate:gameplay` (61 registered checks); full project and rendered browser acceptance not performed during patch preparation.

## Next milestones

1. M2.39.53b: deterministic natural door placement at valid corridor/room chokepoints; protect stair approaches and connectivity. Integrate original monster door flags and action costs; update headless export and survival bot routing before enabling closed doors in normal generation.
2. M2.39.53c: original door/terrain-related detection, destruction and magical effects, after auditing applicable source effects. No manual digging or tunnelling.
3. Revisit remaining device and consumable capabilities once terrain support is stable; validate progression, then polish.

## Standing decisions

Preserve original monster stats/spawn rules and shared energy/action economy. Keep eight-way movement, dungeon permadeath and the unidentified consumable discovery loop. Keep four existing town shops. Doors are wanted; manual digging, tunnelling, picks and shovels are excluded. Preserve existing seed determinism and avoid unrelated balance changes.
