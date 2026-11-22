# M2.39.40e2 — faster shared real-time pacing

This is a *pacing-only* adjustment following the 500ms movement playtest.

- **Before:** normal-speed player movement, Broadsword action, and normal-speed monster action each took 500ms.
- **After:** each takes 300ms, using a single `ORIGINAL_ENERGY_STEP_MS = 30` constant.
- 2 blows per round = 150ms/attack; 3 blows per round = 99ms/attack (floor(100/3) energy).
- Visual player and monster movement tweens automatically inherit the same action intervals.
- Stair use still consumes one action (300ms); generating the next floor remains instantaneous.
- Original speed-to-energy table, player/monster speed values, monster stats and spawning are unchanged.
- Original-mode regeneration runs on the same faster world clock; this preserves approximate regeneration **per action**, not absolute real-world seconds. Status-effect real-time durations remain a separate fidelity audit.
- Legacy mode remains on its previous cadence.

## Important interpretation

At speed 110, both the player and a normal-speed monster receive one action per 300ms. In a real-time dungeon with multiple simultaneously active enemies, several monsters can still act during the player's one action, and a monster's one action may include more than one physical blow. The character appearing surrounded or under attack is **not** evidence that a single speed-110 monster acts faster than the player. The original turn-based action ordering is not yet fully modeled and needs a later fidelity review.

## Smoke test after `npm run typecheck && npm test && npm run build`

1. Start an original-monster Human Warrior; equip starting Broadsword, Chain Mail and Shield.
2. Hold a directional key along an unobstructed corridor. Motion should be continuous at ~300ms/tile, not a 140ms snap/long pause.
3. Run beside one Kobold. Observe comparable tile-to-tile pace, not a faster Kobold.
4. Attack then immediately move: the next action should be delayed ~300ms with the Broadsword.
5. Use stairs: the transition renders immediately but the next movement is delayed by one action.
6. Keep an eye on whether a crowd or multi-blow monster *feels* faster even though individual normal-speed action rates match.

Do not perform the extended difficulty playtest until original monster awareness and the depth 1–5 roster are restored; this patch fixes pacing, not the missing threat types.
