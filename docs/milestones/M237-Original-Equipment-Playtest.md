# M2.37 — Original equipment playtest

## Implemented
- Original `dat/k_info.txt` v1.0a6 weapon kinds (43 melee weapons) and five-slot compatible armour kinds (selected helmets, chest, gloves, boots).
- Source-derived damage dice, base AC, level and gold values. No copied source code.
- Opt-in original-mode dungeon loot, weighted depth eligibility, occasional limited enchantments.
- Original-mode weapon hit accuracy uses weapon to-hit, player level, monster AC, armour penalties; adaptation, not the original combat formula.
- Original-mode attack cooldown uses source item weight via adaptation; not exact Angband blows/turn.
- Source-based starter shops, excluding Mithril and other deep-tier items. Original mode only.
- New item metadata preserved when cloned for shop inventory.
- Tests cover source data, depth gating, metadata and loot routing.

## Limitations / follow-up
- Shields, cloaks, ranged ammunition and rings are not supported by existing equipment slots.
- Armour defence still uses the existing game's mitigation curve; original AC hit probability and damage mechanics not fully ported.
- No full ego/artifact/curse system; quality bonus is a controlled adaptation.
- Shop inventory initialization requires original mode to be enabled before creating the Game (normal URL startup does this).
- Run `npm run typecheck`, `npm test`, `npm run validate:full`, and a manual shop/combat/loot playtest. Compare simulator baseline only after verifying parity.
