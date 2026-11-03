# M2.30C — Chest rewards and monster placement limits

This patch is additive to M2.30 and M2.30B. It extracts chest reward values and the monster placement retry limit into data modules. It intentionally preserves chest gold draw, chest equipment draw, and subsequent loot generation order. No gameplay, balancing, or RNG change is intended.

## Validation strategy

Apply all M2.30 patches, then run `npm run typecheck`, `npm test`, and `npm run validate:full`. Defer the expensive 10-run baseline comparison until the entire M2.30 bundle is complete. Review the resulting diff before committing.
