import { Player } from "../src/entities/Player";
import { Monster, MonsterType } from "../src/entities/Monster";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";
import { PlayerCombatSystem } from "../src/systems/PlayerCombatSystem";
import { GroundItemSystem } from "../src/systems/GroundItemSystem";

describe("player attack feedback", () => {
    afterEach(() => {
        jest.restoreAllMocks();
        setOriginalMonsterMode(false);
    });

    test("animates a registered attack even when it misses, but not while on cooldown", () => {
        setOriginalMonsterMode(true);
        const player = new Player(0, 0); // Roll HP before mocking combat RNG.
        const monster = new Monster(1, 0, MonsterType.GiantYellowCentipede, 1);
        const groundItems = { drop: jest.fn() } as unknown as GroundItemSystem;
        const combat = new PlayerCombatSystem(groundItems);
        const animate = jest.fn();
        const hp = monster.health;
        jest.spyOn(Math, "random").mockReturnValue(0.07); // Original test_hit: percentile 5–9 is an automatic miss.
        expect(combat.attack(player, monster, 1, animate)).toBe(false);
        expect(animate).toHaveBeenCalledTimes(1);
        expect(monster.health).toBe(hp);
        expect(combat.attack(player, monster, 1, animate)).toBe(false);
        expect(animate).toHaveBeenCalledTimes(1);
        combat.update(1000);
        combat.attack(player, monster, 1, animate);
        expect(animate).toHaveBeenCalledTimes(2);
    });
});
