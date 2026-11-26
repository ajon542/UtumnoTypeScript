'use strict';
const {createCautiousPolicy}=require('./cautious-policy.cjs');
const {modules}=require('./headless-runtime.cjs');
const E=modules.ConsumableEffect,T=modules.ItemType;
const distance=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
const damageScore=w=>w ? w.averageDamage*w.blowsPerRound : 0;
const appearance=i=>i.name.replace(/ \{tried\}$/,'');
const isScroll=i=>i.name.startsWith('Scroll');
// Only player-visible equipment comparisons, appearance, knowledge and status.
// No access to the Game, unseen objects, original item IDs, or hidden effects.
function createResourcePolicy({movement=createCautiousPolicy(),tactical=false,carefulExperiment=false}={}){
    const cautious=movement;
    const experimented=new Set();
    let lastUtility=-Infinity, lastExperiment=-Infinity;
    return function decide(o){
        const action=cautious(o);
        if(o.dead||o.paralyzed||action.kind==='use')return action;
        const hp=o.hp/o.maxHp;
        const nearby=o.monsters.filter(m=>distance(m,o)<=5);
        const safe=!nearby.length&&!o.afraid&&!o.blind&&!o.confused&&!o.poisonMs;
        const known=(...effects)=>effects.map(e=>o.inventory.find(i=>i.known&&i.effect===e)).find(Boolean);
        const use=(i,reason,target)=>({kind:'use',index:i.index,reason,...(target?{targetIndex:target.index}:{})});
        if(o.blind||o.confused){
            const cure=o.confused?known(E.CureSerious,E.CureCritical,E.Healing):known(E.CureLight,E.CureSerious,E.CureCritical,E.Healing);
            if(cure)return use(cure,'remedy status');
        }
        if(action.reason==='retreat'||action.reason==='fear retreat'||action.reason==='hold safe position'||action.reason==='recover'||action.reason==='tactical retreat'||action.reason==='tactical avoid')return action;
        if(safe){
            const upgrades=o.inventory.filter(i=>i.known!==false&&(!carefulExperiment||(!i.name.includes(' {cursed}')&&!modules.isRingSlot(i.slot)))).map(i=>({i,delta:i.type===T.Weapon?damageScore(i)-damageScore(o.equipment.weapon):
                i.type===T.Armor&&modules.EQUIPPABLE_ARMOR_SLOTS.includes(i.slot)?i.defense-(o.equipment.armour[i.slot]?.defense??0):0}))
                .filter(x=>x.delta>0).sort((a,b)=>b.delta-a.delta);
            if(upgrades.length)return use(upgrades[0].i,'equip upgrade');
        }
        const unknown=o.inventory.filter(i=>i.type===T.Consumable&&!i.known);
        const targetFor=scroll=>unknown.filter(i=>i.index!==scroll.index).sort((a,b)=>b.quantity-a.quantity)[0];
        if(safe){
            const identify=known(E.Identify),target=identify&&targetFor(identify);
            if(target)return use(identify,'identify consumable',target);
        }
        if(nearby.length&&hp>=0.65&&!o.afraid){
            const buffs=[!o.buffs.speed&&known(E.Speed),!o.buffs.heroism&&known(E.Heroism),
                !o.blind&&!o.buffs.blessing&&known(E.HolyChant,E.Blessing),
                !o.buffs.berserk&&nearby.length>=2&&known(E.BerserkStrength)];
            const buff=buffs.find(Boolean);if(buff)return use(buff,'combat buff');
        }
        if(safe&&(carefulExperiment?hp>=0.95&&o.frames-lastExperiment>=1200:tactical?hp>=0.55&&o.frames-lastExperiment>=600:hp>=0.9)){
            // Experiment once per appearance. If the actual UI prompts for an
            // Identify target, choose another unknown item without hidden info.
            const mystery=unknown.filter(i=>!i.name.endsWith(' {tried}')&&!experimented.has(appearance(i))&&(carefulExperiment||!tactical||isScroll(i)||hp<=0.85))
                .sort((a,b)=>Number(isScroll(b))-Number(isScroll(a))||b.quantity-a.quantity)[0];
            if(mystery){lastExperiment=o.frames;experimented.add(appearance(mystery));return use(mystery,'experiment',targetFor(mystery));}
        }
        if(safe&&o.frames-lastUtility>=600&&!o.loot.length&&!o.chests.length){
            const utility=known(E.DetectObjects,E.MagicMapping,E.DetectTreasure,E.DetectTraps,E.LocateDoorsStairs,E.Light);
            if(utility){lastUtility=o.frames;return use(utility,'exploration utility');}
        }
        return action;
    };
}
module.exports={createResourcePolicy};
