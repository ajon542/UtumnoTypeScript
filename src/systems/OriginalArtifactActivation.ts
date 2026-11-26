import { originalArtifactActivation } from '../data/OriginalArtifactActivations';
import { ORIGINAL_ARTIFACT_BY_ID } from '../data/OriginalArtifactCatalog';
import type { Item } from '../items/Item';
import type { Player } from '../entities/Player';
import type { PlayerActionClock } from './PlayerActionClock';
import type { ProjectionSpec } from './OriginalProjection';
import { ORIGINAL_ENERGY_STEP_MS } from './OriginalEnergy';
import { statIndex } from './WarriorStartingAttributes';

export const ARTIFACT_WORLD_TURN_MS = 10 * ORIGINAL_ENERGY_STEP_MS;
// tables.cpp adj_int_dev, Human r_dev=0, Warrior c_dev=18, x_dev=7.
const INT_DEVICE = [0,0,0,0,0,1,1,1,1,1,1,1,2,2,2,3,3,4,4,5,5,6,6,7,7,8,9,10,11,12,13,14,15,16,17,18,19,20];
const r0=(n:number,rng:()=>number)=>Math.floor(rng()*n);
const roll=(n:number,sides:number,rng:()=>number)=>Array.from({length:n},()=>1+r0(sides,rng)).reduce((a,b)=>a+b,0);
export function originalDeviceSkill(player:Player):number {
    return 18+INT_DEVICE[statIndex(player.effectiveStat('int'))]+Math.floor(7*player.level/10);
}
/** cmd6.cpp use_magic: confusion halves skill, level penalty capped at 50,
 * then the low-skill rescue and randint(chance) checks (USE_DEVICE=3). */
export function rollOriginalDeviceUse(skill:number,depth:number,confused:boolean,rng:()=>number):boolean {
    let chance=(confused?Math.floor(skill/2):skill)-Math.min(depth,50);
    if(chance<3&&r0(3-chance+1,rng)===0)chance=3;
    return chance>=3&&1+r0(chance,rng)>=3;
}
export type ActivationResult={outcome:'unavailable'|'busy'|'failed'|'charging'|'activated'; message:string; projection?:ProjectionSpec; illuminationDamage?:number};
/** Shared paid action. Target selection happens before invoking this boundary.
 * A failed device roll or a charging item still spends the original 100 energy. */
export function activateOriginalArtifact(player:Player,item:Item,clock:PlayerActionClock,rng:()=>number=Math.random):ActivationResult {
    const definition=originalArtifactActivation(item.originalArtifactId);
    const artifact=item.originalArtifactId===undefined?undefined:ORIGINAL_ARTIFACT_BY_ID.get(item.originalArtifactId);
    if(!definition||!artifact||!item.equipmentKnown||!player.isEquipped(item)||player.isDead||player.isParalyzed)
        return {outcome:'unavailable',message:'You cannot activate that item.'};
    if(!clock.tryMove())return {outcome:'busy',message:'Wait until your next action.'};
    if(!rollOriginalDeviceUse(originalDeviceSkill(player),artifact.depth,player.isConfused,rng))
        return {outcome:'failed',message:'You failed to activate it properly.'};
    if(item.activationTimeout) return {outcome:'charging',message:'It whines, glows and fades...'};
    let projection:ProjectionSpec|undefined;
    let illuminationDamage:number|undefined;
    switch(definition.effect){
        case 'illumination': illuminationDamage=roll(2,15,rng);break;
        case 'bolt': projection={shape:'bolt',element:definition.element,damage:definition.flat??roll(...definition.dice,rng),range:9,radius:0};break;
        case 'opposition':
            for(const key of ['acid','elec','fire','cold','poison'] as const){
                player[`${key}OppositionRemainingMs`]+=(21+r0(20,rng))*ARTIFACT_WORLD_TURN_MS;
            }break;
        case 'heal': player.heal(roll(4,8,rng));player.cutSeverity=Math.max(0,Math.floor(player.cutSeverity/2)-50);break;
        case 'haste': player.hasteRemainingMs+=(player.isHasted?5:21+r0(20,rng))*ARTIFACT_WORLD_TURN_MS;break;
    }
    item.activationTimeout=definition.recharge+(definition.extraRecharge?r0(definition.extraRecharge,rng):0);
    return {outcome:'activated',message:`Activated: ${definition.label}.`,projection,illuminationDamage};
}
