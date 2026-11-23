/** M2.39.46a: regressions reported during the no-dev-tools survival playtest.
 * Preserve native eight-way movement and original per-action pacing. */
jest.mock("pixi.js", () => ({
    Application: class {}, Container: class {}, Graphics: class {}, Sprite: class {},
    Text: class {}, Texture: class {}, Assets: {}, Rectangle: class {},
    AnimatedSprite: class {}, Ticker: class {}
}));

import { Game } from "../src/core/Game";
import { MonsterRendererManager } from "../src/rendering/MonsterRendererManager";
import { MovementSystem } from "../src/systems/MovementSystem";
import { MonsterSystem } from "../src/systems/MonsterSystem";
import { PlayerActionClock } from "../src/systems/PlayerActionClock";
import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import { TileType } from "../src/dungeon/Tile";
import { ItemIdentification } from "../src/systems/ItemIdentification";
import { createOriginalConsumable, originalConsumableKind } from "../src/data/OriginalConsumables";
import { INVENTORY_LAYOUT } from "../src/rendering/InventoryLayout";
import { sweptDistanceSquared, visuallyCrosses } from "../src/systems/MovementTransit";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";
import { TILE_SIZE } from "../src/core/GameConfig";

const moving = (fx:number,fy:number,tx:number,ty:number) => ({
    from:{x:fx,y:fy}, to:{x:tx,y:ty}
});
const openLevel = (): DungeonLevel => {
    const level = new DungeonLevel(9,9,1);
    for(let y=0;y<9;y++)for(let x=0;x<9;x++)level.setTileType(x,y,TileType.Floor);
    return level;
};
function harness() {
    const game=Object.create(Game.prototype) as any;
    game.player={x:3,y:3,isParalyzed:false};
    game.playerActionClock=new PlayerActionClock();
    game.monsters=[];
    game.depth=1;
    game.playerRenderer={
        position:{x:3*TILE_SIZE,y:3*TILE_SIZE},
        setDirection:jest.fn(),tweenToEntity:jest.fn()
    };
    game.movementSystem=new MovementSystem(openLevel());
    game.treasureChestSystem={getChestAt:()=>null};
    return game;
}

describe("M2.39.46a survival-playtest regressions",()=>{
    beforeEach(()=>setOriginalMonsterMode(true));
    afterEach(()=>setOriginalMonsterMode(false));

    test("diagonal sweep grazing a stationary adjacent monster is unsafe, cardinal adjacency remains allowed",()=>{
        expect(sweptDistanceSquared(moving(3,3,4,4),moving(4,3,4,3))).toBeCloseTo(.5);
        expect(visuallyCrosses(moving(3,3,4,4),moving(4,3,4,3))).toBe(true);
        expect(visuallyCrosses(moving(3,3,4,3),moving(4,4,4,4))).toBe(false);
        expect(visuallyCrosses(moving(3,3,4,4),moving(4,3,3,4))).toBe(true);
    });

    test("Game blocks a diagonal near-miss without spending the player's movement action",()=>{
        const game=harness();
        game.monsters=[{x:4,y:3,isDead:false}];
        game.movePlayer(1,1);
        expect([game.player.x,game.player.y]).toEqual([3,3]);
        expect(game.playerActionClock.waitMs).toBe(0);
        expect(game.playerRenderer.tweenToEntity).not.toHaveBeenCalled();
        game.movePlayer(0,1);
        expect([game.player.x,game.player.y]).toEqual([3,4]);
    });

    test("turning mid-step can't redirect a visible player path through a monster",()=>{
        const game=harness();
        game.movePlayer(0,1);
        game.playerRenderer.position={x:3*TILE_SIZE,y:3.1*TILE_SIZE};
        game.monsters=[{x:4,y:3,isDead:false}];
        expect(game.redirectPlayerStep(1,1)).toBe(false);
        expect([game.player.x,game.player.y]).toEqual([3,4]);
    });

    test("MonsterSystem prevents crossing the player's in-flight diagonal corner",()=>{
        const system=new MonsterSystem(openLevel()) as any;
        system.setPlayerInFlight(moving(3,3,4,4));
        expect(system.blockedByPlayerMotion(4,2,4,3)).toBe(true);
        expect(system.blockedByPlayerMotion(4,2,5,2)).toBe(false);
        system.setPlayerInFlight(null);
        expect(system.blockedByPlayerMotion(4,2,4,3)).toBe(false);
    });

    test("active monster render motion is checked against the player's swept path",()=>{
        const manager=Object.create(MonsterRendererManager.prototype) as any;
        const monster={isDead:false};
        manager.activeTransits=new Map([[monster,moving(4,3,4,4)]]);
        manager.renderers=new Map([[monster,{position:{x:4*TILE_SIZE,y:3*TILE_SIZE}}]]);
        expect(manager.crossesMovingMonster({x:3,y:3},{x:4,y:4})).toBe(true);
        expect(manager.crossesMovingMonster({x:1,y:1},{x:2,y:1})).toBe(false);
    });

    test("inventory shield and three footer text rows stay inside their panels",()=>{
        const {equipment,footer,portrait,shield,footerName,footerDetail,footerSpeed}=INVENTORY_LAYOUT;
        expect(shield.y+shield.height).toBeLessThanOrEqual(equipment.bottom);
        expect(shield.labelY+12).toBeLessThan(equipment.bottom);
        expect(portrait.y+portrait.height).toBeLessThan(shield.y);
        expect(footerName.y+footerName.size).toBeLessThan(footerDetail.y);
        expect(footerDetail.y+footerDetail.size).toBeLessThan(footerSpeed.y);
        expect(footerSpeed.y+footerSpeed.size+3).toBeLessThan(footer.bottom);
    });

    test("a new character has independent identification and a fresh randomized mapping",()=>{
        const potion=createOriginalConsumable(originalConsumableKind(237)!)!;
        const a=new ItemIdentification(()=>0.03);
        const b=new ItemIdentification(()=>0.98);
        const nameA=a.displayName(potion);
        expect(a.isKnown(potion)).toBe(false);
        a.identify(potion);
        expect(a.isKnown(potion)).toBe(true);
        expect(b.isKnown(potion)).toBe(false);
        expect(b.displayName(potion)).not.toBe(potion.name);
        expect(b.displayName(potion)).not.toBe(nameA);
        // Reloading the same knowledge object keeps the appearance stable.
        expect(a.displayName(potion)).toBe(potion.name);
    });
});
