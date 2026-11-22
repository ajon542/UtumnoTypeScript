# M2.39.40e5 — Preserve the Committed Tile Axis on Mid-Step Turns

Apply over M2.39.40e4.

## Fixed

Previously `Game.redirectPlayerStep` interpreted a fresh Left/Right/Up/Down
input as an offset from the tile where the action started, discarding the other
axis of the still-active move. For example, starting at `(1,0)`, beginning a
Down step, then pressing Left before arriving incorrectly retargeted `(0,0)`.

Now a perpendicular cardinal turn preserves the already-committed coordinate:

- `(1,0)` → Down toward `(1,1)` → Left while moving → **`(0,1)`**
- `(3,3)` → Up toward `(3,2)` → Right while moving → **`(4,2)`**
- A two-key diagonal continues to specify its full 8-way offset from the
  action's origin, not a second free tile action.

The final tile must remain within the original tile's eight neighbors, and is
rechecked for walkability, monsters and chests. The sprite interpolates from
its current onscreen position and its remaining movement/action time is
extended if necessary; timing remains 300ms per normal player action. No
monster, attack, XP or loot parameters are changed.

## Verification

- The existing M2.39.40e4 movement test was updated to the corrected turning
  semantics.
- Added the exact `(1,0) → (1,1) → (0,1)` regression, including real
  keyboard release/repress events, blocked diagonals, and prevention of an
  extra unpaid movement.
- Focused runtime tests and TypeScript transpilation passed. Run project-wide
  checks locally using `npm run typecheck`, `npm test`, `npm run build`.
