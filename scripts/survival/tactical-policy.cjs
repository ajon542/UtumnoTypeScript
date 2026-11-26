'use strict';
const {createCautiousPolicy}=require('./cautious-policy.cjs');
const {createResourcePolicy}=require('./resource-policy.cjs');
const {modules}=require('./headless-runtime.cjs');
const E=modules.ConsumableEffect;
const DIRS=[[0,-1,'Numpad8'],[1,0,'Numpad6'],[0,1,'Numpad2'],[-1,0,'Numpad4'],[-1,-1,'Numpad7'],[1,-1,'Numpad9'],[1,1,'Numpad3'],[-1,1,'Numpad1']];
const dist=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
const moveTo=(o,m,reason)=>({kind:'move',code:DIRS.find(d=>o.x+d[0]===m.x&&o.y+d[1]===m.y)[2],reason});
function createTacticalMovement(){
    const cautious=createCautiousPolicy(), learned=new Map();
    let previous=null, failedRetreats=0, epoch;
    return function decide(o){
        const id=`${o.depth}:${o.seed}`;
        if(epoch!==id){epoch=id;previous=null;failedRetreats=0;}
        const enemies=o.monsters.filter(m=>dist(m,o)<=5), adjacent=enemies.filter(m=>dist(m,o)===1);
        const nearest=Math.min(9,...enemies.map(m=>dist(m,o)));
        const loss=previous?Math.max(0,previous.hp-o.hp):0;
        // A health loss is only a noisy estimate: other damage can occur.
        if(loss&&previous.enemies.length===1&&!previous.poisonMs){
            const name=previous.enemies[0].name;
            learned.set(name,Math.max(learned.get(name)??0,loss));
        }
        if(previous?.retreat&&enemies.length){
            if(loss>0&&nearest<=previous.nearest)failedRetreats++;
            else if(nearest>previous.nearest)failedRetreats=0;
        }
        if(!enemies.length)failedRetreats=0;
        const base=cautious(o);
        previous={hp:o.hp,enemies,poisonMs:o.poisonMs,nearest,retreat:false};
        if(o.dead||o.paralyzed||base.kind==='use')return base;
        const threat=Math.max(loss,...enemies.map(m=>learned.get(m.name)??0),0);
        const known=(...effects)=>effects.map(e=>o.inventory.find(i=>i.known&&i.effect===e)).find(Boolean);
        if(!o.blind&&enemies.length&&threat>0&&o.hp<=2*threat){
            const escape=known(E.Teleport,E.PhaseDoor);
            if(escape)return {kind:'use',index:escape.index,reason:'tactical emergency escape'};
        }
        if(!o.afraid&&base.reason==='retreat'&&adjacent.length===1){
            const enemy=adjacent[0];
            // Finishing a visibly injured enemy may be safer than trying to
            // outrun it. Only override retreat when a single foe is in reach.
            if(enemy.hp/enemy.maxHp<=0.25||failedRetreats>=2){
                return moveTo(o,enemy,'tactical finish or stand ground');
            }
        }
        previous.retreat=base.reason==='retreat'||base.reason==='fear retreat';
        return base;
    };
}
function createTacticalPolicy(options={}){return createResourcePolicy({movement:createTacticalMovement(),tactical:true,...options});}
module.exports={createTacticalPolicy,createTacticalMovement};
