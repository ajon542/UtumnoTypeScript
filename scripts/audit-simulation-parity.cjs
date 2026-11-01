/* Read-only M2.2 parity gate: checks actual game wiring and exercises shared systems.
 * It deliberately does NOT certify a simulator that bypasses gameplay mechanics.
 */
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),src=p=>fs.readFileSync(path.join(root,'src',p),'utf8');
const game=src('core/Game.ts'),sim=fs.readFileSync(path.join(root,'scripts/simulate-dungeon.cjs'),'utf8');
const checks=[];function check(id,pass,detail,critical=true){checks.push({id,status:pass?'PASS':'FAIL',critical,detail});}
const includes=(s,re)=>re.test(s);
check('game.monster-clock-500ms',includes(game,/monsterUpdateTimer\s*\+\=\s*deltaMs/) && includes(game,/monsterUpdateTimer\s*>=\s*500/),'Playable game uses accumulated frame delta and 500ms monster ticks');
check('game.regen-frame-clamp',includes(game,/updateRegeneration\(Math\.min\(deltaMs,\s*100\)\)/),'Playable game clamps regeneration update to 100ms per rendered frame');
check('game.player-attack-cooldown',includes(src('systems/PlayerCombatSystem.ts'),/attackInterval\s*=\s*500/) && includes(game,/playerCombatSystem\.attack/),'Playable game uses PlayerCombatSystem with a 500ms attack cooldown');
check('sim.uses-game-player-combat',includes(sim,/PlayerCombatSystem/) && includes(sim,/\.attack\(player,\s*target,\s*depth\)/),'Simulator must use PlayerCombatSystem, not bypass it with CombatSystem');
check('sim.uses-game-movement',includes(sim,/MovementSystem/) && includes(sim,/\.move\(player,/),'Simulator must move through MovementSystem rather than direct coordinate writes (except spawn)');
check('sim.uses-ground-item-flow',includes(sim,/GroundItemSystem/) && includes(sim,/\.pickup\(player,/),'Simulator must model ground drops and pickups rather than auto-equipping kill loot');
// The old M2.2 check rejected any ai.update call, including the correct
// frame-accumulator implementation introduced in later milestones.
// This is a static wiring check only; behavioural parity is tested separately.
const simFrameTime =
  includes(sim, /framePattern\[frameIndex\+\+%framePattern\.length\]/) &&
  includes(sim, /combat\.update\(firstDt\)/) &&
  includes(sim, /inputTimer\s*=\s*Math\.max\(0,\s*inputTimer-firstDt\)/) &&
  includes(sim, /player\.updateRegeneration\(Math\.min\(firstDt,\s*100\)\)/) &&
  includes(sim, /player\.updateRegeneration\(Math\.min\(dt,\s*100\)\)/) &&
  includes(sim, /monsterClock\s*\+=\s*firstDt/) &&
  includes(sim, /monsterClock\s*\+=\s*dt/) &&
  includes(sim, /if\s*\(monsterClock\s*>=\s*500\)\s*\{\s*monsterClock\s*%=\s*500/) &&
  !includes(sim, /updateRegeneration\(500\)/);
check('sim.models-frame-time', simFrameTime,
  'Simulator advances production combat, regeneration and AI using frame deltas and a 500ms AI accumulator; static wiring only');
check('sim.models-interactions',includes(sim,/TreasureChestSystem/) && includes(sim,/Stair/),'Simulator must model chest and stair interaction rules');
const out=path.resolve(process.argv.includes('--out')?process.argv[process.argv.indexOf('--out')+1]:path.join(root,'simulation-results','parity-audit'));
fs.mkdirSync(out,{recursive:true});
const report={mode:'m2.2-source-parity-gate',source:'current local project files',checks,summary:{passed:checks.filter(c=>c.status==='PASS').length,failed:checks.filter(c=>c.status==='FAIL').length,criticalFailures:checks.filter(c=>c.status==='FAIL'&&c.critical).length},verdict:checks.some(c=>c.status==='FAIL'&&c.critical)?'NOT CERTIFIED':'SOURCE CHECKS PASSED - RUNTIME PARITY STILL REQUIRED',limitations:['Static source checks are a preliminary gate, not end-to-end behavioural equivalence.','A failure is a known mismatch or missing evidence, not proof that gameplay is defective.','No gameplay source is modified by this audit.']};
fs.writeFileSync(path.join(out,'parity-report.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(out,'README.txt'),`Utumno M2.2 parity audit\nVerdict: ${report.verdict}\nPassed: ${report.summary.passed}; Failed: ${report.summary.failed}\n\nThis audit identifies fidelity gaps before trusting survival statistics.\n`);
const archive=out+'.zip';let result;
if(process.platform==='win32'){const quote=s=>s.replace(/'/g,"''");result=cp.spawnSync('powershell.exe',['-NoProfile','-Command',`Compress-Archive -Path '${quote(path.join(out,'*'))}' -DestinationPath '${quote(archive)}' -Force`],{encoding:'utf8'});}else{result=cp.spawnSync('python3',['-c','import os,sys,zipfile; d,z=sys.argv[1:]; f=zipfile.ZipFile(z,"w",zipfile.ZIP_DEFLATED); [(f.write(os.path.join(r,n),os.path.relpath(os.path.join(r,n),d))) for r,_,names in os.walk(d) for n in names]; f.close()',out,archive],{encoding:'utf8'});}
if(result.status!==0)throw Error('ZIP packaging failed: '+(result.stderr||result.error||''));
console.log(JSON.stringify({verdict:report.verdict,...report.summary},null,2));console.log('UPLOAD THIS FILE: '+archive);
if(report.summary.criticalFailures)process.exitCode=1;
