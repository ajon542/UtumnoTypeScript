import type { DungeonLevel } from '../dungeon/DungeonLevel';
import type { Monster } from '../entities/Monster';
import type { Player } from '../entities/Player';
import { originalWeaponTargetFlags } from './OriginalWeaponDamage';
import { originalMonsterDistance } from './OriginalMonsterAwareness';
import { VisibilitySystem } from './VisibilitySystem';

type Point={x:number;y:number};
/** spells2.cpp lite_area(2d15,3), spells1.cpp GF_LITE_WEAK. Unlike
 * GF_LITE, weak light does not harm ordinary creatures or double damage.
 * Room bounds replace original MAP_ROOM flood fill in the current layout. */
export function illuminateOriginalArea(level:DungeonLevel,player:Player,monsters:readonly Monster[],raw:number,rng:()=>number=Math.random,radius=3){
    const sight=new VisibilitySystem(level),blast:Point[]=[],roomCells:Point[]=[];
    const lit=new Set<string>();let tilesLit=0,awakened=0;
    const key=(p:Point)=>`${p.x},${p.y}`;
    const light=(p:Point)=>{const t=level.getTile(p.x,p.y);if(!t)return;if(!lit.has(key(p))){lit.add(key(p));if(!t.permanentlyLit||t.magicallyDarkened)tilesLit++;}t.permanentlyLit=true;t.magicallyDarkened=false;t.naturalRoomLight=false;};
    for(let y=player.y-radius;y<=player.y+radius;y++)for(let x=player.x-radius;x<=player.x+radius;x++){
        if(level.getTile(x,y)&&originalMonsterDistance(x,y,player.x,player.y)<=radius&&sight.hasLineOfSight(player.x,player.y,x,y)){const p={x,y};blast.push(p);light(p);}
    }
    const hits:{monster:Monster;before:number;damage:number;distance:number}[]=[];
    const blastSet=new Set(blast.map(key));
    for(const monster of monsters){
        if(monster.isDead||!blastSet.has(key(monster)))continue;
        const distance=originalMonsterDistance(monster.x,monster.y,player.x,player.y),before=monster.health;
        const flags=originalWeaponTargetFlags(monster.type);
        const damage=flags.includes('HURT_LITE')?Math.floor(raw/(distance+1)):0;
        // Source mon_take_hit wakes even when weak light inflicts zero HP loss.
        if(monster.originalSleep>0){monster.originalSleep=0;awakened++;}
        if(damage>0)monster.takeDamage(damage);
        hits.push({monster,before,damage,distance});
    }
    for(const room of level.rooms){
        if(player.x<room.x||player.x>=room.x+room.width||player.y<room.y||player.y>=room.y+room.height)continue;
        // Room interior plus enclosing walls (not adjoining corridor floors).
        for(let y=room.y-1;y<=room.y+room.height;y++)for(let x=room.x-1;x<=room.x+room.width;x++){
            const t=level.getTile(x,y);if(!t)continue;
            const inside=x>=room.x&&x<room.x+room.width&&y>=room.y&&y<room.y+room.height;
            if(!inside&&t.isWalkable)continue;
            const p={x,y};roomCells.push(p);light(p);
        }
    }
    const roomSet=new Set(roomCells.map(key));
    for(const m of monsters){
        if(m.isDead||m.originalSleep<=0||!roomSet.has(key(m)))continue;
        const flags=originalWeaponTargetFlags(m.type);
        // Exact source order, including the normal 25% fallback for STUPID.
        if((flags.includes('STUPID')&&rng()<.1)||rng()<.25||flags.includes('SMART')){m.originalSleep=0;awakened++;}
    }
    return {blast,tilesLit,roomTiles:roomSet.size,awakened,hits};
}
