import type { OriginalDeviceKind } from '../data/OriginalDeviceData';
import type { DungeonLevel } from '../dungeon/DungeonLevel';
import type { ProjectionPoint, ProjectionGeometry, ProjectionElement, ProjectionCell } from './OriginalProjection';
import { originalMonsterDistance } from './OriginalMonsterAwareness';
import { VisibilitySystem } from './VisibilitySystem';

export interface DeviceProjectionSpec {
    readonly shape: 'bolt' | 'beam' | 'ball';
    readonly element: ProjectionElement;
    readonly damage: number;
    readonly range: number;
    readonly radius: number;
}
const bolts: Readonly<Record<number, readonly [ProjectionElement, number, number, number]>> = {
    270:['ELEC',3,8,20], 271:['COLD',3,8,20], 272:['FIRE',6,8,20],
    282:['MISSILE',2,6,20], 294:['ACID',5,8,20],
    357:['ELEC',3,8,10], 358:['COLD',5,8,10], 359:['FIRE',8,8,10], 370:['ACID',6,8,10]
};
const balls: Readonly<Record<number, readonly [ProjectionElement,number,number]>> = {
    287:['ELEC',32,2],288:['COLD',48,2],289:['FIRE',72,2],290:['POIS',12,2],291:['ACID',60,2],
    295:['FIRE',100,3],296:['COLD',80,3],366:['ELEC',32,2],367:['COLD',48,2],368:['FIRE',72,2],369:['ACID',60,2]
};
const dragonBreath: readonly (readonly [ProjectionElement,number,number])[] = [
    ['ACID',100,3],['ELEC',80,3],['FIRE',100,3],['COLD',80,3],['POIS',60,3]
];
/** cmd6.cpp do_zap_wand/rod: fixed ball damage, one uniform breath roll. */
export function originalDeviceProjection(kind: OriginalDeviceKind, rng:()=>number=Math.random): DeviceProjectionSpec {
    const ball=kind.id===297?dragonBreath[Math.floor(rng()*5)]:balls[kind.id];
    if(ball){const [element,damage,radius]=ball;return {shape:'ball',element,damage,radius,range:9};}
    const rule=bolts[kind.id];
    if (!rule) throw new Error(`Unsupported projectile device ${kind.id}`);
    const [element,count,sides,beamChance]=rule;
    let damage=0;
    for(let i=0;i<count;i++) damage+=1+Math.floor(rng()*sides);
    return {shape:Math.floor(rng()*100)<beamChance?'beam':'bolt',element,damage,radius:0,range:9};
}
const same=(a:ProjectionPoint,b:ProjectionPoint)=>a.x===b.x&&a.y===b.y;
/** map.cpp mmove2: half-down integer rounding along the major axis.
 * spells1.cpp project: bolts stop at the first monster; beams continue;
 * balls stop at the selected grid or immediately before a wall, not a monster.
 * A ball whose target is beyond MAX_RANGE and is not blocked does not explode.
 * Terrain/LOS treat ordinary closed doors as solid and open doors as passable. */
export function traceDeviceProjection(level:DungeonLevel, origin:ProjectionPoint,target:ProjectionPoint,
    spec:DeviceProjectionSpec,occupied:readonly ProjectionPoint[]):ProjectionGeometry {
    const path:ProjectionPoint[]=[];
    const dx=Math.abs(target.x-origin.x),dy=Math.abs(target.y-origin.y);
    if(!dx&&!dy)return {path,impact:null,cells:[]};
    const sx=Math.sign(target.x-origin.x),sy=Math.sign(target.y-origin.y);
    let impact:ProjectionPoint=origin;
    const ball=spec.shape==='ball';
    let ended=false;
    for(let step=1;step<=spec.range+1;step++){
        const x=origin.x+sx*(dy>dx?Math.floor((step*dx+Math.floor((dy-1)/2))/dy):step);
        const y=origin.y+sy*(dy>dx?step:Math.floor((step*dy+Math.floor((dx-1)/2))/dx));
        const point={x,y}, tile=level.getTile(x,y);
        if(!tile || ball&&!tile.isWalkable){ended=true;break;}
        if(step>spec.range)break;
        path.push(point);impact=point;
        if(!tile.isWalkable || ball&&same(point,target) || spec.shape==='bolt'&&occupied.some(p=>same(p,point))){ended=true;break;}
    }
    if(spec.shape==='beam')return {path,impact:path.length?impact:null,cells:path.map(p=>({...p,distance:0}))};
    if(!ball)return {path,impact:path.length?impact:null,cells:ended&&path.length?[{...impact,distance:0}]:[]};
    if(!ended)return {path,impact:null,cells:[]};
    const cells:ProjectionCell[]=[];
    const sight=new VisibilitySystem(level);
    for(let d=0;d<=spec.radius;d++)for(let y=impact.y-d;y<=impact.y+d;y++)for(let x=impact.x-d;x<=impact.x+d;x++){
        if(x<=0||y<=0||x>=level.width-1||y>=level.height-1)continue;
        if(originalMonsterDistance(impact.x,impact.y,x,y)===d&&sight.hasLineOfSight(impact.x,impact.y,x,y))cells.push({x,y,distance:d});
    }
    return {path,impact,cells};
}
