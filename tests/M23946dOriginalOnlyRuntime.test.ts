import { MonsterType, MONSTER_DEFINITIONS } from "../src/data/MonsterConfig";
import { Monster } from "../src/entities/Monster";
import { rollMonsterType } from "../src/data/MonsterSpawnSelection";
import { LevelGenerationSystem } from "../src/systems/LevelGenerationSystem";
import { TownGenerator } from "../src/dungeon/TownGenerator";
import { ORIGINAL_DUNGEON_WIDTH, ORIGINAL_DUNGEON_HEIGHT } from "../src/dungeon/OriginalDungeonLayout";
import { createStartingPlayer } from "../src/systems/PlayerCreationSystem";
import { MonsterSpawner } from "../src/systems/MonsterSpawner";

/** The imported AngbandPlus game is the only runtime monster implementation. */
describe("M2.39.46d single original-monster runtime", () => {
    test("race IDs remain stable and all active definitions have original stats", () => {
        expect(MonsterType.GreyMold).toBe(3);
        for (const value of Object.values(MonsterType)) {
            if (typeof value !== "number") continue;
            const definition = MONSTER_DEFINITIONS[value as MonsterType];
            expect(definition.originalId).toEqual(expect.any(Number));
            expect(definition.originalHpDice).toBeDefined();
            expect(definition.originalSpeed).toEqual(expect.any(Number));
        }
    });
    test("standard game generates 198x66 original dungeons", () => {
        const system = new LevelGenerationSystem(new TownGenerator());
        const { level } = system.generate(1,"up",createStartingPlayer(0,0));
        expect(level.width).toBe(ORIGINAL_DUNGEON_WIDTH);
        expect(level.height).toBe(ORIGINAL_DUNGEON_HEIGHT);
    });
    test("monster allocation only creates races from original source data", () => {
        const type = rollMonsterType(1, () => 0.3);
        const monster = new Monster(4,4,type,1);
        expect(MONSTER_DEFINITIONS[monster.type].originalId).toBeDefined();
        expect(monster.originalArmorClass).toBeDefined();
        expect(monster.maxHealth).toBeGreaterThan(0);
        expect(monster.originalExperienceNumerator).toBeDefined();
    });
    test("dungeon spawner produces only source races", () => {
        const system = new LevelGenerationSystem(new TownGenerator());
        const { level, player } = system.generate(1,"up");
        const spawned = new MonsterSpawner().spawn(level,player.x,player.y);
        expect(spawned.length).toBeGreaterThan(0);
        for (const monster of spawned) expect(MONSTER_DEFINITIONS[monster.type].originalId).toBeDefined();
    });
});
