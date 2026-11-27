import { MONSTER_DEFINITIONS } from '../data/MonsterConfig';
import type { OriginalDeviceKind } from '../data/OriginalDeviceData';
import type { Monster } from '../entities/Monster';
import type { DungeonLevel } from '../dungeon/DungeonLevel';
import type { ProjectionPoint } from './OriginalProjection';
import { originalMonsterDistance, ORIGINAL_MAX_SIGHT } from './OriginalMonsterAwareness';
import { VisibilitySystem } from './VisibilitySystem';
import { traceDeviceProjection } from './OriginalDeviceProjection';

const roll = (n:number,rng:()=>number)=>1+Math.floor(rng()*n);
export function originalMonsterSaveChance(monsterLevel:number,power:number):number {
    return Math.max(5,Math.min(95,50+3*(monsterLevel-power)));
}
export type MonsterDeviceEffect='heal'|'haste'|'slow'|'sleep'|'confuse'|'teleport';
export function originalMonsterDeviceEffect(kind:OriginalDeviceKind):MonsterDeviceEffect {
    switch(kind.effect){
        case 'HEAL_MONSTER':return 'heal';
        case 'HASTE_MONSTER':case 'HASTE_MONSTERS':return 'haste';
        case 'SLOW_MONSTER':case 'SLOW_MONSTERS':return 'slow';
        case 'SLEEP_MONSTER':case 'SLEEP_MONSTERS':return 'sleep';
        case 'CONFUSE_MONSTER':return 'confuse';
        case 'TELEPORT_AWAY':return 'teleport';
        default:throw new Error(`Unsupported monster device ${kind.id}`);
    }
}
export function originalMonsterDevicePower(effect:MonsterDeviceEffect,level:number,rng:()=>number=Math.random):number {
    if(effect==='heal')return roll(6,rng)+roll(6,rng)+roll(6,rng)+roll(6,rng);
    if(effect==='confuse')return 10;
    if(effect==='teleport')return ORIGINAL_MAX_SIGHT*5;
    return level;
}
/** Source project_hack uses visible geometry, not lit/identified monsters.
 * Use current LOS and MAX_SIGHT; visibility separately controls discovery. */
export function originalMonsterDeviceTargets(level:DungeonLevel,origin:ProjectionPoint,monsters:readonly Monster[],target?:ProjectionPoint,beam=false){
    const alive=monsters.filter(m=>!m.isDead);
    if(!target){const sight=new VisibilitySystem(level);return {path:[],victims:alive.filter(m=>originalMonsterDistance(origin.x,origin.y,m.x,m.y)<=ORIGINAL_MAX_SIGHT&&sight.hasLineOfSight(origin.x,origin.y,m.x,m.y)).sort((a,b)=>a.x-b.x||a.y-b.y)};}
    const geo=traceDeviceProjection(level,origin,target,{shape:beam?'beam':'bolt',element:'MISSILE',damage:0,range:9,radius:0},alive);
    return {path:geo.path,victims:geo.cells.flatMap(c=>alive.filter(m=>m.x===c.x&&m.y===c.y))};
}
/** Bounded equivalent of the source teleport-away annulus selection. The
 * original relaxes its annulus after 500 failed attempts; enumerate legal
 * grids instead, relaxing when none exist. Glyphs are not yet represented. */
export function teleportOriginalDeviceMonster(monster:Monster,player:ProjectionPoint,others:readonly Monster[],level:DungeonLevel,distance:number,rng:()=>number):boolean {
    const occupied=new Set(others.filter(m=>!m.isDead&&m!==monster).map(m=>`${m.x},${m.y}`));
    occupied.add(`${player.x},${player.y}`);
    let max=Math.min(200,distance),min=Math.floor(distance/2);
    while(true){
        const candidates:ProjectionPoint[]=[];
        for(let y=Math.max(1,monster.y-max);y<=Math.min(level.height-2,monster.y+max);y++)for(let x=Math.max(1,monster.x-max);x<=Math.min(level.width-2,monster.x+max);x++){
            const d=originalMonsterDistance(monster.x,monster.y,x,y);
            if(d>0&&d>=min&&d<=max&&level.getTile(x,y)?.isWalkable&&!occupied.has(`${x},${y}`))candidates.push({x,y});
        }
        if(candidates.length){const p=candidates[Math.floor(rng()*candidates.length)];monster.x=p.x;monster.y=p.y;return true;}
        if(max===200&&min===0)return false;
        max=Math.min(200,max*2);min=Math.floor(min/2);
    }
}
/** spells1.cpp project_m: zero-damage player effects wake the victim via
 * mon_take_hit; successful sleep overrides that wake. No XP or hit count. */
export function applyOriginalMonsterDevice(effect:MonsterDeviceEffect,monster:Monster,power:number,seen:boolean,teleport:()=>boolean,rng:()=>number=Math.random):{observed:boolean;applied:boolean;resisted:boolean} {
    if(monster.isDead)return {observed:false,applied:false,resisted:false};
    const race=MONSTER_DEFINITIONS[monster.type], flags=race.originalFlags??[];
    const immune=flags.includes('UNIQUE')||flags.includes('RES_MAGIC');
    const saves=()=>Math.floor(rng()*100)<originalMonsterSaveChance(race.originalDepth??0,power);
    let resisted=false,applied=false;
    monster.originalSleep=0;
    switch(effect){
        case 'heal':monster.health=Math.min(monster.maxHealth,monster.health+power);applied=true;break;
        case 'haste':monster.originalDeviceFast=Math.min(200,monster.originalDeviceFast+10+roll(10,rng));applied=true;break;
        case 'slow':resisted=immune||saves();if(!resisted){monster.originalDeviceSlow=Math.min(200,monster.originalDeviceSlow+10+roll(10,rng));applied=true;}break;
        case 'sleep':resisted=immune||flags.includes('NO_SLEEP')||saves();if(!resisted){monster.originalSleep=500;applied=true;}break;
        case 'confuse':{
            const duration=roll(Math.floor(power/2),rng)+roll(Math.floor(power/2),rng)+roll(Math.floor(power/2),rng)+1;
            resisted=immune||flags.includes('NO_CONF')||saves();
            if(!resisted&&!race.originalSpells?.some(s=>s==='BR_CONF'||s==='BR_CHAO')){
                monster.originalConfusion=Math.min(200,monster.originalConfusion?monster.originalConfusion+Math.floor(duration/2):duration);applied=true;
            }
            break;
        }
        case 'teleport':applied=teleport();break;
    }
    return {observed:seen&&!resisted,applied,resisted};
}
