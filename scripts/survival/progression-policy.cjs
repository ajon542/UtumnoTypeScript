'use strict';
const {createTacticalPolicy}=require('./tactical-policy.cjs');
const {modules}=require('./headless-runtime.cjs');
const E=modules.ConsumableEffect,T=modules.ItemType,S=modules.EquipmentSlot;
const dirs=[[0,-1,'Numpad8'],[1,0,'Numpad6'],[0,1,'Numpad2'],[-1,0,'Numpad4'],[-1,-1,'Numpad7'],[1,-1,'Numpad9'],[1,1,'Numpad3'],[-1,1,'Numpad1']];
const key=(x,y)=>`${x},${y}`, distance=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
const score=w=>w?(w.averageDamage??0)*(w.blowsPerRound??1):0;
const upgrade=(i,o)=>/\{cursed\}/.test(i.name??'')?0:i.type===T.Weapon?score(i)-score(o.equipment.weapon):i.type===T.Armor&&i.slot!==S.Light&&!modules.isRingSlot(i.slot)?(i.defense??0)-(o.equipment.armour[i.slot]?.defense??0):0;
const count=(o,effects)=>o.inventory.filter(i=>i.known&&effects.includes(i.effect)).reduce((s,i)=>s+i.quantity,0);
const heals=[E.CureLight,E.CureSerious,E.CureCritical,E.Healing,E.Heal], fears=[E.Heroism,E.Boldness,E.BerserkStrength], escapes=[E.PhaseDoor,E.Teleport];
const knownBad=[E.Sleep,E.Blindness,E.Confusion,E.Poison,E.Slowness,E.Weakness,E.Clumsiness,E.Darkness,E.SummonMonster,E.AggravateMonster,E.TrapCreation];
const STRATEGIES=Object.freeze({
    legacy:{cooldown:9000,healing:2,escape:1,fear:1,mouseLimit:Infinity,descentFactor:1},
    conservative:{cooldown:9000,healing:4,escape:2,fear:1,mouseLimit:30,descentFactor:1.25},
    balanced:{cooldown:18000,healing:3,escape:2,fear:1,mouseLimit:20,descentFactor:1},
    aggressive:{cooldown:27000,healing:3,escape:2,fear:1,mouseLimit:12,descentFactor:0.65}
});
const strategyConfig=name=>{if(!Object.hasOwn(STRATEGIES,name))throw Error('Unknown strategy '+name);return STRATEGIES[name];};
const isMouse=m=>m.name.toLowerCase()==='giant white mouse';
const lightRank=i=>!i?0:i.fuel===null?3:i.fuel<=0?0:i.name.includes('Lantern')?2:1;
const lightUpgrade=(i,o)=>i.known&&i.slot===S.Light&&lightRank(i)>lightRank(o.light);
const priorityIdentify=i=>i.type===T.Consumable?2:/\{(special|excellent)\}/.test(i.name)?5:/\{good\}/.test(i.name)?4:/\{(cursed|terrible|broken|average)\}/.test(i.name)?0:3;
const useful=(i,o)=>i.type!==T.Consumable&&(lightUpgrade(i,o)||(!i.known?priorityIdentify(i)>0:upgrade(i,o)>0));
// Only known properties and visible pseudo-identification. Never discard mystery consumables.
function selectDiscard(o,discarded=new Set(),strategy='legacy'){
    const weight=o.carriedWeightTenthsLb, first=o.encumbrance?.firstPenaltyWeight??Infinity;
    const overloaded=weight>=first&&(strategy!=='aggressive'||o.encumbrance?.penalty>=2), full=o.backpackSlots>=23;
    if(!overloaded&&!full)return;
    const candidates=o.inventory.filter(i=>i.quantity>0&&!discarded.has(i.name)).map(i=>{
        let rank=0;
        if(i.type===T.Consumable){if(i.known&&knownBad.includes(i.effect))rank=4;}
        else if(i.slot===S.Light){
            if(i.known&&i.fuel===0)rank=4;
            else if(i.known&&lightRank(o.light)>=2&&i.name.startsWith('Torch')&&o.inventory.some(j=>j.known&&j.effect===E.RefuelLight))rank=1;
            else if(i.known&&i.name.startsWith('Torch')&&i.quantity>2&&o.light?.fuel>500)rank=1;
        }else if(!useful(i,o)&&!modules.isRingSlot(i.slot)&&i.slot!==S.Amulet)rank=/\{(cursed|terrible|broken)\}/.test(i.name)?5:i.known?3:2;
        const quantity=i.slot===S.Light&&i.name.startsWith('Torch')&&i.fuel>0&&rank===1?Math.max(0,i.quantity-2):i.quantity;
        return {i,rank,quantity,weight:(i.weightTenthsLb??0)*quantity};
    }).filter(c=>c.rank&&c.quantity&&(!full||overloaded||c.quantity===c.i.quantity)&& (full||c.weight>0));
    // Prioritize weight reduction when encumbered, otherwise lowest utility.
    candidates.sort((a,b)=>overloaded?(b.weight*b.rank)-(a.weight*a.rank)||b.rank-a.rank:b.rank-a.rank||b.weight-a.weight);
    const c=candidates[0];
    if(c)return {kind:'drop',index:c.i.index,quantity:c.quantity,reason:overloaded?'shed weight':'free backpack slot'};
}
function resupplyReason(o,strategy='legacy'){
    const legacy=strategy==='legacy';
    if(o.gold>=(legacy?42:63)&&count(o,heals)<1)return 'healing depleted';
    if(o.gold>=(legacy?42:63)&&count(o,escapes)<1)return 'escape depleted';
    if(o.gold>=60&&o.encumbrance?.penalty>=2)return 'encumbered loot';
    if(legacy&&o.gold>=72&&o.inventory.some(i=>!i.known&&priorityIdentify(i)>=4)&&!count(o,[E.Identify]))return 'identify promising loot';
    if(o.gold>=60&&o.backpackSlots>=20)return 'backpack pressure';
    return null;
}
// Route over known walkable tiles only. A visible stair exposes its actual entrance.
function route(o,goals,blocked=new Set()){
    const ids=new Set(goals.map(p=>key(p.x,p.y))), here=key(o.x,o.y);
    if(ids.has(here))return {kind:'interact',reason:'at destination'};
    const obstacles=new Set([...o.monsters,...o.chests].map(p=>key(p.x,p.y)));
    const queue=[{x:o.x,y:o.y,first:null}],seen=new Set([here]);
    for(let h=0;h<queue.length;h++){
        const p=queue[h];
        for(const [dx,dy,code] of dirs){
            const x=p.x+dx,y=p.y+dy,id=key(x,y),tile=o.tiles[y]?.[x];
            if(seen.has(id)||obstacles.has(id)||blocked.has(id)||!(tile==='.'||(o.depth===0&&tile==='>')))continue;
            seen.add(id);const first=p.first??code;
            if(ids.has(id))return {kind:'move',code:first,reason:'route to destination'};
            queue.push({x,y,first});
        }
    }
    return null;
}
function createProgressionPolicy({floorDecisions=120,shopping=true,strategy='legacy'}={}){
    const config=strategyConfig(strategy),legacy=strategy==='legacy';
    const returnDelay=o=>!legacy&&count(o,heals)===0&&count(o,escapes)===0?Math.min(9000,config.cooldown):config.cooldown;
    const tactical=createTacticalPolicy({carefulExperiment:true});
    let epoch,decisions=0,shopIndex=0,lastTownFrame=0,returning=null,lastMove=null,deepest=0,mouseActions=0;
    const escapeVisits=new Map();
    const discardedNames=new Set(),discardedTiles=new Set();
    const blocked=new Map();
    const shopOrder=['Alchemist','General Store','Armoury','Weaponsmith'];
    return function decide(o){
        const id=`${o.depth}:${o.seed}`;
        if(id!==epoch){if(o.depth>0&&epoch?.startsWith('0:'))lastTownFrame=o.frames;epoch=id;decisions=0;shopIndex=0;mouseActions=0;escapeVisits.clear();blocked.clear();discardedNames.clear();discardedTiles.clear();lastMove=null;if(o.depth===0){returning=null;lastTownFrame=o.frames;}}
        decisions++;deepest=Math.max(deepest,o.depth);
        const here=key(o.x,o.y);
        if(lastMove&&lastMove.from===here)blocked.set(lastMove.to,decisions+8);
        lastMove=null;
        const navigate=(goals,reason)=>{
            const avoid=new Set([...blocked].filter(([,until])=>until>decisions).map(([k])=>k));
            const a=route(o,goals,new Set([...avoid,...discardedTiles]))??route(o,goals,avoid);
            if(!a)return null;
            if(a.kind==='move'){const [dx,dy]=dirs.find(d=>d[2]===a.code);lastMove={from:here,to:key(o.x+dx,o.y+dy)};}
            return {...a,reason};
        };
        if(o.depth===0){
            // Real UI transactions; never teleport to storefronts.
            if(shopping&&shopIndex<shopOrder.length){
                const shop=o.townShops.find(s=>s.name===shopOrder[shopIndex]);
                const a=shop&&navigate([shop],`visit ${shop.name}`);
                if(a?.kind==='interact'){shopIndex++;return {...a,kind:'shop',name:shop.name,deepest};}
                if(a)return a;
                shopIndex++;
            }
            // Equip known town purchases before dungeon entry.
            const better=o.inventory.filter(i=>i.known&&(upgrade(i,o)>0||lightUpgrade(i,o))).sort((a,b)=>upgrade(b,o)-upgrade(a,o))[0];
            if(better)return {kind:'use',index:better.index,reason:'equip town upgrade'};
            if(!legacy&&o.recallPending)return {kind:'wait',reason:'wait for town recall'};
            if(!legacy&&shopping&&deepest>=3&&count(o,heals)>0&&count(o,escapes)>0){
                const recall=o.inventory.find(i=>i.known&&i.effect===E.WordOfRecall);
                if(recall&&!o.blind)return {kind:'use',index:recall.index,reason:'recall to deepest floor'};
            }
            return navigate(o.stairs.filter(s=>s.direction==='down'),'descend from town')??{kind:'wait',reason:'town route unavailable'};
        }
        const nearby=o.monsters.filter(m=>distance(m,o)<=5),danger=nearby.length>0;
        const onlyMice=danger&&nearby.every(isMouse);
        const action=tactical({...o,avoidLoot:[...discardedTiles],loot:o.loot.filter(p=>!discardedTiles.has(key(p.x,p.y)))});
        if(onlyMice&&['attack','approach enemy','tactical finish or stand ground'].includes(action.reason))mouseActions++;
        if(!danger&&!o.afraid&&!o.blind&&!o.confused&&!o.poisonMs&&o.hp/o.maxHp>=0.8){
            const target=o.inventory.filter(i=>!i.known&&priorityIdentify(i)>0).sort((a,b)=>priorityIdentify(b)-priorityIdentify(a))[0];
            const identify=o.inventory.find(i=>i.known&&i.effect===E.Identify);
            if(target&&identify)return {kind:'use',index:identify.index,targetIndex:target.index,reason:'identify promising item'};
            const betterLight=o.inventory.find(i=>lightUpgrade(i,o));
            if(betterLight)return {kind:'use',index:betterLight.index,reason:'upgrade light'};
            if(o.light&&o.light.fuel!==null&&o.light.fuel<100){
                const fuel=o.inventory.find(i=>i.known&&(o.light.name.startsWith('Torch')?i.slot===S.Light&&i.name.startsWith('Torch')&&i.fuel>0:i.effect===E.RefuelLight));
                if(fuel)return {kind:'refuel',index:fuel.index,reason:'refuel light'};
            }
        }
        if(action.kind==='use'||o.afraid||o.paralyzed||o.hp/o.maxHp<0.8||o.poisonMs||o.blind||o.confused)return action;
        // After repeated low-value fights, take a known route away even while
        // mice are nearby. Never suppress threat handling for other species.
        if(danger){
            if(!legacy&&onlyMice&&mouseActions>=config.mouseLimit&&shopping&&!returning&&o.frames-lastTownFrame>=returnDelay(o)&&decisions>=40)returning=resupplyReason(o,strategy);
            if(onlyMice&&mouseActions>=config.mouseLimit){
                const stairs=o.stairs.filter(s=>s.direction===(returning?'up':'down'));
                const a=navigate(stairs,returning?`return to town: ${returning}`:'disengage mice: stairs');if(a)return a;
                escapeVisits.set(here,(escapeVisits.get(here)??0)+1);
                const candidates=dirs.map(([dx,dy,code])=>({x:o.x+dx,y:o.y+dy,code})).filter(p=>o.tiles[p.y]?.[p.x]==='.'&&!o.monsters.some(m=>distance(m,p)===0)&&!o.chests.some(c=>distance(c,p)===0)&&(blocked.get(key(p.x,p.y))??0)<=decisions);
                const value=p=>4*Math.min(...nearby.map(m=>distance(m,p)))-8*(escapeVisits.get(key(p.x,p.y))??0)+2*dirs.filter(([dx,dy])=>o.tiles[p.y+dy]?.[p.x+dx]==='?').length;
                candidates.sort((a,b)=>value(b)-value(a));
                if(candidates.length){const p=candidates[0];lastMove={from:here,to:key(p.x,p.y)};return {kind:'move',code:p.code,reason:'disengage mice: explore'};}
            }
            return action;
        }
        // A torch is real equipment; replacing an exhausted light uses normal inventory input.
        const light=o.inventory.find(i=>i.known&&i.slot===S.Light&&lightRank(i)>0);
        if((!o.light||lightRank(o.light)===0)&&light&&lightRank(light)>0)return {kind:'use',index:light.index,reason:'equip light'};
        // Latch return intent across regenerated floors. Cooldown avoids repeated town loops.
        if(shopping&&!returning&&o.frames-lastTownFrame>=returnDelay(o)&&decisions>=40)returning=resupplyReason(o,strategy);
        if(returning){
            if(o.recallPending)return {kind:'wait',reason:'wait for recall'};
            if(!o.recallPending){const recall=o.inventory.find(i=>i.known&&i.effect===E.WordOfRecall);if(recall&&!o.blind)return {kind:'use',index:recall.index,reason:`resupply recall: ${returning}`};}
            const a=navigate(o.stairs.filter(s=>s.direction==='up'),`return to town: ${returning}`);
            if(a)return a;
        }
        const discard=selectDiscard(o,discardedNames,strategy);
        if(discard){discardedNames.add(o.inventory[discard.index].name);discardedTiles.add(here);return discard;}
        if(!returning&&decisions>=Math.ceil(floorDecisions*config.descentFactor)){
            const a=navigate(o.stairs.filter(s=>s.direction==='down'),'descend');
            if(a)return a;
        }
        return action;
    };
}
// Bounded shopping policy: sell surplus gear, then reserve resources before upgrades.
// Uses only shop display names, visible prices and known item stats.
function selectSale(offers,o,strategy='legacy'){
    const surplusTorch=i=>strategy!=='legacy'&&lightRank(o.light)>=2&&i.known&&i.slot===S.Light&&i.name.startsWith('Torch')&&o.inventory.filter(j=>j.known&&j.slot===S.Light&&j.name.startsWith('Torch')&&j.fuel>0).reduce((n,j)=>n+j.quantity,0)>2;
    return offers.filter(i=>surplusTorch(i)||(i.price>0&&i.type!==T.Consumable&&i.slot!==S.Light&&!modules.isRingSlot(i.slot)&&i.slot!==S.Amulet&&!useful(i,o)))
        .filter(i=>i.price>0).sort((a,b)=>b.price-a.price)[0];
}
function selectPurchase(offers,o,strategy='legacy',deepest=0){
    const config=strategyConfig(strategy),legacy=strategy==='legacy';
    const affordable=offers.filter(i=>i.price>0&&i.price<=o.gold);
    for(const [effects,target] of (legacy?[[heals,2],[escapes,1],[fears,1]]:[[heals,1],[escapes,1],[heals,2],[escapes,config.escape],[heals,config.healing],[fears,config.fear]])){
        if(count(o,effects)<target){
            const candidates=affordable.filter(i=>effects.includes(i.effect)).sort((a,b)=>a.price-b.price);
            if(!legacy&&effects===heals&&count(o,heals)>=1&&o.maxHp>=50){
                const stronger=candidates.find(i=>i.effect===E.CureSerious&&i.price<=o.gold-42);if(stronger)return stronger;
            }
            if(candidates.length)return candidates[0];
        }
    }
    if(o.backpackSlots>=23)return;
    if(!legacy&&deepest>=3&&count(o,heals)>0&&count(o,escapes)>0&&count(o,[E.WordOfRecall])<2){
        const recall=affordable.find(i=>i.effect===E.WordOfRecall&&i.price<=o.gold-42);if(recall)return recall;
    }
    if(o.inventory.some(i=>!i.known&&priorityIdentify(i)>=3)&&!count(o,[E.Identify])){
        const identify=affordable.find(i=>i.effect===E.Identify&&i.price<=o.gold-21);if(identify)return identify;
    }
    if(lightRank(o.light)<2&&!o.inventory.some(i=>lightRank(i)>=2&&i.slot===S.Light)){
        const lantern=affordable.find(i=>i.slot===S.Light&&i.name.includes('Lantern')&&i.price<=o.gold-30);if(lantern)return lantern;
    }
    if((lightRank(o.light)===2||o.inventory.some(i=>i.slot===S.Light&&lightRank(i)===2))&&!count(o,[E.RefuelLight])){
        const oil=affordable.find(i=>i.effect===E.RefuelLight&&i.price<=o.gold-15);if(oil)return oil;
    }
    return affordable.filter(i=>i.type!==T.Consumable&&i.price<=o.gold-15&&upgrade(i,o)>0&&
        !o.inventory.some(j=>j.known&&j.name===i.name)).sort((a,b)=>upgrade(b,o)/b.price-upgrade(a,o)/a.price)[0];
}
module.exports={createProgressionPolicy,selectSale,selectPurchase,selectDiscard,resupplyReason,route,STRATEGIES};
