import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import { Room } from "../src/dungeon/Room";
import { TileType, VisibilityState } from "../src/dungeon/Tile";
import { applyOriginalRoomLighting } from "../src/dungeon/OriginalRoomLighting";
import { VisibilitySystem } from "../src/systems/VisibilitySystem";
import { createOriginalLight } from "../src/data/OriginalLight";
import { Player } from "../src/entities/Player";
import { illuminateOriginalArea } from "../src/systems/OriginalIllumination";
import { darkenOriginalTerrain } from "../src/systems/OriginalUtilitySpells";

function fixture(depth=1) {
    const level=new DungeonLevel(40,24,depth),room=new Room(10,6,20,9);
    level.rooms.push(room);
    for(let y=6;y<15;y++)for(let x=10;x<30;x++)level.setTileType(x,y,TileType.Floor);
    for(let x=2;x<10;x++)level.setTileType(x,10,TileType.Floor);
    applyOriginalRoomLighting(level,()=>0);
    const player=new Player(4,10),torch=createOriginalLight(346)!;
    player.addItem(torch);player.equipItem(torch);
    const sight=new VisibilitySystem(level),tile=(x:number,y:number)=>level.getTile(x,y)!;
    const visible=(x:number,y:number)=>tile(x,y).visibility===VisibilityState.Visible;
    return {level,player,torch,sight,tile,visible};
}

test("corridor approach uses carried light; entry reveals the complete room and boundary in one update",()=>{
    const {player,sight,tile,visible}=fixture();
    sight.update(player);
    expect(visible(10,10)).toBe(false);
    player.x=8;sight.update(player);
    expect(visible(10,10)).toBe(true);
    expect(visible(15,10)).toBe(false);
    expect(tile(15,10).visibility).toBe(VisibilityState.Unexplored);
    player.x=10;sight.update(player);
    for(let y=5;y<=15;y++)for(let x=9;x<=30;x++) {
        if(x===9&&y===10)continue; // corridor, not part of the enclosing walls
        expect(visible(x,y)).toBe(true);
    }
    expect(visible(31,10)).toBe(false);
    player.x=8;sight.update(player);
    expect(tile(29,10).visibility).toBe(VisibilityState.Explored);
});

test("room entry retains interior wall occlusion and blindness",()=>{
    const {level,player,sight,visible}=fixture();
    level.setTileType(12,10,TileType.Wall);
    player.x=10;sight.update(player);
    expect(visible(12,10)).toBe(true);
    expect(visible(13,10)).toBe(false);
    player.blindnessRemainingMs=300;sight.update(player);
    expect(visible(11,11)).toBe(true);
    expect(visible(29,10)).toBe(false);
});

test("darkness clears natural room light including walls; magic relights without the room-entry gate",()=>{
    const {level,player,torch,sight,tile,visible}=fixture();
    player.x=10;sight.update(player);
    darkenOriginalTerrain(level,player);
    expect(tile(30,15).permanentlyLit).toBe(false);
    expect(tile(30,15).naturalRoomLight).toBe(false);
    expect(visible(29,10)).toBe(false);
    illuminateOriginalArea(level,player,[],0,()=>.99);
    sight.update(player);
    expect(visible(29,10)).toBe(true);
    expect(tile(10,10).naturalRoomLight).toBe(false);
    player.x=4;torch.fuel=0;sight.update(player);
    expect(visible(10,10)).toBe(true);
});

test("depth 26 remains dark on entering a room",()=>{
    const {player,sight,tile,visible}=fixture(26);
    player.x=10;sight.update(player);
    expect(visible(14,10)).toBe(true);
    expect(tile(29,10).permanentlyLit).toBe(false);
    expect(visible(29,10)).toBe(false);
});
