# M2.36 — Original monster generation and movement fidelity

## Implemented
- Source-derived original monster rarity, armour class, awareness and random-movement flags for all 13 opt-in monsters from `dat/r_info.txt`.
- Weighted depth-dependent monster selection (older shallow species remain possible on deeper floors).
- Fractional speed scheduling so speed 100 and 110 no longer collapse to the same integer interval.
- Original RAND_25 and RAND_50 flags applied during pursuit; NEVER_MOVE retained.
- Monster level and player defence influence hit probability; existing damage reduction remains in place.
- Tests for source data, spawn eligibility, deterministic selection, speed and legacy isolation.

## Fidelity limitations
- Monster allocation weights and hit chance are explicitly **adaptations**, not the original allocation table or melee accuracy formula.
- Awareness values are recorded but are not yet used to replace the current detection-range behavior.
- Group spawning, summoning, spells and full original combat mechanics remain future work.
- Temporary rat sprites and approved label styling are unchanged.
- Browser and headless share the modified MonsterSystem, Monster and MonsterSpawnSelection modules; run full validation on the user's local checkout.

## Suggested verification
`npm run typecheck; npm test; npm run validate:full`

Opt-in: `?originalMonsters=1` (browser), `--original-monsters 1` (simulator).
