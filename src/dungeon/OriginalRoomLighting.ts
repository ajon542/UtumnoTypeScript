import type { DungeonLevel } from "./DungeonLevel";

/** AngbandPlus generate.cpp room_lit: dun_level <= randint(25). */
export function originalRoomIsLit(depth:number, random:()=>number):boolean {
    return depth <= 1 + Math.min(24, Math.max(0, Math.floor(random()*25)));
}

/** Rectangular room metadata substitutes for source MAP_ROOM. Apply after
 * tunnels/stairs so corridor floors outside rooms remain unlit. */
export function applyOriginalRoomLighting(level:DungeonLevel, random:()=>number):void {
    if(level.depth<=0 || level.terrainStyle!=="standard") return;
    for(const room of level.rooms){
        if(!originalRoomIsLit(level.depth,random)) continue;
        for(let y=room.y-1;y<=room.y+room.height;y++) for(let x=room.x-1;x<=room.x+room.width;x++){
            const tile=level.getTile(x,y);
            if(!tile) continue;
            const inside=x>=room.x&&x<room.x+room.width&&y>=room.y&&y<room.y+room.height;
            if(inside||!tile.isWalkable) {
                tile.permanentlyLit=true;
                tile.naturalRoomLight=true;
            }
        }
    }
}
