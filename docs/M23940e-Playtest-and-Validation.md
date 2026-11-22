# M2.39.40e — Shared action budget: controlled playtest

**Goal:** Remove the movement/attack/stair timing advantage, without touching original monster stats, AI, HP, speed, abilities or spawn rules. This is an isolated diagnostic patch before restoring the missing early monster roster.

## Source basis

- AngbandPlus `src/cmd1.cpp`: walking consumes 100 energy, attacking consumes `floor(100 / number_of_blows)` energy.
- AngbandPlus `src/cmd2.cpp`: changing depth on stairs consumes 100 energy.
- Utumno original mode: normal-speed actors gain 10 energy per 50ms, yielding 500ms for a 100-energy action; normal movement now follows this rate.
- Attack costs continue to use current source-derived Warrior blows. Legacy mode's original 150ms movement and separate 500ms attack cooldown are unchanged.

## Important implementation note

This is a **realtime adaptation**: action costs become a shared delay, not a full simulation of the original's turn scheduler. Idle time cannot be stockpiled for a burst of instant moves. Rendering/loading of stairs is still instantaneous; only the *next* action is charged.

## Smoke test (3–5 minutes)

1. Run `npm run typecheck`, `npm test`, `npm run build`.
2. Start a fresh original-mode Warrior, equip starting equipment.
3. Hold a movement key: movement should repeat ~once every 500ms (instead of ~150ms). Note whether this feels too sluggish to enjoy.
4. Walk toward a rat and repeatedly attack. After an attack, immediately attempt to walk away: the movement must wait for the attack's shared cooldown.
5. Walk then attack a target immediately: the attack must wait for the preceding movement action.
6. Use stairs `E` and immediately press `E` again: the new floor must load quickly but the second transition must respect ~500ms of action debt.
7. Verify F9 debug operations still work and classic/legacy mode movement remains unchanged.

## Before/after comparison

Notice especially whether you can still outrun monsters indefinitely. Don't judge the final depth-5 difficulty yet: the monster roster still lacks almost all native-depth 3–5 enemies. We will restore original awareness/sleep and source monsters next.

## Known boundaries

- Inventory use and Town Portal Scroll action costs are **not** wired into this initial focused patch.
- Monster AI and world time continue to use their existing clocks; this patch changes the player's action budget only.
- If ~500ms per tile feels painfully slow, the proper follow-up is to rescale **both** player and monster world clocks while preserving their energy ratios, not to restore faster player-only movement.
