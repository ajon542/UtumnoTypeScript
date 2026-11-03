# M2.34 — Original Monster Playtest (opt-in)

## Launch browser
`npm run dev`, then open `http://localhost:8080/?originalMonsters=1` (use the URL printed by webpack if different). **Start a new game**. The query flag is deliberately opt-in to preserve the prior deterministic baseline and existing 20-check suite.

## Headless playtest
`node scripts/simulate-dungeon.cjs --original-monsters 1 --runs 10 --max-depth 10 --max-ticks 6000 --seed 12345 --strategy health-aware --detailed-runs 3 --out simulation-results/current/m234-original-monsters`

## Provenance
Original reference: user-supplied `original-utumno(2).zip`, `dat/r_info.txt`, Utumno v1.0a6. 13 original monster entries (source IDs, depth, HP dice, first melee blow dice, attack effect, immobility) were transcribed as gameplay *facts*, not copied executable code. Existing rat sprite is used as a temporary visual with a small text label above it.

## Scope and known differences
- Source HP dice are rolled when each original-mode monster is created.
- Source first melee attack damage dice are rolled on contact.
- Source `NEVER_MOVE` is honored; source speed is approximated by 500ms-tick action intervals.
- **Not yet faithful**: attack accuracy/armour, multi-blow attacks, status effects (including paralysis and poison), reproduction, random movement, loot, monster group spawning, rarity/weighting, and precise Angband level generation. All eligible monsters currently have equal selection weight in a rolling four-level depth band; this is a playtest heuristic, NOT original rarity.
- Source monsters may be dangerous or unfair under the current 10-HP simplified player. This is experimental; don't interpret survival rates as original balance.
- Legacy mode is unchanged by default; the new mode must be explicitly enabled in both browser and simulator.
- The new name labels live in the monster renderer (temporary visual), not the `src/debug` toolkit; they are only created for original-mode monsters. They do not alter core gameplay APIs.

## Validation
`npm run typecheck`, `npm test`, `npm run validate:full`, then run the opt-in simulation. The full suite tests legacy mode and does not yet certify original-mode browser/headless parity.
