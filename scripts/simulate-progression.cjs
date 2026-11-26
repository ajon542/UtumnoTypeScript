'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createRuntime,FRAME_MS,modules}=require('./survival/headless-runtime.cjs');
const {createProgressionPolicy,selectSale,selectPurchase,STRATEGIES}=require('./survival/progression-policy.cjs');
function parse(argv){
    const options={seed:12345,runs:3,'max-frames':18000,'max-depth':8,'floor-decisions':120,shopping:1,strategy:'balanced','detailed-runs':1,out:'simulation-results/progression.json'};
    const seen=new Set();
    for(let i=0;i<argv.length;i+=2){
        const key=argv[i].slice(2),v=argv[i+1];
        if(!argv[i].startsWith('--')||!Object.hasOwn(options,key)||seen.has(key)||!v||v.startsWith('--'))throw Error('Invalid option '+argv[i]);
        seen.add(key);options[key]=['out','strategy'].includes(key)?v:Number(v);
    }
    for(const [key,min,max] of [['seed',0,4294967295],['runs',1,1000],['max-frames',1,1000000],['max-depth',1,1000],['floor-decisions',1,100000],['shopping',0,1],['detailed-runs',0,1000]]){
        if(!Number.isSafeInteger(options[key])||options[key]<min||options[key]>max)throw Error('Invalid --'+key);
    }
    if(!Object.hasOwn(STRATEGIES,options.strategy))throw Error('Invalid --strategy');
    return options;
}
function simulate(seed,options,detailed=false){
    const saved={log:console.log,info:console.info,debug:console.debug};
    const metrics={kills:0,damageReceived:0,consumablesUsed:0,identifications:0,refuels:0,consumablesByName:{},goldCollected:0,goldLost:0,goldSpent:0,goldFromSales:0,purchases:0,sales:0,failedTrades:0,shopMaintenance:0,equipmentChanges:0,encumberedFrames:0,peakWeightTenthsLb:0,peakBackpackSlots:0,peakEncumbrancePenalty:0,drops:0,discardedUnits:0,discardedWeightTenthsLb:0,failedDrops:0,blockedPickups:0,townReturns:0,returnReasons:{},killsBySpecies:{},killsByDepth:{},killsBySpeciesAndDepth:{},phaseFrames:{}};
    const actions={},depths=[],trades=[],equipmentChanges=[],recentEvents=[],trace=[],discards=[],townReturns=[];
    let runtime,source=null;
    const inc=(map,key,n=1)=>map[key]=(map[key]??0)+n;
    const capture=(...parts)=>{
        const msg=parts.join(' ');
        if(msg.includes('[MONSTER][KILL]')){
            metrics.kills++;
            const m=msg.match(/\[MONSTER\]\[KILL\] Depth (\d+) \| ([^|]+) \|/);
            const depth=m?.[1]??'unknown',species=m?.[2].trim()??'unknown';
            inc(metrics.killsBySpecies,species);inc(metrics.killsByDepth,depth);inc(metrics.killsBySpeciesAndDepth,`${depth}:${species}`);
        }
        if(msg.includes('[ITEM][USE]')){metrics.consumablesUsed++;inc(metrics.consumablesByName,msg.split('[ITEM][USE] ')[1]?.split(' | ')[0]??'unknown');}
        if(msg.includes('[ITEM][IDENTIFY]')){metrics.identifications++;metrics.consumablesUsed++;inc(metrics.consumablesByName,'Scroll of Identify');}
        if(msg.includes('[SHOP] Daily stock turnover'))metrics.shopMaintenance++;
        if(msg.includes('[INVENTORY][PICKUP_BLOCKED]'))metrics.blockedPickups++;
        // HP delta, not raw overkill damage. Source attribution deliberately omitted:
        // production logs do not consistently identify the attacker of every damage event.
        const damage=msg.match(/\[PLAYER\]\[DAMAGE\].*HP (\d+) -> (\d+)\//);
        if(damage)metrics.damageReceived+=Math.max(0,Number(damage[1])-Number(damage[2]));
        if(/\[PLAYER\]\[(DAMAGE|STATUS|FEAR_BLOCKED|DEATH)\]|\[MONSTER\]\[(KILL|SPELL)\]|\[ITEM\]\[(USE|IDENTIFY)\]|\[INVENTORY\]\[(DROP|OVERFLOW|PICKUP_BLOCKED)\]|\[PLAYER\]\[ENCUMBRANCE\]|\[SHOP\]|\[LEVEL\]\[SEED\]/.test(msg)){
            const event={frame:runtime?.observeFrame()??0,message:msg};
            recentEvents.push(event);if(recentEvents.length>80)recentEvents.shift();
            if(detailed)trace.push(event);
        }
    };
    try{
        console.log=console.info=console.debug=capture;
        runtime=createRuntime(seed,{startInTown:true});
        const r=runtime, starting=r.progressionObservation();
        // Equip original starter weapon, armour, shield and one torch via normal inputs.
        for(const slot of [modules.EquipmentSlot.Chest,modules.EquipmentSlot.MainHand,modules.EquipmentSlot.OffHand,modules.EquipmentSlot.Light]){
            const item=r.progressionObservation().inventory.find(i=>i.slot===slot||slot===modules.EquipmentSlot.MainHand&&i.type===modules.ItemType.Weapon);
            if(!item)throw Error('Missing starting item '+slot);
            r.useInventoryItem(item.index);
        }
        const initial=r.progressionObservation();
        if(!initial.weapon||!initial.armour||!initial.light)throw Error('Starter equipment not equipped');
        const policy=createProgressionPolicy({floorDecisions:options['floor-decisions'],shopping:!!options.shopping,strategy:options.strategy??'legacy'});
        let maxDepth=initial.depth,visits=0,last=initial,decisions=0,returnReason=null,phase='town';
        const snapshot=o=>({frame:o.frames,depth:o.depth,seed:o.seed,level:o.level,xp:o.xp,hp:o.hp,maxHp:o.maxHp,gold:o.gold,carriedWeightTenthsLb:o.carriedWeightTenthsLb,backpackSlots:o.backpackSlots,encumbrance:o.encumbrance,defense:o.defense,weapon:o.weapon,armour:o.armour,light:o.light,inventory:o.inventory,equipment:o.equipment});
        depths.push(snapshot(initial));
        const goldChange=(before,after)=>{const d=after-before;if(d>0)metrics.goldCollected+=d;else metrics.goldLost-=d;};
        const equipped=o=>JSON.stringify([o.weapon,o.armour,o.equipment]);
        const recordTrade=(mode,t,o)=>{
            const ok=mode==='buy'?t.goldDelta===-t.offer.price:t.goldDelta===t.offer.price;
            if(ok){if(mode==='buy'){metrics.purchases++;metrics.goldSpent-=t.goldDelta;}else{metrics.sales++;metrics.goldFromSales+=t.goldDelta;}}
            else if(t.goldDelta===0)metrics.failedTrades++;
            else throw Error('Unexpected transaction gold delta');
            trades.push({frame:o.frames,mode,shop:source,...t,success:ok});return ok;
        };
        const observePeaks=o=>{metrics.peakWeightTenthsLb=Math.max(metrics.peakWeightTenthsLb,o.carriedWeightTenthsLb);metrics.peakBackpackSlots=Math.max(metrics.peakBackpackSlots,o.backpackSlots);metrics.peakEncumbrancePenalty=Math.max(metrics.peakEncumbrancePenalty,o.encumbrance.penalty);};
        observePeaks(initial);
        while(!last.dead&&last.frames<options['max-frames']&&maxDepth<options['max-depth']){
            const before=last;
            if(before.ready&&!before.paralyzed){
                const action=policy(before);decisions++;inc(actions,action.reason??action.kind);
                const reason=action.reason??action.kind;
                phase=before.depth===0?'town':/return to town|resupply recall|wait for recall/.test(reason)?'resupply':/disengage mice/.test(reason)?'disengage':/attack|enemy|stand ground|retreat|heal|escape|combat buff/.test(reason)?'combat':/recover|hold safe/.test(reason)?'recovery':reason==='descend'?'descent':'exploration/other';
                if(action.reason?.startsWith('return to town: ')||action.reason?.startsWith('resupply recall: '))returnReason=action.reason.split(': ')[1];
                if(action.kind==='shop'){
                    r.tap('e');source=action.name;
                    if(r.game.shopSystem.isOpen){
                        visits++;
                        // Bound transactions to avoid a stalled or full shop loop.
                        for(let i=0;i<12;i++){
                            const o=r.progressionObservation(),offer=selectSale(r.shopOffers('sell'),o,options.strategy);
                            if(!offer||!recordTrade('sell',r.trade('sell',offer.index),o))break;
                        }
                        for(let i=0;i<12;i++){
                            const o=r.progressionObservation(),offer=selectPurchase(r.shopOffers('buy'),o,action.deepest===0?'legacy':options.strategy,action.deepest);
                            if(!offer||!recordTrade('buy',r.trade('buy',offer.index),o))break;
                        }
                        r.tap('Escape');
                    }
                    source=null;
                }else{
                    if(action.kind==='move')r.tap(action.code.slice(-1),action.code);
                    if(action.kind==='interact')r.tap('e');
                    if(action.kind==='use')r.useInventoryItem(action.index,action.targetIndex);
                    if(action.kind==='drop'){
                        const item=before.inventory.find(i=>i.index===action.index),result=r.dropInventoryItem(action.index,action.quantity);
                        discards.push({frame:before.frames,depth:before.depth,x:before.x,y:before.y,item:item.name,quantity:action.quantity,reason:action.reason,...result});
                        if(result.success){metrics.drops++;metrics.discardedUnits+=action.quantity;metrics.discardedWeightTenthsLb+=result.weightRemoved;}else metrics.failedDrops++;
                    }
                    if(action.kind==='refuel'){const fuelBefore=before.light?.fuel;r.refuelInventoryItem(action.index);if(r.progressionObservation().light?.fuel>fuelBefore)metrics.refuels++;}
                    goldChange(before.gold,r.game.player.gold);
                }
                const preTickGold=r.game.player.gold;
                const preTickEncumbered=r.game.player.encumbrance.penalty>0;
                r.tick(Math.min(action.kind==='wait'?6:1,options['max-frames']-before.frames));
                goldChange(preTickGold,r.game.player.gold);
                if(preTickEncumbered)metrics.encumberedFrames+=r.observeFrame()-before.frames;
            }else{
                r.tick(Math.min(6,options['max-frames']-before.frames));
                goldChange(before.gold,r.game.player.gold);
                if(before.encumbrance.penalty>0)metrics.encumberedFrames+=r.observeFrame()-before.frames;
            }
            last=r.progressionObservation();
            observePeaks(last);
            inc(metrics.phaseFrames,before.depth===0?'town':phase,last.frames-before.frames);
            if(before.depth>0&&last.depth===0){metrics.townReturns++;const reason=returnReason??"unplanned return";inc(metrics.returnReasons,reason);townReturns.push({frame:last.frames,fromDepth:before.depth,reason,gold:last.gold,weightTenthsLb:last.carriedWeightTenthsLb});returnReason=null;}
            if(last.frames===before.frames&&!last.dead)throw Error('Runtime failed to advance');
            if(equipped(before)!==equipped(last)){
                metrics.equipmentChanges++;
                equipmentChanges.push({frame:last.frames,depth:last.depth,before:{weapon:before.weapon,defense:before.defense,equipment:before.equipment},after:{weapon:last.weapon,defense:last.defense,equipment:last.equipment}});
            }
            if(last.depth!==before.depth||last.seed!==before.seed){depths.push(snapshot(last));maxDepth=Math.max(maxDepth,last.depth);}
        }
        const final=snapshot(last),stop=last.dead?'death':maxDepth>=options['max-depth']?'max_depth':'frame_limit';
        if(initial.gold+metrics.goldCollected+metrics.goldFromSales-metrics.goldSpent-metrics.goldLost!==final.gold)throw Error('Gold ledger does not reconcile');
        const E=modules.ConsumableEffect, supplies=effects=>last.inventory.filter(i=>i.known&&effects.includes(i.effect)).reduce((n,i)=>n+i.quantity,0);
        const finalSupplies={healing:supplies([E.CureLight,E.CureSerious,E.CureCritical,E.Healing,E.Heal]),escape:supplies([E.PhaseDoor,E.Teleport]),identify:supplies([E.Identify]),recall:supplies([E.WordOfRecall])};
        return {seed,stop,maxDepth,finalSupplies,frames:last.frames,simulatedSeconds:last.frames*FRAME_MS/1000,decisions,shopVisits:visits,initial:snapshot(initial),final,metrics,actions,depths,trades,equipmentChanges,recentEvents,discards,townReturns,...(detailed?{trace}:{})};
    }finally{runtime?.dispose();Object.assign(console,saved);}
}
function summarize(results){
    const outcomes={},depthReach={},killsBySpecies={},killsByDepth={},phaseFrames={};
    const merge=(target,source)=>{for(const [key,n] of Object.entries(source??{}))target[key]=(target[key]??0)+n;};
    for(const r of results){merge(killsBySpecies,r.metrics.killsBySpecies);merge(killsByDepth,r.metrics.killsByDepth);merge(phaseFrames,r.metrics.phaseFrames);}
    for(const r of results){outcomes[r.stop]=(outcomes[r.stop]??0)+1;for(let d=1;d<=r.maxDepth;d++)depthReach[d]=(depthReach[d]??0)+1;}
    const avg=f=>results.reduce((s,r)=>s+f(r),0)/results.length;
    return {runs:results.length,outcomes,depthReach,killsBySpecies,killsByDepth,phaseFrames,averageMaxDepth:avg(r=>r.maxDepth),averageFinalLevel:avg(r=>r.final.level),averageFinalGold:avg(r=>r.final.gold),averageGoldCollected:avg(r=>r.metrics.goldCollected),averageGoldSpent:avg(r=>r.metrics.goldSpent),averageGoldFromSales:avg(r=>r.metrics.goldFromSales),averageKills:avg(r=>r.metrics.kills),averageConsumablesUsed:avg(r=>r.metrics.consumablesUsed),averageEquipmentChanges:avg(r=>r.metrics.equipmentChanges),averageShopVisits:avg(r=>r.shopVisits),averageTownReturns:avg(r=>r.metrics.townReturns),averageDrops:avg(r=>r.metrics.drops),averagePeakWeightTenthsLb:avg(r=>r.metrics.peakWeightTenthsLb),averageEncumberedFraction:avg(r=>r.metrics.encumberedFrames/Math.max(1,r.frames)),totalBlockedPickups:results.reduce((s,r)=>s+r.metrics.blockedPickups,0)};
}
function main(){
    const options=parse(process.argv.slice(2)),results=[],start=Date.now();
    for(let i=0;i<options.runs;i++){
        const r=simulate((options.seed+i)>>>0,options,i<options['detailed-runs']);results.push(r);
        console.log(`[${i+1}/${options.runs}] ${Math.round((i+1)/options.runs*100)}% | seed=${r.seed} | ${r.stop} | max depth=${r.maxDepth} | L${r.final.level} | HP ${r.final.hp}/${r.final.maxHp} | gold=${r.final.gold} | kills=${r.metrics.kills} | buys=${r.metrics.purchases} | sales=${r.metrics.sales}`);
    }
    const summary=summarize(results),output={version:'M2.39.50k4a-progression-v3',options,summary,elapsedSeconds:(Date.now()-start)/1000,limitations:['Real Game and keyboard input with headless presentation stubs; fixed 60 Hz clock.','Heuristic policy, not human skill: visible/remembered terrain, simple resource targets and fixed exploration threshold; no hidden monster stats or mystery effects.','Gold collected/lost are net non-trade changes per observed action/frame batch; not exact gross loot/theft totals if changes occur together.','Damage received counts logged HP loss only; not necessarily all status damage. Equipment changes include observed equipment/stat changes, not necessarily beneficial upgrades.','No artifact activation or optimal shop/resupply planning. Identification and light refuelling are simple heuristics. Discarded tiles are deprioritized, not prohibited; mandatory paths may pick up discarded loot. Encumbered time is sampled at frame-batch boundaries; peaks sampled after action batches. Return reason is inferred from policy intent, not exact cause of death. Phase frames classify elapsed batches by most recent decision, not exclusive measured activities. Species/depth counts use all captured kill logs. Frame limit is censored, not a death.'],results};
    fs.mkdirSync(path.dirname(path.resolve(options.out)),{recursive:true});fs.writeFileSync(options.out,JSON.stringify(output,null,2)+'\n');console.log(JSON.stringify(summary,null,2));console.log('UPLOAD THIS FILE: '+path.resolve(options.out));
}
if(require.main===module)main();
module.exports={parse,simulate,summarize};
