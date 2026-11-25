'use strict';
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert=require('node:assert/strict');
const {createRuntime,modules}=require('./survival/headless-runtime.cjs');
const {ArenaSession,MonsterType}=modules;
const {baseMeleeDamageLabel,diagnosticWeaponName}=require('../src/systems/CombatDiagnostics.ts');
const {originalWeaponMultiplier}=require('../src/systems/OriginalWeaponDamage.ts');
const {PlayerCombatSystem}=require('../src/systems/PlayerCombatSystem.ts');
const r=createRuntime(31,{startInTown:true});
const arena=new ArenaSession(r.game,r.app), log=console.log, random=Math.random;
const lines=[];
try {
 console.log=(...args)=>lines.push(args.join(' '));
 arena.enter(10,42);let g=arena.currentGame;
 g.giveArenaItem('ego:43:68',1,true);
 const profile=g.exportArenaPlayer();
 assert.equal(profile.weapon.originalEgoId,68);
 const encounter={type:MonsterType.Lagduf,quantity:1,distance:4,sleeping:false,companions:false};
 arena.startSeries('repeat',10,42,[encounter,encounter],30,0);g=arena.currentGame;
 const p=g.player, hud=g.hud.playerBar;
 assert.equal(hud.attackText.text,baseMeleeDamageLabel(p));
 assert.equal(hud.defenseText.text,String(p.defensePower));
 const spawn=g.arenaTelemetry.export().events.find(e=>e.kind==='spawn');
 assert.equal(spawn.loadout.armorClass,p.defensePower);assert.equal(spawn.loadout.baseDamage,hud.attackText.text);
 assert.match(spawn.loadout.weapon,/Dagger of Westernesse/);
 assert(lines.some(x=>x.includes('Arena initialization (before encounter loadout)')));
 assert(lines.some(x=>x.includes('[ARENA][LOADOUT]')&&x.includes('Dagger of Westernesse')&&x.includes(`AC ${p.defensePower}`)));
 log('PASS Arena post-import loadout, effective AC and HUD damage range agree');
 const combat=g.playerCombatSystem;
 // Force a hit, minimum dice and non-critical. No extra RNG calls are permitted.
 const rolls=[0,...Array(p.equippedWeapon.damage.count).fill(0),.99];
 Math.random=()=>{assert(rolls.length,'unexpected RNG draw');return rolls.shift();};
 combat.attack(p,g.monsters[0],10);assert.equal(rolls.length,0);
 const e=g.arenaTelemetry.export().events.find(e=>e.kind==='player-hit');assert(e);
 assert.match(e.weapon,/Dagger of Westernesse/);assert.equal(e.weaponEgoId,68);
 const d=e.damageBreakdown;assert.equal(d.slayMultiplier,3);assert.equal(d.brandMultiplier,1);assert.equal(d.multiplier,3);assert(d.applied.includes('SLAY_ORC'));
 assert.equal(d.multipliedRoll,d.baseRoll*3);assert.equal(d.finalDamage,Math.max(0,d.afterCritical+d.weaponBonus+d.playerBonus));
 assert.equal(e.hpLost,Math.min(e.before,d.finalDamage));
 assert(lines.some(x=>x.includes('Weapon Dagger of Westernesse')&&x.includes('Slay x3')&&x.includes('Brand x1')&&x.includes(`Rolled Damage ${d.finalDamage}`)));
 Math.random=random;
 const both=originalWeaponMultiplier(['SLAY_ORC','BRAND_FIRE'],['ORC','HURT_FIRE']);assert.equal(both.slayMultiplier,3);assert.equal(both.brandMultiplier,5);assert.equal(both.multiplier,5);
 const blocked=originalWeaponMultiplier(['BRAND_FIRE'],['IM_FIRE']);assert.equal(blocked.brandMultiplier,1);assert.deepEqual(blocked.immune,['BRAND_FIRE']);
 p.equippedWeapon.equipmentKnown=false;assert(!diagnosticWeaponName(p,false).includes('Westernesse'));assert(diagnosticWeaponName(p,true).includes('Westernesse'));
 g.updateHud();assert.equal(hud.attackText.text,'?');assert.equal(hud.defenseText.text,'?');
 // Non-Arena combat must not reveal the ego or detailed hidden properties.
 const normalCombat=new PlayerCombatSystem({drop(){}}), target=g.monsters[0];
 const normalRolls=[0,...Array(p.equippedWeapon.damage.count).fill(0),.99];Math.random=()=>{assert(normalRolls.length);return normalRolls.shift();};
 normalCombat.attack(p,target,10);assert.equal(normalRolls.length,0);const last=lines.filter(x=>x.includes('[MONSTER][HIT]')).at(-1);assert(!last.includes('Westernesse'));assert(!last.includes('Slay x'));
 Math.random=random;
 log('PASS ego identity, slay and brand factors, immunity, unchanged RNG, actual damage and normal identification masking');
 // Repeat preserves actual loadout and reports it again.
 target.takeDamage(target.health);assert(arena.updateSeries());g=arena.currentGame;
 assert.equal(g.player.equippedWeapon.originalEgoId,68);assert.equal(g.arenaTelemetry.export().events.find(e=>e.kind==='spawn').loadout.armorClass,g.player.defensePower);
 log('PASS repeated round loadout diagnostics');
}finally{Math.random=random;console.log=log;arena.exit();r.dispose();}
