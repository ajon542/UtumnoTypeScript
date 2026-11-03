#!/usr/bin/env node
'use strict';
// Read-only M2.33 source-grounded gap report. No gameplay or RNG changes.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root,p),'utf8');
const original = JSON.parse(read('research/original-utumno-v1.0a6/early-content-reference.json'));
const monsters = read('src/data/MonsterConfig.ts');
const weapons = read('src/data/WeaponConfig.ts');
const currentMonsters = [...monsters.matchAll(/^\s*\[MonsterType\.(\w+)\]:\s*\{/gm)].map(m=>m[1]);
const currentWeapons = [...weapons.matchAll(/\bname:\s*"([^"]+)"/g)].map(m=>m[1]);
const depth1 = original.earlyMonsters.filter(m=>m.depth===1);
const depth10 = original.earlyMonsters.filter(m=>m.depth===10);
const attacksWithEffects = original.earlyMonsters.filter(m=>m.attacks.some(a=>!a.includes(':HURT:')));
const checks = [
 {id:'reference-version',ok:original.provenance.version==='Utumno v1.0a6'},
 {id:'reference-depth-1',ok:depth1.length>0},
 {id:'reference-weapons',ok:original.earlyWeapons.length>0},
 {id:'current-monster-definitions',ok:currentMonsters.length>0},
 {id:'current-weapon-definitions',ok:currentWeapons.length>0}
];
const report={milestone:'M2.33',kind:'read-only-original-fidelity-inventory',source:original.provenance,
 reference:{monstersAtDepth0To10:original.earlyMonsters.length,monstersAtDepth1:depth1.map(m=>({name:m.name,hpDice:m.hpDice,speed:m.speed,attacks:m.attacks})),monstersAtDepth10:depth10.map(m=>m.name),earlyMonstersWithNonHurtAttacks:attacksWithEffects.map(m=>({name:m.name,depth:m.depth,attacks:m.attacks})),weaponKindsAtDepth0To15:original.earlyWeapons.length},
 current:{monsters:currentMonsters,weapons:currentWeapons},
 gaps:[
 {id:'monster-variety',evidence:'dat/r_info.txt N/W/I/B/F fields versus src/data/MonsterConfig.ts',status:'gap',note:'Reference depth is a source allocation level, not a guaranteed spawn floor; do not directly transplant all monsters.'},
 {id:'combat-effects',evidence:'dat/r_info.txt B attack effects versus current MonsterConfig definitions',status:'needs-mechanics-trace',note:'Attack effect tokens do not establish complete runtime behavior. Trace src/melee1.cpp before implementing.'},
 {id:'equipment-generation',evidence:'dat/k_info.txt N/W/P and src/object.cpp item generation versus src/data/WeaponConfig.ts',status:'gap',note:'Original kind, generated instance and store inventory are different concepts.'},
 {id:'shop-economy',evidence:'src/store.cpp pricing/stock paths versus src/shops/ShopConfig.ts',status:'needs-function-trace',note:'Do not remove Mithril from starting stock until original stock-selection and economy paths are traced.'},
 {id:'combat-math',evidence:'src/melee1.cpp, src/xtra1.cpp, src/player.cpp',status:'needs-function-trace',note:'Avoid invented hit/damage/speed formulas.'}
 ],checks};
const args=process.argv;const i=args.indexOf('--out');
if(i!==-1){if(!args[i+1])throw Error('Missing --out path');const dest=path.resolve(args[i+1]);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,JSON.stringify(report,null,2)+'\n');}
console.log(`M2.33 original-fidelity inventory: ${checks.filter(c=>c.ok).length}/${checks.length} checks PASS`);
console.log(`Original monsters at reference depths 0-10: ${original.earlyMonsters.length}; current monster types: ${currentMonsters.join(', ')}`);
console.log(`Original weapon kinds at reference depths 0-15: ${original.earlyWeapons.length}; current weapon tiers: ${currentWeapons.join(', ')}`);
console.log('No gameplay changes. Full report: pass --out simulation-results/validation/m233-original-fidelity.json');
if(checks.some(c=>!c.ok))process.exitCode=1;
