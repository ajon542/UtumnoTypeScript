import { PlayerActionClock } from "../src/systems/PlayerActionClock";
import { ORIGINAL_ENERGY_STEP_MS } from "../src/systems/OriginalEnergy";
import { Item, ItemType } from "../src/items/Item";
import { ORIGINAL_WEAPON_KINDS } from "../src/data/OriginalEquipment";
import { warriorAttackIntervalMs } from "../src/systems/OriginalWarriorMelee";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";

function weapon(name: string): Item {
    const kind = ORIGINAL_WEAPON_KINDS.find(entry => entry.name === name)!;
    return new Item(name, ItemType.Weapon, { originalKindId: kind.sourceId });
}

const normalActionMs = ORIGINAL_ENERGY_STEP_MS * 10;

describe("M2.39.40e shared original player action economy", () => {
    afterEach(() => setOriginalMonsterMode(false));

    test("a move delays the next move for one normal-speed monster action", () => {
        const clock = new PlayerActionClock();
        expect(clock.tryMove()).toBe(true);
        expect(clock.tryMove()).toBe(false);
        expect(clock.tryStairs()).toBe(false);
        clock.update(normalActionMs - 1);
        expect(clock.isReady).toBe(false);
        clock.update(1);
        expect(clock.tryMove()).toBe(true);
        expect(clock.waitMs).toBe(normalActionMs);
    });

    test("moving and melee consume a *shared* clock in either order", () => {
        const clock = new PlayerActionClock();
        const broadsword = weapon("Broadsword");
        expect(clock.tryAttack(broadsword, 18, 16)).toBe(true);
        expect(clock.tryMove()).toBe(false);
        clock.update(normalActionMs);
        expect(clock.tryMove()).toBe(true);
        expect(clock.tryAttack(broadsword, 18, 16)).toBe(false);
    });

    test("attack cost matches source-derived weapon blows and existing combat interval", () => {
        const dagger = weapon("Dagger");
        const broadsword = weapon("Broadsword");
        const clock = new PlayerActionClock();
        expect(clock.tryAttack(dagger, 18, 16)).toBe(true);
        expect(clock.waitMs).toBeCloseTo(warriorAttackIntervalMs(dagger, 110, 18, 16), 8);
        const daggerDelay = clock.waitMs;
        expect(daggerDelay).toBeLessThan(normalActionMs);
        clock.update(daggerDelay);
        expect(clock.tryAttack(broadsword, 18, 16)).toBe(true);
        expect(clock.waitMs).toBeCloseTo(warriorAttackIntervalMs(broadsword, 110, 18, 16), 8);
    });

    test("stairs cost one full move but don't delay level generation itself", () => {
        const clock = new PlayerActionClock();
        expect(clock.tryStairs()).toBe(true);
        expect(clock.waitMs).toBe(normalActionMs);
        // The level transition is synchronous; only the *next action* has debt.
        expect(clock.tryStairs()).toBe(false);
        expect(clock.tryMove()).toBe(false);
        clock.update(normalActionMs);
        expect(clock.tryMove()).toBe(true);
    });

    test("failed actions do not spend energy and waiting never banks an action burst", () => {
        const clock = new PlayerActionClock();
        clock.update(50000);
        expect(clock.tryMove()).toBe(true);
        expect(clock.tryMove()).toBe(false);
        clock.update(50000);
        expect(clock.tryMove()).toBe(true);
        expect(clock.tryMove()).toBe(false);
    });

    test("player speed shares the original energy table, with faster speed gaining energy sooner", () => {
        const normal = new PlayerActionClock(110);
        const fast = new PlayerActionClock(120);
        expect(normal.tryMove()).toBe(true);
        expect(fast.tryMove()).toBe(true);
        expect(fast.waitMs).toBeLessThan(normal.waitMs);
    });

    test("reset after permadeath allows a new character to act immediately", () => {
        const clock = new PlayerActionClock();
        expect(clock.tryMove()).toBe(true);
        clock.reset();
        expect(clock.isReady).toBe(true);
        expect(clock.tryMove()).toBe(true);
    });
});
