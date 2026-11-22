import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import { TileType } from "../src/dungeon/Tile";
import { Monster } from "../src/entities/Monster";
import { MonsterType } from "../src/data/MonsterConfig";
import { Player } from "../src/entities/Player";
import { MonsterSpawner } from "../src/systems/MonsterSpawner";
import { isOriginalMonsterMode, setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";
import { originalMonsterDistance } from "../src/systems/OriginalMonsterAwareness";
import { OriginalDungeonPressure, ORIGINAL_REINFORCEMENT_CHANCE, ORIGINAL_WORLD_PROCESS_INTERVAL, ORIGINAL_TRAP_KINDS } from "../src/systems/OriginalDungeonPressure";
import { PlayerActionClock } from "../src/systems/PlayerActionClock";
import { WARRIOR_BASE_SPEED } from "../src/systems/OriginalWarriorMelee";

const levelOf = (depth=2, width=35): DungeonLevel => {
    const level = new DungeonLevel(width, width, depth);
    for (let y=1; y<width-1; y++) for (let x=1; x<width-1; x++) level.setTileType(x,y,TileType.Floor);
    return level;
};
const sequence = (...v: number[]) => { let i=0; return () => v[i++] ?? .999; };
const setup = (random: () => number = () => .99, depth=2) => {
    const level=levelOf(depth), player=new Player(2,2), monsters: Monster[]=[];
    const spawner=new MonsterSpawner(), pressure=new OriginalDungeonPressure(level,spawner,monsters,player,random);
    return {level,player,monsters,spawner,pressure};
};
const putTrap = (p: OriginalDungeonPressure, x: number, y: number, kind?: typeof ORIGINAL_TRAP_KINDS[number]) =>
    p.traps.set(`${x},${y}`,{x,y,known:false,kind});

describe("M2.39.42 original dungeon encounter pressure",()=>{
    beforeEach(()=>{setOriginalMonsterMode(true); jest.spyOn(console,'log').mockImplementation(()=>{});});
    afterEach(()=>{setOriginalMonsterMode(false);jest.restoreAllMocks();});

    test("source periodic chance is 1 in 160 every ten world ticks",()=>{
        expect(ORIGINAL_REINFORCEMENT_CHANCE).toBe(160);
        expect(ORIGINAL_WORLD_PROCESS_INTERVAL).toBe(10);
        const {pressure}=setup(sequence(...Array(160).fill(.9),0,.9,.9,.9));
        for(let i=0;i<1609;i++) expect(pressure.worldStep()).toEqual([]);
        // 161st eligible world-process tick, 1610 total.
        const spawned=pressure.worldStep();
        expect(spawned.length).toBeGreaterThanOrEqual(1);
    });

    test("periodic enemies must appear more than fifteen original-distance tiles away, awake",()=>{
        const {pressure,player,monsters}=setup(()=>0);
        for(let i=0;i<9;i++) expect(pressure.worldStep()).toEqual([]);
        const spawned=pressure.worldStep();
        expect(spawned.length).toBeGreaterThan(0);
        expect(spawned[0].originalSleep).toBe(0);
        expect(originalMonsterDistance(spawned[0].x,spawned[0].y,player.x,player.y)).toBeGreaterThan(15);
        expect(monsters).toContain(spawned[0]);
        expect(new Set(monsters.map(m=>`${m.x},${m.y}`)).size).toBe(monsters.length);
        expect(monsters.every(m=>!(m.x===player.x&&m.y===player.y))).toBe(true);
    });

    test("initial original placement can approach entry but cannot occupy player",()=>{
        const level=levelOf(1,25);
        const monsters=new MonsterSpawner().spawn(level,2,2);
        expect(monsters.length).toBeGreaterThanOrEqual(17);
        expect(monsters.every(m=>!(m.x===2&&m.y===2))).toBe(true);
    });

    test("traps are source-count 1 or 2 at depths 1–5, start untyped/hidden, and avoid occupied floor",()=>{
        const low=setup(()=>0,1);
        low.pressure.generateTraps([{x:3,y:3}]);
        expect(low.pressure.traps.size).toBe(1);
        const first=[...low.pressure.traps.values()][0];
        expect(first.known).toBe(false); expect(first.kind).toBeUndefined();
        expect([`${low.player.x},${low.player.y}`,"3,3"]).not.toContain(`${first.x},${first.y}`);
        const high=setup(()=>.999,5);high.pressure.generateTraps();
        expect(high.pressure.traps.size).toBe(2);
        expect(ORIGINAL_TRAP_KINDS).toHaveLength(16);
        expect(new Set(ORIGINAL_TRAP_KINDS).size).toBe(16);
    });

    test("initial trap type is decided on first discovery and repeats if stepped on again",()=>{
        const {pressure,player}=setup(()=>0);
        putTrap(pressure,player.x,player.y);
        const first=pressure.triggerAt(player.x,player.y)!;
        const trap=pressure.traps.get(`${player.x},${player.y}`)!;
        expect(first.kind).toBe('TRAP_DOOR');
        expect(first.descend).toBe(true);
        expect(trap.known).toBe(true);
        expect(pressure.triggerAt(player.x,player.y)!.kind).toBe('TRAP_DOOR');
    });

    test("trapdoor advances a floor only after damage, if player survives",()=>{
        const {pressure,player}=setup(()=>0);
        putTrap(pressure,2,2,'TRAP_DOOR');
        const hp=player.health;
        const result=pressure.triggerAt(2,2)!;
        expect(result.descend).toBe(true);expect(result.damage).toBe(2);
        expect(player.health).toBe(hp-2);
    });

    test("blindness, confusion, poison and sleep traps change player statuses",()=>{
        for(const kind of ['GAS_BLIND','GAS_CONFUSE','GAS_POISON','GAS_SLEEP'] as const){
            const {pressure,player}=setup(()=>0);
            putTrap(pressure,2,2,kind);pressure.triggerAt(2,2);
            expect(kind==='GAS_BLIND'?player.isBlind:kind==='GAS_CONFUSE'?player.isConfused:
                kind==='GAS_POISON'?player.poisonRemainingMs>0:player.isParalyzed).toBe(true);
        }
    });

    test("poison, sleep and blindness resistances prevent trap statuses",()=>{
        const {pressure,player}=setup(()=>0);
        player.statusDefenses.poisonResistance=true;player.statusDefenses.freeAction=true;
        player.statusDefenses.blindnessResistance=true;
        for(const kind of ['GAS_POISON','GAS_SLEEP','GAS_BLIND'] as const){
            putTrap(pressure,2,2,kind);pressure.triggerAt(2,2);
        }
        expect(player.poisonRemainingMs).toBe(0);
        expect(player.paralysisRemainingMs).toBe(0);
        expect(player.blindnessRemainingMs).toBe(0);
    });

    test("elemental trap damage uses the same resistance route as monster attacks",()=>{
        const {pressure,player}=setup(()=>0);
        player.statusDefenses.fireImmunity=true;
        putTrap(pressure,2,2,'FIRE');
        expect(pressure.triggerAt(2,2)!.damage).toBe(0);
        putTrap(pressure,2,2,'ACID');
        expect(pressure.triggerAt(2,2)!.damage).toBe(4);
    });

    test("stat-draining darts reduce current STR when hit; armor mitigation does not affect trap damage",()=>{
        const {pressure,player}=setup(()=>0);
        const strength=player.currentStats.str;
        putTrap(pressure,2,2,'DART_STR');
        const out=pressure.triggerAt(2,2)!;
        expect(out.damage).toBe(1);
        expect(player.currentStats.str).toBeLessThan(strength);
    });

    test("slow darts change the shared movement-clock speed without changing action cost",()=>{
        const {pressure,player}=setup(()=>0);
        putTrap(pressure,2,2,'DART_SLOW');
        pressure.triggerAt(2,2);
        expect(player.isSlowed).toBe(true);
        const clock=new PlayerActionClock();const normal=clock.moveActionMs;
        clock.setSpeed(WARRIOR_BASE_SPEED-10);
        expect(clock.moveActionMs).toBeGreaterThan(normal);
        clock.setSpeed(WARRIOR_BASE_SPEED);
        expect(clock.moveActionMs).toBe(normal);
    });

    test("summoning traps consume themselves and add nearby awake enemies",()=>{
        const {pressure,player,monsters}=setup(()=>0);
        putTrap(pressure,2,2,'SUMMON');
        const result=pressure.triggerAt(2,2)!;
        expect(result.addedMonsters.length).toBeGreaterThan(0);
        expect(result.addedMonsters.length).toBeLessThanOrEqual(5);
        expect(monsters.length).toBe(result.addedMonsters.length);
        expect(result.addedMonsters.every(m=>Math.max(Math.abs(m.x-player.x),Math.abs(m.y-player.y))<=4)).toBe(true);
        expect(pressure.traps.get('2,2')!.removed).toBe(true);
        expect(pressure.triggerAt(2,2)).toBeNull();
    });

    test("teleport never places the player in a wall or occupied tile",()=>{
        const {pressure,player,level,monsters}=setup(()=>0);
        monsters.push(new Monster(1,1,MonsterType.NoviceWarrior)); // occupies the first candidate
        putTrap(pressure,2,2,'TELEPORT');
        const result=pressure.triggerAt(2,2)!;
        expect(result.moved).toBe(true);
        expect(level.getTile(player.x,player.y)!.isWalkable).toBe(true);
        expect(monsters.every(m=>m.x!==player.x||m.y!==player.y)).toBe(true);
    });

    test("feather fall prevents pit and trapdoor damage without suppressing descent",()=>{
        const {pressure,player}=setup(()=>0);
        player.statusDefenses.featherFall=true;
        for(const kind of ['OPEN_PIT','SPIKED_PIT','POISON_PIT','TRAP_DOOR'] as const){
            putTrap(pressure,2,2,kind);
            const hp=player.health;
            const result=pressure.triggerAt(2,2)!;
            expect(result.damage).toBe(0);
            expect(player.health).toBe(hp);
            if(kind==='TRAP_DOOR') expect(result.descend).toBe(true);
        }
        expect(player.poisonRemainingMs).toBe(0);
        expect(player.cutSeverity).toBe(0);
    });

    test("wounds cause source-tier bleeding damage on ten-world-tick boundaries",()=>{
        const p=new Player(2,2);
        p.applyOriginalCut(201);
        const hp=p.health;
        p.updateMonsterStatuses(299);
        expect(p.health).toBe(hp);
        p.updateMonsterStatuses(1);
        expect(p.health).toBe(hp-3);
        expect(p.cutSeverity).toBe(200);
    });

    test("blocked floor prevents new monsters instead of hanging the spawn loop",()=>{
        const {level,pressure}=setup(()=>0);
        for(let y=0;y<level.height;y++)for(let x=0;x<level.width;x++)level.setTileType(x,y,TileType.Wall);
        for (let i=0;i<10;i++) expect(pressure.worldStep()).toEqual([]);
    });

    test("the unique registry resets on a new independent run",()=>{
        const {spawner}=setup(()=>0);
        const unique=new Monster(2,2,MonsterType.Grip);
        spawner.uniqueRegistry.track(unique);
        unique.takeDamage(unique.maxHealth);
        expect(spawner.uniqueRegistry.canSpawn(MonsterType.Grip)).toBe(false);
        spawner.uniqueRegistry.reset();
        expect(spawner.uniqueRegistry.canSpawn(MonsterType.Grip)).toBe(true);
    });

    test("no original-mode trap pressure in town; no spawn on town ticks",()=>{
        const {level,player,spawner,monsters}=setup(()=>0);
        const town = new DungeonLevel(level.width,level.height,0);
        const pressure = new OriginalDungeonPressure(town,spawner,monsters,player,()=>0);
        pressure.generateTraps();expect(pressure.traps.size).toBe(0);
        expect(pressure.worldStep()).toEqual([]);
    });
});
