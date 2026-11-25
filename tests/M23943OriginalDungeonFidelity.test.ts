import { OriginalDungeonLayout, ORIGINAL_DUNGEON_WIDTH, ORIGINAL_DUNGEON_HEIGHT,
    ORIGINAL_ROOM_ATTEMPTS, ORIGINAL_ROOM_BLOCK } from "../src/dungeon/OriginalDungeonLayout";
import { originalStairArrival, stairApproach } from "../src/dungeon/OriginalStairPlacement";
import { stairAtEntrance } from "../src/systems/StairFootprint";
import { TownGenerator } from "../src/dungeon/TownGenerator";
import { LevelGenerationSystem } from "../src/systems/LevelGenerationSystem";
import { TileType } from "../src/dungeon/Tile";
import { canWalkAt } from "../src/systems/StairCollision";
import { MonsterSpawner } from "../src/systems/MonsterSpawner";
import { MonsterSystem } from "../src/systems/MonsterSystem";
import { Monster, MonsterType } from "../src/entities/Monster";
import { Player } from "../src/entities/Player";
import { OriginalDungeonPressure, ORIGINAL_WORLD_PROCESS_INTERVAL, ORIGINAL_REINFORCEMENT_CHANCE }
    from "../src/systems/OriginalDungeonPressure";
import { crossesInTransit, entersMovingOrigin } from "../src/systems/MovementTransit";

const rand = (seed:number):(()=>number) => {
    let state=seed>>>0;
    return () => {
        state=(Math.imul(state,1664525)+1013904223)>>>0;
        return state/4294967296;
    };
};
const keys = (x:number,y:number): string => `${x},${y}`;

describe("M2.39.43 original dungeon scale, world cadence, and safe movement", () => {

    afterEach(() => jest.restoreAllMocks());

    test("original dimensions and block/room attempt constants match source",()=>{
        expect([ORIGINAL_DUNGEON_WIDTH,ORIGINAL_DUNGEON_HEIGHT]).toEqual([198,66]);
        expect(ORIGINAL_ROOM_BLOCK).toBe(11);
        expect(ORIGINAL_ROOM_ATTEMPTS).toBe(50);
    });

    test("forty seeded levels have connected walkable area, accessible stair approaches and valid borders",()=>{
        for(let seed=1;seed<=40;seed++) {
            const level=new OriginalDungeonLayout(rand(seed)).generate(198,66,1+seed%5);
            expect(level.rooms.length).toBeGreaterThan(10);
            expect(level.rooms.length).toBeLessThanOrEqual(50);
            const upstairs=level.tiles.flat().filter(t=>t.type===TileType.StairsUp);
            const downstairs=level.tiles.flat().filter(t=>t.type===TileType.StairsDown);
            for (const stairs of [upstairs, downstairs]) {
                expect(stairs.length).toBeGreaterThanOrEqual(4);
                expect(stairs.length).toBeLessThanOrEqual(6);
            }
            expect(level.tiles[0].every(t=>t.type===TileType.Wall)).toBe(true);
            expect(level.tiles[65].every(t=>t.type===TileType.Wall)).toBe(true);
            const start=originalStairArrival(level,"up",()=>0);
            const goal=originalStairArrival(level,"down",()=>0);
            expect(canWalkAt(level,start.x,start.y)).toBe(true);
            expect(canWalkAt(level,goal.x,goal.y)).toBe(true);
            const queue=[start],seen=new Set([keys(start.x,start.y)]);
            for(let i=0;i<queue.length;i++) for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
                const x=queue[i].x+dx,y=queue[i].y+dy,k=keys(x,y);
                if(!seen.has(k)&&canWalkAt(level,x,y)){seen.add(k);queue.push({x,y});}
            }
            expect(seen.has(keys(goal.x,goal.y))).toBe(true);
            const all=[...upstairs,...downstairs];
            for (const stair of all) {
                const direction=stair.type===TileType.StairsUp ? "up" : "down";
                const approach = stairApproach(level, stair)!;
                expect(approach).toBeDefined();
                expect(seen.has(keys(approach.x,approach.y))).toBe(true);
                expect(stairAtEntrance(level,approach.x,approach.y,level.depth)).toBe(direction);
                expect(canWalkAt(level,stair.x,stair.y)).toBe(false);
                for (const other of all) if (other!==stair)
                    expect(stairApproach(level,other)).not.toEqual(approach);
            }
            let open=0;
            for(let y=0;y<66;y++) for(let x=0;x<198;x++) if(canWalkAt(level,x,y))open++;
            expect(seen.size).toBe(open);
            expect(open).toBeGreaterThan(2000);
        }
    });

    test("periodic reinforcement rolls only on eligible ten-turn boundaries",()=>{
        const level=new OriginalDungeonLayout(rand(1234)).generate(198,66,1);
        const player=new Player(20,20),monsters:Monster[]=[];
        const spawner=new MonsterSpawner();
        const call=jest.spyOn(spawner,"spawnReinforcement").mockReturnValue([]);
        const random=jest.fn(()=>0);
        const pressure=new OriginalDungeonPressure(level,spawner,monsters,player,random);
        expect(ORIGINAL_WORLD_PROCESS_INTERVAL).toBe(10);
        expect(ORIGINAL_REINFORCEMENT_CHANCE).toBe(160);
        for(let i=0;i<9;i++)expect(pressure.worldStep()).toEqual([]);
        expect(random).not.toHaveBeenCalled();
        pressure.worldStep();
        expect(random).toHaveBeenCalledTimes(1);
        expect(call).toHaveBeenCalledTimes(1);
        for(let i=0;i<9;i++)pressure.worldStep();
        expect(random).toHaveBeenCalledTimes(1);
        pressure.worldStep();
        expect(random).toHaveBeenCalledTimes(2);
        expect(call).toHaveBeenCalledTimes(2);
    });

    test("opposing diagonals cannot visually cross; parallel travel is allowed",()=>{
        const a={from:{x:4,y:4},to:{x:5,y:5}};
        const opposite={from:{x:5,y:4},to:{x:4,y:5}};
        expect(crossesInTransit(a,opposite)).toBe(true);
        expect(crossesInTransit(a,{from:{x:3,y:4},to:{x:4,y:5}})).toBe(false);
        expect(crossesInTransit(a,{from:{x:4,y:5},to:{x:5,y:4}})).toBe(true);
    });

    test("moving from adjacent tiles preserves the origin as occupied",()=>{
        const monster={from:{x:4,y:5},to:{x:5,y:5}};
        expect(entersMovingOrigin(monster,{x:4,y:5})).toBe(true);
        expect(entersMovingOrigin(monster,{x:5,y:5})).toBe(false);
    });

    test("monster cannot enter the player's in-flight origin during approach",()=>{
        const level=new OriginalDungeonLayout(rand(123)).generate(198,66,1);
        // Use a small clear 5x5 patch so no generated wall interferes.
        for(let y=25;y<=29;y++)for(let x=25;x<=29;x++)level.setTileType(x,y,TileType.Floor);
        const player=new Player(28,27);
        const cat=new Monster(26,27,MonsterType.WildCat,1);
        const system=new MonsterSystem(level);
        system.setPlayerInFlight({from:{x:27,y:27},to:{x:28,y:27}});
        jest.spyOn(Math,"random").mockReturnValue(.99);
        for(let i=0;i<15;i++) {
            system.update([cat],player);
            expect(keys(cat.x,cat.y)).not.toBe("27,27");
        }
    });
});
