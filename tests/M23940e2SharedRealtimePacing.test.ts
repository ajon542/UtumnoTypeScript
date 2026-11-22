import { PlayerActionClock } from "../src/systems/PlayerActionClock";
import { Monster, MonsterType } from "../src/entities/Monster";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";
import { energyAtSpeed, ORIGINAL_ENERGY_STEP_MS } from "../src/systems/OriginalEnergy";
import { warriorAttackIntervalMs } from "../src/systems/OriginalWarriorMelee";
import { ORIGINAL_WEAPON_KINDS } from "../src/data/OriginalEquipment";
import { Item, ItemType } from "../src/items/Item";

const normalActionMs = ORIGINAL_ENERGY_STEP_MS * 100 / energyAtSpeed(110);

describe("M2.39.40e2 faster shared realtime pacing", () => {
    afterEach(() => setOriginalMonsterMode(false));

    test("one normal-speed action takes 300ms, while speed-to-energy ratios stay original", () => {
        expect(normalActionMs).toBe(300);
        expect(energyAtSpeed(110)).toBe(10);
        expect(energyAtSpeed(100)).toBe(5);
        expect(energyAtSpeed(120)).toBe(20);
        const clock = new PlayerActionClock();
        expect(clock.tryMove()).toBe(true);
        expect(clock.waitMs).toBe(normalActionMs);
        clock.update(normalActionMs - 1);
        expect(clock.tryMove()).toBe(false);
        clock.update(1);
        expect(clock.tryMove()).toBe(true);
    });

    test("normal-speed monster gets one action per normal player movement, not more", () => {
        setOriginalMonsterMode(true);
        const monster = new Monster(0, 0, MonsterType.Kobold);
        const player = new PlayerActionClock();
        expect(player.tryMove()).toBe(true);
        let monsterActions = 0;
        for (let elapsed = ORIGINAL_ENERGY_STEP_MS; elapsed <= normalActionMs; elapsed += ORIGINAL_ENERGY_STEP_MS) {
            if (monster.canAct()) monsterActions++;
            player.update(ORIGINAL_ENERGY_STEP_MS);
            if (elapsed < normalActionMs) expect(player.isReady).toBe(false);
        }
        expect(monsterActions).toBe(1);
        expect(player.isReady).toBe(true);
    });

    test("slow monster has half the normal action rate; two-blow weapon attacks twice per move", () => {
        setOriginalMonsterMode(true);
        const snake = new Monster(0, 0, MonsterType.LargeBrownSnake);
        let moves = 0;
        for (let i = 0; i < 20; i++) if (snake.canAct()) moves++;
        expect(moves).toBe(1);
        const kind = ORIGINAL_WEAPON_KINDS.find(entry => entry.name === "Smallsword")!;
        const weapon = new Item(kind.name, ItemType.Weapon, { originalKindId: kind.sourceId });
        expect(warriorAttackIntervalMs(weapon)).toBe(150);
        const clock = new PlayerActionClock();
        expect(clock.tryAttack(weapon, 18, 16)).toBe(true);
        expect(clock.waitMs).toBe(150);
        clock.update(150);
        expect(clock.tryAttack(weapon, 18, 16)).toBe(true);
    });
});
