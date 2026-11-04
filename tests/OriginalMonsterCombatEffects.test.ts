import { Player } from "../src/entities/Player";
import { Monster, MonsterType } from "../src/entities/Monster";
import { applyOriginalMonsterBlows } from "../src/systems/OriginalMonsterCombat";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";
import { MONSTER_DEFINITIONS } from "../src/data/MonsterConfig";

describe("Original monster combat effects", () => {
    beforeEach(() => {
        setOriginalMonsterMode(true);
    });

    afterEach(() => {
        setOriginalMonsterMode(false);
        jest.restoreAllMocks();
    });

    test("floating eye paralyzes without dealing direct damage", () => {
        // Generate the player's HP before mocking combat randomness.
        const player = new Player(0, 0);

        jest.spyOn(Math, "random").mockReturnValue(0);

        const monster = new Monster(1, 0, MonsterType.FloatingEye, 1);
        expect(monster.originalBlows).toEqual(MONSTER_DEFINITIONS[MonsterType.FloatingEye].originalBlows);

        applyOriginalMonsterBlows(monster, player);

        expect(player.health).toBe(player.maxHealth);
        expect(player.isParalyzed).toBe(true);

        player.updateRegeneration(100);
        expect(player.isParalyzed).toBe(true);

        player.updateRegeneration(10000);
        expect(player.isParalyzed).toBe(false);
    });

    test("poison ticks over time and expires", () => {
        const player = new Player(0, 0);

        player.applyMonsterStatus("POISON");

        for (let i = 0; i < 60; i++) {
            player.updateRegeneration(100);
        }

        expect(player.poisonRemainingMs).toBe(0);
        expect(player.health).toBe(player.maxHealth - 6);
    });
});