UTUMNO BALANCE LAB — MILESTONE 2 (FIRST HEADLESS DUNGEON BOT)

Extract this ZIP at the Utumno project root, then run:

npm run simulate:dungeon -- --runs 10 --max-depth 25 --seed 12345

The command automatically creates:
simulation-results/dungeon-balanced-s12345-n10.zip

Drag that ZIP directly into ChatGPT. No manual compression is necessary.

Options:
--runs 10
--max-depth 25
--seed 12345
--max-ticks 6000  (per dungeon depth)
--detailed-runs 3 (save detailed event logs for first N runs)
--strategy balanced (currently metadata only; strategy-specific AI is NOT yet implemented)

Outputs in ZIP: runs.csv, depths.csv, events.jsonl, summary.json, config.json.

IMPORTANT LIMITATIONS:
This is a FIRST full-clear dungeon bot, not a faithful automated human playthrough.
It uses actual DungeonGenerator, MonsterSpawner, MonsterSystem, CombatSystem,
Player, LootSystem and regeneration mechanics, but bot navigation, target selection,
item auto-equipping, stair approach and time progression are approximations.
The bot hunts all monsters before descending. No chest opening, potions, retreat,
shops or strategy-specific behavior yet. It may encounter unreachable-target or
other incomplete runs; inspect summary outcomes before interpreting results.
Do NOT treat this run as a definitive measure of original Utumno difficulty.

Generated outputs are already ignored by .gitignore via /simulation-results/.
