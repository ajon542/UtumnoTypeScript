'use strict';
const {createTacticalPolicy}=require('./tactical-policy.cjs');
const {modules}=require('./headless-runtime.cjs');
const E=modules.ConsumableEffect,T=modules.ItemType,S=modules.EquipmentSlot;
const dirs=[[0,-1,'Numpad8'],[1,0,'Numpad6'],[0,1,'Numpad2'],[-1,0,'Numpad4'],[-1,-1,'Numpad7'],[1,-1,'Numpad9'],[1,1,'Numpad3'],[-1,1,'Numpad1']];
const key=(x,y)=>`${x},${y}`, distance=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
const score=w=>w?(w.averageDamage??0)*(w.blowsPerRound??1):0;
const upgrade=(i,o)=>i.type===T.Weapon?score(i)-score(o.equipment.weapon):i.type===T.Armor&&i.slot!==S.Light&&!modules.isRingSlot(i.slot)?(i.defense??0)-(o.equipment.armour[i.slot]?.defense??0):0;
const count=(o,effects)=>o.inventory.filter(i=>i.known&&effects.includes(i.effect)).reduce((s,i)=>s+i.quantity,0);
const heals=[E.CureLight,E.CureSerious,E.CureCritical,E.Healing,E.Heal], fears=[E.Heroism,E.Boldness,E.BerserkStrength], escapes=[E.PhaseDoor,E.Teleport];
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
function createProgressionPolicy({floorDecisions=120,shopping=true}={}){
    const tactical=createTacticalPolicy();
    let epoch,decisions=0,shopIndex=0,maxDepth=0,lastResupply=0,returning=false,lastMove=null;
    const blocked=new Map();
    const shopOrder=['Alchemist','General Store','Armoury','Weaponsmith'];
    return function decide(o){
        const id=`${o.depth}:${o.seed}`;
        if(id!==epoch){epoch=id;decisions=0;shopIndex=0;blocked.clear();lastMove=null;if(o.depth===0){returning=false;lastResupply=maxDepth;}}
        maxDepth=Math.max(maxDepth,o.depth);decisions++;
        const here=key(o.x,o.y);
        if(lastMove&&lastMove.from===here)blocked.set(lastMove.to,decisions+8);
        lastMove=null;
        const navigate=(goals,reason)=>{
            const a=route(o,goals,new Set([...blocked].filter(([,until])=>until>decisions).map(([k])=>k)));
            if(!a)return null;
            if(a.kind==='move'){const [dx,dy]=dirs.find(d=>d[2]===a.code);lastMove={from:here,to:key(o.x+dx,o.y+dy)};}
            return {...a,reason};
        };
        if(o.depth===0){
            // Real UI transactions; never teleport to storefronts.
            if(shopping&&shopIndex<shopOrder.length){
                const shop=o.townShops.find(s=>s.name===shopOrder[shopIndex]);
                const a=shop&&navigate([shop],`visit ${shop.name}`);
                if(a?.kind==='interact'){shopIndex++;return {...a,kind:'shop',name:shop.name};}
                if(a)return a;
                shopIndex++;
            }
            // Equip known town purchases before dungeon entry.
            const better=o.inventory.filter(i=>i.known&&upgrade(i,o)>0).sort((a,b)=>upgrade(b,o)-upgrade(a,o))[0];
            if(better)return {kind:'use',index:better.index,reason:'equip town upgrade'};
            return navigate(o.stairs.filter(s=>s.direction==='down'),'descend from town')??{kind:'wait',reason:'town route unavailable'};
        }
        const action=tactical(o), danger=o.monsters.some(m=>distance(m,o)<=5);
        if(!danger&&!o.afraid&&!o.blind&&!o.confused&&!o.poisonMs&&o.hp/o.maxHp>=0.8){
            const target=o.inventory.find(i=>!i.known&&i.type!==T.Consumable);
            const identify=o.inventory.find(i=>i.known&&i.effect===E.Identify);
            if(target&&identify)return {kind:'use',index:identify.index,targetIndex:target.index,reason:'identify equipment'};
            if(o.light&&o.light.fuel!==null&&o.light.fuel<100){
                const fuel=o.inventory.find(i=>i.known&&(o.light.name.startsWith('Torch')?i.slot===S.Light&&i.name.startsWith('Torch')&&i.fuel>0:i.effect===E.RefuelLight));
                if(fuel)return {kind:'refuel',index:fuel.index,reason:'refuel light'};
            }
        }
        if(action.kind==='use'||o.afraid||o.paralyzed||o.hp/o.maxHp<0.8||danger||o.poisonMs)return action;
        // A torch is real equipment; replacing an exhausted light uses normal inventory input.
        const light=o.inventory.find(i=>i.known&&i.slot===S.Light);
        if(!o.light&&light)return {kind:'use',index:light.index,reason:'equip light'};
        // At most one planned resupply trip per newly reached maximum depth.
        if(shopping&&maxDepth>lastResupply&&o.gold>=100&&count(o,heals)<1&&count(o,fears)<1&&decisions>=floorDecisions) returning=true;
        if(returning||decisions>=floorDecisions){
            const direction=returning?'up':'down';
            const a=navigate(o.stairs.filter(s=>s.direction===direction),returning?'return to town':'descend');
            if(a)return a;
        }
        return action;
    };
}
// Bounded shopping policy: sell surplus gear, then reserve resources before upgrades.
// Uses only shop display names, visible prices and known item stats.
function selectSale(offers,o){
    return offers.filter(i=>i.price>0&&i.type!==T.Consumable&&i.slot!==S.Light&&(!i.known||upgrade(i,o)<=0))
        .sort((a,b)=>b.price-a.price)[0];
}
function selectPurchase(offers,o){
    const affordable=offers.filter(i=>i.price>0&&i.price<=o.gold);
    for(const [effects,target] of [[fears,1],[heals,2],[escapes,1]]){
        if(count(o,effects)<target){const offer=affordable.filter(i=>effects.includes(i.effect)).sort((a,b)=>a.price-b.price)[0];if(offer)return offer;}
    }
    return affordable.filter(i=>i.type!==T.Consumable&&i.price<=o.gold-15&&upgrade(i,o)>0&&
        !o.inventory.some(j=>j.known&&j.name===i.name)).sort((a,b)=>upgrade(b,o)/b.price-upgrade(a,o)/a.price)[0];
}
module.exports={createProgressionPolicy,selectSale,selectPurchase,route};
