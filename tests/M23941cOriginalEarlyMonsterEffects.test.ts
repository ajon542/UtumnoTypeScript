import { MONSTER_DEFINITIONS, MonsterType } from "../src/data/MonsterConfig";
import { ORIGINAL_EARLY_RACES } from "../src/data/OriginalEarlyMonsterCatalog";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";
import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import { TileType } from "../src/dungeon/Tile";
import { Monster } from "../src/entities/Monster";
import { Player } from "../src/entities/Player";
import { Item, ItemType } from "../src/items/Item";
import { applyOriginalMonsterBlows } from "../src/systems/OriginalMonsterCombat";
import { MonsterSystem } from "../src/systems/MonsterSystem";
import { tryOriginalMonsterSpell, SUPPORTED_EARLY_SPELLS } from "../src/systems/OriginalMonsterSpells";

const level = (): DungeonLevel => {
    const dungeon = new DungeonLevel(28, 28, 3);
    for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) dungeon.setTileType(x, y, TileType.Floor);
    return dungeon;
};
const sequence = (...values: number[]): (() => number) => {
    let i = 0;
    return () => values[i++] ?? 0;
};

const NEW_RACES = [16, 31, 34, 37, 38, 41, 51, 56, 58, 59, 65, 69, 75, 76, 77, 83];

describe("M2.39.41c original shallow melee effects, theft and mana drain", () => {
    beforeEach(() => { setOriginalMonsterMode(true); jest.spyOn(console, "log").mockImplementation(() => {}); });
    afterEach(() => { setOriginalMonsterMode(false); jest.restoreAllMocks(); });

    test("16 new races preserve the source definitions and retain source definitions across later utility monsters", () => {
        const active = Object.values(MONSTER_DEFINITIONS).filter(def => def.originalId !== undefined);
        expect(active).toHaveLength(60);
        const byId = new Map(active.map(def => [def.originalId!, def]));
        for (const id of NEW_RACES) {
            expect(byId.has(id)).toBe(true);
            const def = byId.get(id)!;
            const source = ORIGINAL_EARLY_RACES[id];
            expect(def.originalDepth).toBe(source.nativeDepth);
            expect(def.originalHpDice).toEqual(source.hpDice);
            expect(def.originalBlows).toEqual(source.blows);
            for (const spell of source.spells) expect(SUPPORTED_EARLY_SPELLS).toContain(spell);
        }
        for (const id of [30, 44, 45, 50, 52, 73, 81]) expect(byId.has(id)).toBe(true);
    });

    test("grey mushroom spores confuse on a successful blow; resistance prevents it", () => {
        const p = new Player(9, 9), m = new Monster(10, 9, MonsterType.GreyMushroomPatch);
        expect(m.originalBlows?.[0].effect).toBe("CONFUSE");
        applyOriginalMonsterBlows(m, p, sequence(0, 0, 0));
        expect(p.isConfused).toBe(true);
        p.confusionRemainingMs = 0;
        p.statusDefenses.confusionResistance = true;
        applyOriginalMonsterBlows(m, p, sequence(0, 0, 0));
        expect(p.isConfused).toBe(false);
    });

    test("yellow mushroom spores cause fear unless the player saves", () => {
        const p = new Player(8, 8), m = new Monster(9, 8, MonsterType.YellowMushroomPatch);
        p.statusDefenses.savingThrowPercent = 100;
        p.setStatusRandomSource(() => 0);
        applyOriginalMonsterBlows(m, p, sequence(0, 0, 0));
        expect(p.isAfraid).toBe(false);
        p.statusDefenses.savingThrowPercent = 0;
        applyOriginalMonsterBlows(m, p, sequence(0, 0, 0));
        expect(p.isAfraid).toBe(true);
        expect(p.fearRemainingMs).toBe((3 + 1) * 10 * 30);
    });

    test("melee blindness and confusion use resistance, not a generic saving throw", () => {
        const p = new Player(8, 8);
        p.statusDefenses.savingThrowPercent = 100;
        p.applyOriginalMeleeCondition("BLIND", 2, () => 0);
        p.applyOriginalMeleeCondition("CONFUSE", 2, () => 0);
        expect(p.isBlind).toBe(true);
        expect(p.isConfused).toBe(true);
        p.updateMonsterStatuses(10_000);
        expect(p.isBlind).toBe(false);
        expect(p.isConfused).toBe(false);
    });

    test("elemental hits respect source rounding, immunity and opposition, not ordinary melee AC", () => {
        const p = new Player(5, 5);
        const original = p.health;
        expect(p.takeOriginalElementalDamage("FIRE", 9)).toBe(9);
        p.statusDefenses.fireResistance = true;
        expect(p.takeOriginalElementalDamage("FIRE", 9)).toBe(3);
        p.statusDefenses.fireOpposition = true;
        expect(p.takeOriginalElementalDamage("FIRE", 9)).toBe(1);
        p.statusDefenses.fireImmunity = true;
        expect(p.takeOriginalElementalDamage("FIRE", 9)).toBe(0);
        expect(p.health).toBe(original - 13);
    });

    test("salamander fire and green naga acid hits reach the elemental resolver", () => {
        const p = new Player(9, 9);
        const salamander = new Monster(10, 9, MonsterType.Salamander);
        const acid = new Monster(10, 9, MonsterType.GreenNaga);
        p.statusDefenses.fireImmunity = true;
        const beforeFire = p.health;
        applyOriginalMonsterBlows(salamander, p, sequence(0, 0));
        expect(p.health).toBe(beforeFire);
        const beforeAcid = p.health;
        // Naga's first HURT blow, then 2d6 ACID. Source min damage is 2.
        applyOriginalMonsterBlows(acid, p, sequence(0, 0, 0, 0, 0, 0));
        expect(p.health).toBeLessThanOrEqual(beforeAcid - 2);
    });

    test("radiation eye drains current Strength and deals original 1d6 HP damage", () => {
        const p = new Player(4, 4), m = new Monster(5, 4, MonsterType.RadiationEye);
        const before = p.currentStats.str;
        const index = p.strengthIndex;
        const health = p.health;
        applyOriginalMonsterBlows(m, p, sequence(0, 0));
        expect(p.health).toBe(health - 1);
        expect(p.currentStats.str).toBeLessThanOrEqual(before - 5);
        expect(p.strengthIndex).toBeLessThanOrEqual(index);
        p.statusDefenses.strengthSustain = true;
        const after = p.currentStats.str;
        applyOriginalMonsterBlows(m, p, sequence(0, 0));
        expect(p.currentStats.str).toBe(after);
    });

    test("a low stat drains by one and never drops below three", () => {
        const p = new Player(5, 5);
        p.currentStats.int = 4;
        expect(p.applyOriginalStatDrain("INT")).toBe(true);
        expect(p.currentStats.int).toBe(3);
        expect(p.applyOriginalStatDrain("INT")).toBe(false);
    });

    test("mana drain is harmless to a Warrior at zero mana and heals caster 6 per point when mana exists", () => {
        const dungeon = level();
        const p = new Player(10, 10), eye = new Monster(8, 10, MonsterType.RadiationEye);
        eye.health = Math.max(1, eye.maxHealth - 20);
        const before = eye.health;
        expect(tryOriginalMonsterSpell(eye, p, dungeon, [eye], sequence(0, 0))).toBe(true);
        expect(eye.health).toBe(before);
        p.mana = 6;
        expect(tryOriginalMonsterSpell(eye, p, dungeon, [eye], sequence(0, 0, 0.99))).toBe(true);
        expect(p.mana).toBe(4);
        expect(eye.health).toBe(Math.min(eye.maxHealth, before + 12));
    });

    test("novice rogue steals source-derived gold and requests a post-attack blink", () => {
        const p = new Player(7, 7), rogue = new Monster(8, 7, MonsterType.NoviceRogue);
        p.gold = 90;
        p.setStatusRandomSource(() => 0.99);
        expect(applyOriginalMonsterBlows(rogue, p, sequence(0, 0, 0, 0.99, 0))).toBe(true);
        expect(p.gold).toBe(84);
    });

    test("theft Dexterity saves prevent loss and an empty pouch cannot produce negative gold", () => {
        const p = new Player(7, 7), rogue = new Monster(8, 7, MonsterType.NoviceRogue);
        p.gold = 90;
        p.dexterityIndex = 37;
        expect(applyOriginalMonsterBlows(rogue, p, () => 0)).toBe(false);
        expect(p.gold).toBe(90);
        p.dexterityIndex = 0;
        p.gold = 0;
        expect(applyOriginalMonsterBlows(rogue, p, sequence(0, 0, 0, 0.5, 0))).toBe(true);
        expect(p.gold).toBe(0);
    });

    test("the live monster action loop teleports a gold thief after the attack", () => {
        const dungeon = level();
        const p = new Player(10, 10), rogue = new Monster(11, 10, MonsterType.NoviceRogue);
        p.gold = 100;
        p.setStatusRandomSource(() => 0.99);
        jest.spyOn(Math, "random").mockReturnValue(0.5);
        const system = new MonsterSystem(dungeon);
        for (let i = 0; i < 12; i++) system.update([rogue], p, "original");
        expect(p.gold).toBeLessThanOrEqual(99);
        expect(Math.max(Math.abs(rogue.x - 11), Math.abs(rogue.y - 10))).toBeGreaterThanOrEqual(1);
        expect(dungeon.getTile(rogue.x, rogue.y)?.isWalkable).toBe(true);
    });

    test("an automatically missed status blow never applies effects", () => {
        const p = new Player(8, 8), fungus = new Monster(9, 8, MonsterType.GreyMushroomPatch);
        applyOriginalMonsterBlows(fungus, p, () => 0.07); // source 5–9% guaranteed miss
        expect(p.isConfused).toBe(false);
        expect(p.health).toBe(p.maxHealth);
    });

    test("EAT_FOOD removes a genuine food entry but never consumes healing potions", () => {
        const p = new Player(6, 6);
        const food = new Item("Ration of Food", ItemType.Consumable);
        const potion = new Item("Health Potion", ItemType.Consumable);
        p.addItem(food);
        p.addItem(potion);
        expect(p.eatOriginalFood(() => 1.5 / 23)).toBe(true);
        expect(p.inventory).not.toContain(food);
        expect(p.inventory).toContain(potion);
        expect(p.eatOriginalFood(() => 0)).toBe(false);
    });
});
