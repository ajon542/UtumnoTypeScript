# M2.39.40e3 — Responsive facing and monster movement continuity

Apply on top of **M2.39.40e2**.

This is deliberately **visual/input-only**. It does not modify player grid movement,
collision, energy costs, attack intervals, monster AI, monster speed or spawning.

- When a new movement key is pressed during a tile tween, the player immediately
  **faces** the requested direction. That direction is buffered for the next
  available action (at normal speed, up to 300 ms). The current tile action is
  never canceled or refunded. Note that the sprite can briefly face a different
  direction from the direction it is still moving.
- Monster motion now overlaps the next energy tick slightly (up to one tick plus
  a frame, capped at 15% of the normal travel interval). Consecutive moves
  retarget from the *current rendered pixel position*, reducing micro-pauses
  caused by simulation-tick/frame misalignment.
- Monsters **must still stop** when their actual AI chooses to attack, wait,
  or wander in place. This patch will not make them move when no tile movement
  is scheduled, nor should it. If they still seem to skip whole movement
  cycles, the next investigation should inspect AI decisions and frame timing.

## Validation

```
npm run typecheck
npm test
npm run build
```

Then hold a direction, tap a perpendicular direction during a step, and verify
that facing reacts immediately but the next tile movement waits until the
shared action budget is ready. Watch a chasing Kobold (normally speed 110) on
an open path: it should slide continuously between adjacent tiles, apart from
real AI delays and attacks. Check a Large Brown Snake (speed 100) moves more
slowly. If the visual facing change while still completing the prior step looks
wrong, we can remove immediate facing without affecting the movement clock.
