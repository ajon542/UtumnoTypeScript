'use strict';
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
require.extensions['.ts'] = (mod, filename) => mod._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {fileName:filename, compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,filename);
const { MONSTER_DEFINITIONS: defs } = require('../src/data/MonsterConfig.ts');
const { ORIGINAL_MONSTER_BY_ID: byId } = require('../src/data/OriginalMonsterCatalog.ts');
const { getOriginalMonsterReport } = require('../src/data/OriginalMonsterCapabilities.ts');
const { Monster } = require('../src/entities/Monster.ts');
const { generateLevelExport } = require('../src/debug/LevelExport.ts');
const keys = {originalDepth:'nativeDepth',originalSpeed:'speed',originalExperience:'experience',originalRarity:'rarity',originalArmorClass:'armorClass',originalAwareness:'awareness',originalSleep:'sleep',originalRandomMovement:'randomMovement',originalBlows:'blows',originalFlags:'flags',originalSpells:'spells',originalSpellFrequency:'spellFrequency',originalHpDice:'hpDice',name:'name'};
const active = Object.entries(defs);
assert.equal(active.length,118);
assert.deepEqual([6,7,8,9,10].map(d=>active.filter(([,r])=>r.originalDepth===d).length),[9,13,10,12,14]);
for(const [type,def] of active.filter(([,d])=>d.originalDepth>=6)) {
    const race=byId.get(def.originalId);
    for(const [live,source] of Object.entries(keys)) assert.deepEqual(def[live],race[source],`${race.id} ${live}`);
    assert.equal(getOriginalMonsterReport(race.id).blockers.length,0,race.name);
    for(const direction of ['down','up','left','right']) assert(fs.existsSync(path.join(__dirname,'../public',def.spritePath.replace('-down.png',`-${direction}.png`))),def.spritePath);
    const m=new Monster(1,1,Number(type));
    assert(m.health>=race.hpDice[0]&&m.health<=race.hpDice[0]*race.hpDice[1]);
    if(race.flags.includes('FORCE_MAXHP')) assert.equal(m.health,race.hpDice[0]*race.hpDice[1]);
}
console.log('PASS 58 activated source definitions, zero hard blockers, HP and directional sprite assets');
const originalLog=console.log;
const seen=new Set();
let levels=0;
try {
    console.log=()=>{};
    for(let depth=1;depth<=10;depth++) for(let seed=1;seed<=20;seed++) {
        const l=generateLevelExport(depth,seed);
        assert.deepEqual(l,generateLevelExport(depth,seed));
        const positions=new Set(), uniques=new Set();
        for(const m of l.monsters){
            assert.equal(l.tiles[m.y][m.x],'.');
            assert.notEqual(`${m.x},${m.y}`,`${l.playerSpawn.x},${l.playerSpawn.y}`);
            const pos=`${m.x},${m.y}`; assert(!positions.has(pos)); positions.add(pos);
            assert(m.nativeDepth>=1&&m.nativeDepth<=10); seen.add(m.originalId);
            if(m.isUnique){assert(!uniques.has(m.originalId));uniques.add(m.originalId);}
        }
        levels++;
    }
} finally {console.log=originalLog;}
assert.equal(seen.size,118,"Every active race should occur in the fixed sample");
console.log(`PASS ${levels} repeatable matched level pairs, legal monster positions and unique allocation (${seen.size} distinct races observed)`);
