# M2.29 — Item valuation and copy consolidation

Refactor scope: extract `Item.value` and `Item.sellValue` calculations into a pure
valuation module; centralize full shop-stock cloning and legacy consumable sale
copying in `ItemFactory`; retain `cloneItem` as a compatibility alias.

**Intentional invariants:** weapon and armor definition precedence, original
rounding and sell-price floors, explicit `baseValue` handling (including zero),
shop inventory RNG order, stock quantities, and the historical difference
between full stock copies and consumable sale copies. No item balance changes.

Validation: `npm run typecheck`, `npm test`, `npm run validate:full`, then
one standard 10-run seed-12345 baseline comparison (9/9) before committing.

Source basis: M2.28 patch applied to the user's Nov 3 source snapshot.
The patch has not been executed against project dependencies here.
