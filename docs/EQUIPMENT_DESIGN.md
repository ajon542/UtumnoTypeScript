# Utumno equipment design — Stage 1

## Confirmed
- Five independent armour slots: head, chest, hands, legs, feet.
- Each armour item has a slot, defence value and optional visual ID.
- Overall defence is the sum of the five equipped armour pieces.
- Material and slot are separate concepts; not every material needs every slot.
- Character artwork will eventually be assembled from synchronized layers rather than every outfit combination.

## Reserved (not implemented as gameplay yet)
Main hand, off hand, two rings, amulet, cloak and light source.

## Stage 1 compatibility
- Existing Rusty/Iron/Steel/Mithril/Adamantine Armor items default to chest.
- Existing single-armour inventory and shop HUD still show the chest slot only.
- No new multi-slot loot or visuals are included in this patch.
- Do not introduce new non-chest armour items until the inventory/shop HUD is updated to show every equipped slot, and selling/dropping handles them.
- `equippedArmor` is a temporary compatibility accessor for the chest slot; migrate UI consumers to `getEquippedArmor(slot)` in Stage 2.

## Next stages
1. Update inventory, shops, sell/drop and equipment display for all five slots.
2. Add slot-specific item definitions and loot/shop stock.
3. Add synchronized sprite layers and equipment visual assets.

## Validation
Run `npm run typecheck` and `npm run dev` after applying. The build could not be typechecked in the patch environment because project dependencies (including `@types/jest`) were not installed.
