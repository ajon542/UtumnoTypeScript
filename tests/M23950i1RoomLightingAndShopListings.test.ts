import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import { Room } from "../src/dungeon/Room";
import { TileType, VisibilityState } from "../src/dungeon/Tile";
import { applyOriginalRoomLighting, originalRoomIsLit } from "../src/dungeon/OriginalRoomLighting";
import { VisibilitySystem } from "../src/systems/VisibilitySystem";
import { Player } from "../src/entities/Player";
import { createBaseOriginalWeapon, createMysteryOriginalWeapon, ORIGINAL_WEAPON_KINDS, createBaseOriginalArmor, ORIGINAL_ARMOR_KINDS } from "../src/data/OriginalEquipment";
import { createShopKind } from "../src/shops/ShopConfig";
import { shopListings } from "../src/shops/ShopListings";

test("source room illumination has exact depth dependent probability",()=>{
    for(let depth=1;depth<=26;depth++) {
        const count=Array.from({length:25},(_,i)=>originalRoomIsLit(depth,()=>(i+.5)/25)).filter(Boolean).length;
        expect(count).toBe(Math.max(0,26-depth));
    }
});
test("lit room extends sight but not corridor, occlusion or blindness",()=>{
    const level=new DungeonLevel(30,18,1), room=new Room(3,3,20,9);
    level.rooms.push(room);
    for(let y=3;y<12;y++)for(let x=3;x<23;x++)level.setTileType(x,y,TileType.Floor);
    level.setTileType(23,7,TileType.Floor);
    applyOriginalRoomLighting(level,()=>0);
    const p=new Player(3,3), sight=new VisibilitySystem(level);
    sight.update(p);
    expect(level.getTile(22,11)!.visibility).toBe(VisibilityState.Visible);
    expect(level.getTile(23,7)!.permanentlyLit).toBe(false);
    level.setTileType(10,3,TileType.Wall);sight.update(p);
    expect(level.getTile(18,3)!.visibility).not.toBe(VisibilityState.Visible);
    p.blindnessRemainingMs=300;sight.update(p);
    expect(level.getTile(22,11)!.visibility).toBe(VisibilityState.Explored);
});
test("original shops group plain and unenchanted generated gear without hiding magic or unknown items",()=>{
    const dagger=ORIGINAL_WEAPON_KINDS.find(k=>k.sourceId===43)!;
    const cloak=ORIGINAL_ARMOR_KINDS.find(k=>k.sourceId===123)!;
    const base=createBaseOriginalWeapon(dagger), stock=createShopKind(43,()=>.99,true)!;
    const enchanted=createMysteryOriginalWeapon(dagger,5,()=>.5,"normal",1);enchanted.equipmentKnown=true;
    const unknown=createMysteryOriginalWeapon(dagger,1,()=>.99,"normal",0);
    const rows=shopListings([base,stock,enchanted,unknown,createBaseOriginalArmor(cloak),createShopKind(123,()=>.99,true)!],true);
    expect(rows.map(r=>r.quantity)).toEqual([2,1,1,2]);
});
