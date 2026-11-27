import { isOriginalUtilityDevice } from "../data/OriginalDeviceCapabilities";
import type { OriginalDeviceKind } from "../data/OriginalDeviceData";
import type { Player } from "../entities/Player";
import type { ExplorationScrollAction } from "./ExplorationScrolls";
import { ORIGINAL_ENERGY_STEP_MS } from "./OriginalEnergy";

interface UtilityWorld {
    explore(action:ExplorationScrollAction):{observed:boolean;message:string};
    teleport(distance:number):boolean;
    illuminate(damage:number,radius:number):void;
}
const unit=10*ORIGINAL_ENERGY_STEP_MS;
const roll=(sides:number,rng:()=>number)=>1+Math.floor(rng()*sides);
/** Source cmd6.cpp do_zap_staff/rod. No charge, knowledge or action mutation here. */
export function applyOriginalDeviceUtility(kind:OriginalDeviceKind,player:Player,world:UtilityWorld,rng:()=>number=Math.random):{observed:boolean;message:string} {
    if(!isOriginalUtilityDevice(kind.id))throw new Error(`Unsupported utility device ${kind.id}`);
    switch(kind.effect){
        case "DETECT_TRAP": return world.explore("detectTraps");
        case "DETECT_GOLD": return world.explore("detectTreasure");
        case "DETECT_ITEM": return world.explore("detectObjects");
        case "DETECT_DOOR": return world.explore("locateStairs");
        case "MAPPING": return world.explore("mapping");
        case "TELEPORTATION": world.teleport(100);return {observed:true,message:"Space twists around you."};
        case "CURE_LIGHT": {const observed=player.heal(roll(8,rng))>0;return {observed,message:observed?"You feel better.":"You notice nothing new."};}
        case "SPEED": {const observed=!player.isHasted;player.hasteRemainingMs=Math.min(10000*unit,player.hasteRemainingMs+(observed?15+roll(30,rng):5)*unit);return {observed,message:observed?"You feel yourself moving faster!":"You notice nothing new."};}
        case "SLOWNESS": {const observed=!player.isSlowed;player.slowRemainingMs=Math.min(10000*unit,player.slowRemainingMs+(15+roll(30,rng))*unit);return {observed,message:observed?"You feel yourself moving slower!":"You notice nothing new."};}
        case "LITE": case "ILLUMINATION": world.illuminate(roll(8,rng)+roll(8,rng),2);return {observed:true,message:"You are surrounded by a white light."};
        case "REMOVE_CURSE": {const observed=player.removeEquipmentCurses();return {observed,message:observed?"The staff glows blue for a moment...":"Nothing happens."};}
        case "RECALL": {const cancelling=player.recallRemainingMs>0;player.recallRemainingMs=cancelling?0:(15+roll(20,rng))*unit;return {observed:true,message:cancelling?"A tension leaves the air around you.":"The air about you becomes charged..."};}
        default: throw new Error(`Unsupported utility device ${kind.id}`);
    }
}
