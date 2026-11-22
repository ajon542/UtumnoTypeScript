# M2.39.40e4 — eight-direction movement playtest

Apply on **M2.39.40e3**. This is a control and movement patch, not a new monster or balance patch.

## Controls

- WASD / arrow keys: four cardinal directions.
- Hold two perpendicular directions (e.g., **W+D**) to move diagonally.
- Numeric keypad **7 8 9 / 4 6 / 1 2 3**: all eight directions (works with NumLock off using keyboard event codes).
- Mouse click-to-move and mouse click-to-fight use eight-way player paths in original mode.
- Existing four-direction sprite sets remain; we are not adding diagonal artwork yet.

## Movement contract

- One successful cardinal or diagonal tile step costs the **same** original-mode 300 ms action at normal speed. Changing direction is never a free *additional* tile step.
- While a tile tween is in progress, a different direction may redirect **that same paid step** to a different adjacent tile of the step's original square. The logical destination and sprite movement update together.
- Redirecting cannot leap beyond a neighbor of the step's original square. It rechecks collision, live monster occupancy and chests. It cannot transform an ongoing walk into an attack.
- Remaining animation time and the shared action cooldown extend by the *remaining* Chebyshev distance. A late turn can therefore take longer; it never permits travelling further in the same time.
- Loot pickup and completed-step visibility/floor interactions occur at the final chosen destination, not at an abandoned destination mid-turn.
- Diagonal collisions follow the original game's **destination-only** walkability rule; the original allows diagonal steps between touching corners. Stairs' 3x3 protected opening remains blocked.
- Monster movement, energy tables, attack speeds, combat stats, awareness, shop logic and restocking are unchanged.

## Smoke test (5–10 minutes)

1. In original mode, on a clear floor hold **W+D**. Confirm continuous northeast tile movement. Repeat all four diagonals.
2. Use numeric keypad 7/9/1/3 with NumLock on and off (some browsers may reserve combinations).
3. Start holding Up; half-way into a tile press Right, then release Up. Character should **actually curve toward the new east tile**, not play east-walking while continuing to slide north.
4. Reverse direction halfway through a step. The character should turn from its drawn position with no teleport or second free tile; the turnaround may take longer.
5. Try to turn into a wall, occupied monster and stair opening mid-step. These must remain blocked.
6. Check diagonal melee by walking into a monster on a diagonally adjacent tile.
7. Click an open diagonal destination. The auto-path should use diagonal steps.
8. Confirm early game monster speed appears unchanged relative to 300 ms player moves.

## Known design trade-off

The game retains grid-based logical tile positions for combat/AI, which update on starting or retargeting a paid step, while the sprite interpolates over that step. That is intentional for now. Diagonal sprites and eventual coordinated player/monster animation are separate polish work.

## Validation

The focused runtime harness covers all eight keypad moves, diagonal WASD resolution, numpad key normalization, blocked diagonal tiles, diagonal routing, in-progress retargeting, extended shared cooldown and no second free step. The full local Jest/typecheck/webpack suite should be run by the developer after installation.
