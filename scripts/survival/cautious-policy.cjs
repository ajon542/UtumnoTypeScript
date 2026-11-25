'use strict';
const {createBasicPolicy}=require('./basic-policy.cjs');
const {modules}=require('./headless-runtime.cjs');
const E=modules.ConsumableEffect;
const DIRS=[[0,-1,'Numpad8'],[1,0,'Numpad6'],[0,1,'Numpad2'],[-1,0,'Numpad4'],[-1,-1,'Numpad7'],[1,-1,'Numpad9'],[1,1,'Numpad3'],[-1,1,'Numpad1']];
const distance=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
const key=(x,y)=>`${x},${y}`;
function createCautiousPolicy(){
    const basic=createBasicPolicy();
    let epoch, last=null, recovering=false, restStart=null, restUntil=0;
    const visited=new Map(), blocked=new Map();
    return function decide(o){
        const nextEpoch=`${o.depth}:${o.seed}`;
        if(epoch!==nextEpoch){epoch=nextEpoch;last=null;recovering=false;restStart=null;restUntil=0;visited.clear();blocked.clear();}
        if(o.dead||o.paralyzed)return {kind:'wait',reason:'cannot act'};
        const here=key(o.x,o.y);
        visited.set(here,(visited.get(here)??0)+1);
        if(last&&last.from===here)blocked.set(last.to,o.frames+120);
        last=null;
        const hp=o.hp/o.maxHp, missing=o.maxHp-o.hp;
        const enemies=o.monsters.filter(m=>distance(m,o)<=5);
        const adjacent=enemies.filter(m=>distance(m,o)<=1);
        const known=(...effects)=>effects.map(effect=>o.inventory.find(i=>i.known&&i.effect===effect)).find(Boolean);
        const use=(item,reason)=>({kind:'use',index:item.index,reason});
        if(o.poisonMs>0){const remedy=known(E.NeutralizePoison,E.SlowPoison);if(remedy)return use(remedy,'treat poison');}
        if(o.afraid){const remedy=known(E.Boldness,E.Heroism,E.BerserkStrength);if(remedy)return use(remedy,'treat fear');}
        if(missing>=6&&(hp<=0.60||(adjacent.length&&hp<=0.75))){
            const heal=missing<=10?known(E.CureLight,E.CureSerious,E.CureCritical,E.Healing,E.Heal):known(E.CureCritical,E.CureSerious,E.Healing,E.CureLight,E.Heal);
            if(heal)return use(heal,'heal');
        }
        if(!o.blind&&hp<=0.30&&enemies.length){const escape=known(E.Teleport,E.PhaseDoor);if(escape)return use(escape,'emergency escape');}
        if(hp<=0.50||o.afraid||adjacent.length>=3)recovering=true;
        if(recovering&&hp>=0.80&&!o.afraid&&adjacent.length<3){recovering=false;restStart=null;}
        if(recovering&&enemies.length){
            restStart=null;
            if(!o.afraid&&adjacent.length===1&&adjacent[0].hp<=3&&enemies.length===1&&o.hp>3)return basic(o);
            const nearest=p=>Math.min(...enemies.map(m=>distance(m,p)));
            const crowd=p=>enemies.filter(m=>distance(m,p)<=1).length;
            const candidates=DIRS.map(dir=>({dir,x:o.x+dir[0],y:o.y+dir[1]})).filter(p=>{
                if(o.tiles[p.y]?.[p.x]!=='.'||o.monsters.some(m=>distance(m,p)===0)||o.chests.some(c=>distance(c,p)===0))return false;
                for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(['<','>'].includes(o.tiles[p.y+dy]?.[p.x+dx]))return false;
                return (blocked.get(key(p.x,p.y))??0)<=o.frames;
            }).map(p=>({...p,score:12*nearest(p)-18*crowd(p)-Math.min(8,visited.get(key(p.x,p.y))??0)})).sort((a,b)=>b.score-a.score);
            const target=candidates[0];
            if(target&&(nearest(target)>nearest(o)||crowd(target)<crowd(o)||o.afraid||adjacent.length>=2||(!adjacent.length&&nearest(target)>=nearest(o)))){
                last={from:here,to:key(target.x,target.y)};
                return {kind:'move',code:target.dir[2],reason:'retreat'};
            }
            if(adjacent.length||o.afraid)return basic(o);
            return {kind:'wait',reason:'hold safe position'};
        }
        // Bounded recovery with a cooldown avoids spending the entire run resting.
        if(recovering&&!enemies.length&&!o.poisonMs&&o.frames>=restUntil){
            if(restStart===null)restStart=o.frames;
            if(o.frames-restStart<480)return {kind:'wait',reason:'recover'};
            recovering=false;restStart=null;restUntil=o.frames+480;
        }
        return basic(o);
    };
}
module.exports={createCautiousPolicy};
