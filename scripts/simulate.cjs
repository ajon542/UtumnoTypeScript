/* Utumno Balance Lab — milestone 1: deterministic isolated encounters.
 * Uses real Player, Monster and CombatSystem classes; not full dungeon playthroughs.
 * Run: node scripts/simulate.cjs --runs 1000 --depth 10 --monster orc --seed 12345
 */
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const Module = require('node:module');
const originalTs = require.extensions['.ts'];
require.extensions['.ts'] = (mod, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const compiled = ts.transpileModule(source, {fileName: filename, compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020}}).outputText;
  mod._compile(compiled, filename);
};
const root = path.resolve(__dirname, '..');
const {Player} = require(path.join(root, 'src/entities/Player.ts'));
const {Monster, MonsterType} = require(path.join(root, 'src/entities/Monster.ts'));
const {CombatSystem} = require(path.join(root, 'src/systems/CombatSystem.ts'));
const {Item, ItemType} = require(path.join(root, 'src/items/Item.ts'));
const {WEAPON_DEFINITIONS} = require(path.join(root, 'src/data/WeaponConfig.ts'));
const config = require(path.join(root, 'src/core/GameConfig.ts'));
const args = {};
for (let i = 2; i < process.argv.length; i++) if (process.argv[i].startsWith('--')) args[process.argv[i].slice(2)] = process.argv[++i];
const integer = (name, fallback, min, max) => {
  const value = args[name] === undefined ? fallback : Number(args[name]);
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error(`Invalid --${name}: ${args[name]}`);
  return value;
};
const runs = integer('runs', 1000, 1, 1000000);
const depth = integer('depth', 10, 1, 1000);
const seed = integer('seed', 12345, 0, 4294967295);
const level = integer('level', 1, 1, 1000);
const defense = integer('defense', 0, 0, 10000);
const maxTicks = integer('max-ticks', 1000, 1, 1000000);
const monsterName = (args.monster || 'orc').toLowerCase();
const types = {rat: MonsterType.Rat, goblin: MonsterType.Goblin, orc: MonsterType.Orc};
if (!(monsterName in types)) throw new Error('Monster must be rat, goblin or orc');
const weaponName = args.weapon || 'none';
const weapon = weaponName === 'none' ? null : WEAPON_DEFINITIONS.find(w => w.name.toLowerCase() === weaponName.toLowerCase());
if (weaponName !== 'none' && !weapon) throw new Error('Unknown weapon: ' + weaponName);
const outDir = path.resolve(args.out || path.join(root, 'simulation-results', `encounter-d${depth}-${monsterName}-s${seed}`));
fs.mkdirSync(outDir, {recursive:true});
const rng = (initial) => { let state = initial >>> 0; return () => { state = (state + 0x6D2B79F5) >>> 0; let t = state; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const combat = new CombatSystem();
const originalRandom = Math.random;
const originalLog = console.log;
const rows = [];
try {
  console.log = () => {}; // Existing gameplay classes print BALANCE logs. Persist structured data instead.
  for (let run = 0; run < runs; run++) {
    const runSeed = (seed + run) >>> 0;
    Math.random = rng(runSeed);
    const player = new Player(0, 0);
    player.level = level;
    player.maxHealth = config.PLAYER_BASE_HEALTH + (level - 1) * config.PLAYER_HEALTH_PER_LEVEL;
    player.health = player.maxHealth;
    if (defense) player.equippedArmor = new Item('Simulation armour', ItemType.Armor, {defense});
    if (weapon) player.equippedWeapon = new Item(weapon.name, ItemType.Weapon, {damage: weapon.damageOptions[0]});
    const monster = new Monster(1, 0, types[monsterName], depth);
    let playerHits = 0, monsterHits = 0, damageTaken = 0, ticks = 0;
    // Isolated adjacent duel: player attacks each 500ms, monster acts on its action interval.
    // Player acts first. No wandering, fleeing, exploration, loot or passive healing.
    while (!player.isDead && !monster.isDead && ticks < maxTicks) {
      ticks++;
      const beforeMonster = monster.health;
      combat.attack(player, monster);
      if (monster.health < beforeMonster) playerHits++;
      if (monster.isDead) break;
      if (monster.canAct()) {
        const beforePlayer = player.health;
        player.takeDamage(monster.damage);
        damageTaken += beforePlayer - player.health;
        monsterHits++;
      }
    }
    rows.push({run, seed:runSeed, depth, monster:monsterName, level, defense, weapon:weapon?.name || 'none', victory:monster.isDead ? 1 : 0, playerHits, monsterHits, damageTaken, remainingHp:player.health, monsterRemainingHp:monster.health, ticks, timeout:ticks >= maxTicks && !monster.isDead && !player.isDead ? 1 : 0});
  }
} finally { Math.random = originalRandom; console.log = originalLog; require.extensions['.ts'] = originalTs; }
const fields = Object.keys(rows[0]);
const csv = [fields.join(','), ...rows.map(row => fields.map(k => JSON.stringify(row[k])).join(','))].join('\n') + '\n';
const avg = key => rows.reduce((sum,row)=>sum+row[key],0)/runs;
const summary = {mode:'isolated-adjacent-duel', warning:'Not a full dungeon simulation; monster attacks whenever its action interval permits; player always attacks first; no movement, healing, or loot.', configuration:{runs, depth, seed, monster:monsterName, level, defense, weapon:weapon?.name || 'none', maxTicks}, results:{victoryRate:avg('victory'), averageDamageTaken:avg('damageTaken'), averagePlayerHits:avg('playerHits'), averageMonsterHits:avg('monsterHits'), averageRemainingHp:avg('remainingHp'), timeoutCount:rows.filter(r=>r.timeout).length}};
fs.writeFileSync(path.join(outDir, 'runs.csv'), csv);
fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(summary,null,2)+'\n');
fs.writeFileSync(path.join(outDir, 'config.json'), JSON.stringify(summary.configuration,null,2)+'\n');
console.log(JSON.stringify(summary,null,2));
console.log('Saved: '+outDir);
