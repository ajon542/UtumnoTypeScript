'use strict';

// Deliberately small, replaceable first policy. Inputs are player observations
// only: no Game, hidden tile contents, internal IDs or unknown item effects.
const DIRS = [[0,-1,'Numpad8'],[1,0,'Numpad6'],[0,1,'Numpad2'],[-1,0,'Numpad4'],
    [-1,-1,'Numpad7'],[1,-1,'Numpad9'],[1,1,'Numpad3'],[-1,1,'Numpad1']];
const key = (x,y) => `${x},${y}`;
const distance = (a,b) => Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
const tile = (o,x,y) => o.tiles[y]?.[x];

function createBasicPolicy() {
    const visits = new Map();
    const failures = new Map();
    let lastMove = null, epoch = null, turn = 0;
    return function decide(o) {
        // A trap door can change levels even though this policy does not
        // intentionally descend. Discard memories of the old dungeon.
        const nextEpoch = `${o.depth}:${o.seed}`;
        if (epoch !== nextEpoch) { visits.clear(); failures.clear(); lastMove = null; epoch = nextEpoch; }
        turn++;
        const here = key(o.x,o.y);
        visits.set(here,(visits.get(here) ?? 0)+1);
        if (lastMove && lastMove.from === here && lastMove.reason !== 'attack') {
            failures.set(lastMove.to,turn+5);
        }
        lastMove = null;
        if (o.paralyzed || o.dead) return { kind:'wait', reason:'cannot act' };
        const monsters = new Set(o.monsters.map(m=>key(m.x,m.y)));
        const chests = new Set(o.chests.map(c=>key(c.x,c.y)));
        const loot = new Set(o.loot.map(i=>key(i.x,i.y)));
        function traversable(x,y) {
            if (tile(o,x,y) !== '.') return false;
            // The visible stairs are 3x3 footprints. Do not use unseen tiles
            // to infer their presence: a rejected step is ordinary feedback.
            for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) {
                if (['<','>'].includes(tile(o,x+dx,y+dy))) return false;
            }
            return (failures.get(key(x,y)) ?? 0) <= turn;
        }
        function move(dir,reason) {
            const [dx,dy,code]=dir;
            lastMove={from:here,to:key(o.x+dx,o.y+dy),reason};
            return {kind:'move',code,reason};
        }
        if (!o.afraid) {
            const enemy = DIRS.filter(([dx,dy])=>monsters.has(key(o.x+dx,o.y+dy)))
                .sort((a,b)=>{
                    const hp=d=>o.monsters.find(m=>m.x===o.x+d[0]&&m.y===o.y+d[1])?.hp ?? Infinity;
                    return hp(a)-hp(b);
                })[0];
            if (enemy) return move(enemy,'attack');
        }
        if (o.afraid) {
            const safe = DIRS.filter(([dx,dy])=>traversable(o.x+dx,o.y+dy)&&!monsters.has(key(o.x+dx,o.y+dy))&&!chests.has(key(o.x+dx,o.y+dy)));
            const nearest=d=>Math.min(...o.monsters.map(m=>distance(m,{x:o.x+d[0],y:o.y+d[1]})),99);
            safe.sort((a,b)=>nearest(b)-nearest(a));
            if (safe.length) return move(safe[0],'fear retreat');
            return {kind:'wait',reason:'fear, no known retreat'};
        }
        // BFS only on known terrain. Chests and monsters may be targets, but
        // never intermediate nodes. Prioritize visible nearby resources.
        const queue=[{x:o.x,y:o.y,dist:0,first:null}], seen=new Set([here]);
        let best=null;
        for(let head=0;head<queue.length;head++) {
            const node=queue[head], id=key(node.x,node.y);
            if (node.first) {
                const score = (loot.has(id)?90:chests.has(id)?85:monsters.has(id)?45:!visits.has(id)?25:0)
                    - node.dist - 5*(visits.get(id)??0);
                if (!best||score>best.score) best={score,dir:node.first,reason:loot.has(id)?'loot':chests.has(id)?'chest':monsters.has(id)?'approach enemy':'explore'};
                if (chests.has(id)||monsters.has(id)) continue;
            }
            for(const dir of DIRS) {
                const x=node.x+dir[0],y=node.y+dir[1],id=key(x,y);
                if(seen.has(id)||!traversable(x,y)) continue;
                seen.add(id);queue.push({x,y,dist:node.dist+1,first:node.first??dir});
            }
        }
        return best?move(best.dir,best.reason):{kind:'wait',reason:'no known path'};
    };
}
module.exports={createBasicPolicy};
