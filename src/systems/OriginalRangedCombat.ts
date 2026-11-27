import { ORIGINAL_LAUNCHER_HOLD, originalRangedKind } from "../data/OriginalRangedData";
import { compatibleRangedEquipment } from "../data/OriginalRangedKinds";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType } from "../dungeon/Tile";
import { Player } from "../entities/Player";
import { Monster } from "../entities/Monster";
import { Item } from "../items/Item";
import { cloneStockItem } from "../items/ItemFactory";
import { rollOriginalHit, warriorStatToHitBonus } from "./OriginalCombatRules";
import { originalMonsterRendered } from "./OriginalMonsterVisibility";
import { originalWeaponMultiplier, originalWeaponTargetFlags } from "./OriginalWeaponDamage";
import { VisibilitySystem } from "./VisibilitySystem";
import { originalMonsterDistance } from "./OriginalMonsterAwareness";
import { PlayerActionClock } from "./PlayerActionClock";

export interface ShotPosition {x:number;y:number}
export interface FlyingShot extends ShotPosition {
    readonly id:number; readonly ammo:Item; readonly quality:number; readonly rawDamage:number;
    readonly multiplier:number; readonly vx:number; readonly vy:number;
    z:number; vz:number; steps:number;
}
export type ShotEvent =
    | {kind:"ranged-launch"; id:number; ammo:string; launcher:string; quality:number; rawDamage:number; multiplier:number; cooldownMs:number; remaining:number; origin:ShotPosition; target:ShotPosition}
    | {kind:"ranged-hit"|"ranged-miss"; id:number; monster:number; hpLost:number; before:number; after:number; critical:string; multiplier:number; visible:boolean; steps:number}
    | {kind:"ranged-land"; id:number; reason:"edge"|"wall"|"floor"|"hit"|"transition"; outcome:"recovered"|"broken"|"lost"; x:number;y:number; steps:number; chance:number};
export const ORIGINAL_PROJECTILE_SUBSTEPS = 10;
export const ORIGINAL_PROJECTILE_LIMIT = 1024;
export function warriorRangedSkill(level:number):number {return 55+Math.floor(45*level/10);}
export function generalRangedToHit(player:Player):number {
    return player.generalEquipmentToHit+warriorStatToHitBonus(player.strengthIndex,player.dexterityIndex)+player.temporaryToHitBonus;
}
export function rangedQuality(level:number,general:number,ammo:number,launcher:number):number {return warriorRangedSkill(level)+3*(general+ammo+launcher);}
export function rangedCritical(weight:number,plus:number,level:number,damage:number,random:()=>number=Math.random):{damage:number;tier:string} {
    if(Math.floor(random()*5000)+1>weight+4*plus+2*level)return {damage,tier:"none"};
    const severity=weight+Math.floor(random()*500)+1;
    return severity<500?{damage:2*damage+5,tier:"good"}:severity<1000?{damage:2*damage+10,tier:"great"}:{damage:3*damage+15,tier:"superb"};
}
export function originalShotsPerRound(player:Player):number {
    const launcher=player.equippedLauncher;
    if(!launcher||ORIGINAL_LAUNCHER_HOLD[player.strengthIndex]<Math.floor(launcher.weight/10))return 1;
    return 1+player.wornEquipment().filter(i=>i.equipmentProperties?.flags?.includes("XTRA_SHOTS")).length;
}
export function originalLauncherMultiplier(player:Player):number {
    const base=originalRangedKind(player.equippedLauncher?.originalKindId)?.multiplier??1;
    return base+(player.hasEquipmentFlag("XTRA_MIGHT")?1:0);
}
export function missileBreakage(ammo:Item,hit:boolean):number {return (originalRangedKind(ammo.originalKindId)?.family==="arrow"?30:20)*(hit?2:1);}
export function projectileTile(p:ShotPosition):ShotPosition {return {x:Math.floor(p.x+0.5),y:Math.floor(p.y+0.5)};}
export function advanceShot(p:FlyingShot):void {p.x+=p.vx;p.y+=p.vy;p.z+=p.vz;p.vz-=0.001;p.steps++;}

/** Source cmd2.cpp, entity.cpp. One ten-substep group per shared world tick.
 * Magic modifiers and shot rate are derived from worn equipment. */
export class OriginalRangedCombat {
    private shots:FlyingShot[]=[];
    private nextId=1;
    public get active():readonly FlyingShot[]{return this.shots;}
    constructor(private readonly event:(e:ShotEvent)=>void=()=>{}){}
    public rejection(player:Player,clock:PlayerActionClock):string|undefined {
        if(!player.equippedLauncher)return "Equip a launcher first.";
        if(!player.equippedAmmunition?.quantity)return "Equip ammunition first.";
        if(!compatibleRangedEquipment(player.equippedLauncher,player.equippedAmmunition))return "Equip compatible ammunition first.";
        if(player.isDead||player.isParalyzed||!clock.isReady)return "Wait until your next action.";
        if(this.shots.length>=ORIGINAL_PROJECTILE_LIMIT)return "Too many projectiles in flight.";
    }
    public fire(player:Player,clock:PlayerActionClock,target:ShotPosition,random:()=>number=Math.random):boolean {
        if(this.rejection(player,clock)||!Number.isSafeInteger(target.x)||!Number.isSafeInteger(target.y))return false;
        const dx=target.x-player.x,dy=target.y-player.y,n=Math.hypot(dx,dy);
        // Do not consume a round on an accidental self-click (UI safety adaptation).
        if(!n)return false;
        const launcher=player.equippedLauncher!,ammo=player.equippedAmmunition!,multiplier=originalLauncherMultiplier(player);
        if(!ammo.damage)return false;
        const quality=rangedQuality(player.level,generalRangedToHit(player),ammo.toHit,launcher.toHit);
        if(!clock.tryShoot(originalShotsPerRound(player)))return false;
        const missile=cloneStockItem(ammo);missile.quantity=1;
        player.consumeEquippedAmmunition();
        let damage=ammo.damage.bonus+launcher.additionalDamage;
        for(let i=0;i<ammo.damage.count;i++)damage+=Math.floor(random()*ammo.damage.sides)+1;
        const vel=(10+5*multiplier)/59;
        const shot:FlyingShot={id:this.nextId++,ammo:missile,quality,rawDamage:damage*multiplier,multiplier,x:player.x,y:player.y,z:1.75,vz:0,vx:dx/n*vel,vy:dy/n*vel,steps:0};
        this.shots.push(shot);
        this.event({kind:"ranged-launch",id:shot.id,ammo:ammo.name,launcher:launcher.name,quality,rawDamage:shot.rawDamage,multiplier,cooldownMs:clock.waitMs,remaining:player.equippedAmmunition?.quantity??0,origin:{x:player.x,y:player.y},target});
        return true;
    }
    public clear():void {
        for(const p of this.shots)this.event({kind:"ranged-land",id:p.id,reason:"transition",outcome:"lost",...projectileTile(p),steps:p.steps,chance:0});
        this.shots=[];
    }
    public worldStep(level:DungeonLevel,player:Player,monsters:readonly Monster[],drop:(pos:ShotPosition,ammo:Item)=>void,hit:(monster:Monster,hpLost:number)=>void,random:()=>number=Math.random):void {
        if(!this.shots.length)return;
        for(let step=0;step<ORIGINAL_PROJECTILE_SUBSTEPS&&this.shots.length;step++){
            this.shots=this.shots.filter(p=>{
                const old=projectileTile(p);advanceShot(p);const pos=projectileTile(p),tile=level.getTile(pos.x,pos.y);
                if(!tile||pos.x<=0||pos.y<=0||pos.x>=level.width-1||pos.y>=level.height-1)return this.land(p,"edge",pos,level,drop,random);
                if(tile.type===TileType.Wall||tile.type===TileType.DoorClosed)return this.land(p,"wall",old,level,drop,random);
                if(p.z<=0)return this.land(p,"floor",pos,level,drop,random);
                const m=monsters.find(m=>!m.isDead&&m.x===pos.x&&m.y===pos.y);
                if(!m)return true;
                const visible=!player.isBlind&&originalMonsterRendered(m,tile.visibility,player);
                const quality=visible?p.quality:Math.floor((p.quality+1)/2);
                const before=m.health;
                if(!rollOriginalHit(quality,m.originalArmorClass??0,random)){
                    this.event({kind:"ranged-miss",id:p.id,monster:m.type,hpLost:0,before,after:before,critical:"none",multiplier:1,visible,steps:p.steps});return true;
                }
                const mult=originalWeaponMultiplier(p.ammo.equipmentProperties?.flags??[],originalWeaponTargetFlags(m.type)).multiplier;
                const crit=rangedCritical(p.ammo.weight,generalRangedToHit(player)+p.ammo.toHit,player.level,p.rawDamage*mult,random);
                m.originalSleep=0;m.takeDamage(Math.max(0,crit.damage));
                this.event({kind:"ranged-hit",id:p.id,monster:m.type,hpLost:before-m.health,before,after:m.health,critical:crit.tier,multiplier:mult,visible,steps:p.steps});
                hit(m,before-m.health);
                return this.land(p,"hit",pos,level,drop,random);
            });
        }
    }
    private land(p:FlyingShot,reason:"edge"|"wall"|"floor"|"hit",pos:ShotPosition,level:DungeonLevel,drop:(pos:ShotPosition,ammo:Item)=>void,random:()=>number):false {
        const chance=reason==="edge"?0:missileBreakage(p.ammo,reason==="hit");
        let outcome:"recovered"|"broken"|"lost"="lost",where=pos;
        if(reason!=="edge"){
            if(Math.floor(random()*100)<chance)outcome="broken";
            else {
                // Source drop_near: first attempt exact square, then adjacent floor.
                // Existing ground piles can coexist; no items are overwritten.
                const sight=new VisibilitySystem(level);
                for(let k=0;k<20;k++){
                    const d=Math.floor((k+14)/15);
                    const candidates:ShotPosition[]=[];
                    for(let y=pos.y-d;y<=pos.y+d;y++)for(let x=pos.x-d;x<=pos.x+d;x++){
                        if(x<=0||y<=0||x>=level.width-1||y>=level.height-1||!level.getTile(x,y)||originalMonsterDistance(pos.x,pos.y,x,y)>d||!sight.hasLineOfSight(pos.x,pos.y,x,y))continue;
                        candidates.push({x,y});
                    }
                    if(!candidates.length)continue;
                    const candidate=candidates[Math.floor(random()*candidates.length)];
                    if(level.getTile(candidate.x,candidate.y)?.type!==TileType.Floor)continue;
                    where=candidate;drop(candidate,p.ammo);outcome="recovered";break;
                }
            }
        }
        this.event({kind:"ranged-land",id:p.id,reason,outcome,...where,steps:p.steps,chance});return false;
    }
}
