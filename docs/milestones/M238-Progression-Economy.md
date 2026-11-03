# M2.38 — Original-mode progression and starter economy

This patch refines the playable M2.37 equipment loop without changing the approved monster stats. Original equipment kind IDs, base values, AC and weapon dice remain sourced from the M2.37 `k_info.txt` extraction. Shop stock selection and DPS-based equipment evaluation are modern adaptations.

- Shops: varied low-depth weapon and armour inventory on restock, with starter equipment still available. No deep-tier gear in the original-mode starting shop.
- Equipment: auto-equip and simulator decisions now compare approximate real-time DPS, not just average damage; armour selection considers offensive penalty.
- Progression: invalid XP awards are ignored; poison prevents banked passive regeneration.
- Economy: reject invalid shop prices and preserve metadata when copying sold consumables.
- Tests: source values, weapon comparison, armour penalty, XP, and poison.

No monster balance changes. Not a full recreation of original character stats, original store pricing, curses, shields, ranged combat, or item identification.

Apply to M2.37 working tree; run `npm run typecheck`, `npm test`, `npm run validate:full`.
