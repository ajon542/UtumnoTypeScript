import { MONSTER_DEFINITIONS, MonsterType } from "../src/data/MonsterConfig";
import { ORIGINAL_EARLY_RACES } from "../src/data/OriginalEarlyMonsterCatalog";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";
import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import { TileType } from "../src/dungeon/Tile";
import { Monster } from "../src/entities/Monster";
import { Player } from "../src/entities/Player";
import { MonsterSystem } from "../src/systems/MonsterSystem";
import { tryOriginalMonsterSpell, blinkOriginalMonster, ORIGINAL_SPELL_RANGE, SUPPORTED_EARLY_SPELLS } from "../src/systems/OriginalMonsterSpells";
import { VisibilitySystem } from "../src/systems/VisibilitySystem";
import { ORIGINAL_ENERGY_STEP_MS } from "../src/systems/OriginalEnergy";
import { CombatSystem } from "../src/systems/CombatSystem";
import { PlayerCombatSystem } from "../src/systems/PlayerCombatSystem";

const grid = (w = 28, h = 28): DungeonLevel => {
    const level = new DungeonLevel(w, h, 2);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) level.setTileType(x, y, TileType.Floor);
    return level;
};
const sequence = (...values: number[]): (() => number) => {
    let i = 0;
    return () => values[i++] ?? 0;
};

describe("M2.39.41b original shallow monster spells and timed statuses", () => {
    beforeEach(() => { setOriginalMonsterMode(true); jest.spyOn(console, "log").mockImplementation(() => {}); });
    afterEach(() => { setOriginalMonsterMode(false); jest.restoreAllMocks(); });

    test("original caster spell lists/frequencies remain source-derived", () => {
        const ids = [35, 36, 67, 68, 74];
        expect(Object.values(MONSTER_DEFINITIONS).filter(x => x.originalId !== undefined)).toHaveLength(60);
        for (const id of ids) {
            const def = Object.values(MONSTER_DEFINITIONS).find(x => x.originalId === id);
            const source = ORIGINAL_EARLY_RACES[id];
            expect(def?.originalSpells).toEqual(source.spells);
            expect(def?.originalSpellFrequency).toBe(source.spellFrequency);
            for (const spell of source.spells) expect(SUPPORTED_EARLY_SPELLS).toContain(spell);
        }
        const active = new Set(Object.values(MONSTER_DEFINITIONS).map(x => x.originalId));
        expect(active.has(30)).toBe(true); // SHRIEK now implemented.
        expect(active.has(65)).toBe(true); // LOSE_STR and DRAIN_MANA now implemented.
    });

    test("source max spell range 9 and LOS prevent casting and preserve RNG", () => {
        const level = grid();
        const player = new Player(11, 10);
        const mage = new Monster(1, 10, MonsterType.NoviceMage);
        const noDraw = jest.fn(() => 0);
        expect(ORIGINAL_SPELL_RANGE).toBe(9);
        expect(tryOriginalMonsterSpell(mage, player, level, [mage], noDraw)).toBe(false);
        expect(noDraw).not.toHaveBeenCalled();
        player.x = 9;
        level.setTileType(5, 10, TileType.Wall);
        expect(tryOriginalMonsterSpell(mage, player, level, [mage], noDraw)).toBe(false);
        expect(noDraw).not.toHaveBeenCalled();
        level.setTileType(5, 10, TileType.Floor);
        expect(tryOriginalMonsterSpell(mage, player, level, [mage], () => 0.99)).toBe(false);
        expect(player.health).toBe(player.maxHealth);
    });

    test("magic missile and ranger arrow use exact source dice and bypass melee armour", () => {
        const level = grid(), player = new Player(7, 7);
        const mage = new Monster(4, 7, MonsterType.NoviceMage);
        const before = player.health;
        // 8% casting roll, select MISSILE (4th), then 2d6 maximum rolls.
        expect(tryOriginalMonsterSpell(mage, player, level, [mage], sequence(0, 0.99, 0.99, 0.99))).toBe(true);
        expect(player.health).toBe(before - 12); // native depth 2; + floor(2/3) = 0
        const ranger = new Monster(4, 7, MonsterType.NoviceRanger);
        const beforeArrow = player.health;
        expect(tryOriginalMonsterSpell(ranger, player, level, [ranger], sequence(0, 0, 0, 0, 0))).toBe(true);
        expect(player.health).toBe(beforeArrow - 3);
    });

    test("blindness affects vision, resists on source resistance/save and expires on world clock", () => {
        const level = grid(), player = new Player(7, 7);
        const mage = new Monster(4, 7, MonsterType.NoviceMage);
        const sight = new VisibilitySystem(level);
        sight.update(player);
        player.statusDefenses.blindnessResistance = true;
        expect(tryOriginalMonsterSpell(mage, player, level, [mage], sequence(0, 0.3))).toBe(true);
        expect(player.isBlind).toBe(false);
        player.statusDefenses.blindnessResistance = false;
        player.statusDefenses.savingThrowPercent = 100;
        expect(tryOriginalMonsterSpell(mage, player, level, [mage], sequence(0, 0.3))).toBe(true);
        expect(player.isBlind).toBe(false);
        player.statusDefenses.savingThrowPercent = 0;
        expect(tryOriginalMonsterSpell(mage, player, level, [mage], sequence(0, 0.3, 0))).toBe(true);
        expect(player.blindnessRemainingMs).toBe(12 * ORIGINAL_ENERGY_STEP_MS * 10);
        sight.update(player);
        expect(level.getTile(8, 7)?.visibility).not.toBe(2); // not Visible
        player.updateMonsterStatuses(player.blindnessRemainingMs);
        expect(player.isBlind).toBe(false);
        sight.update(player);
        expect(level.getTile(8, 7)?.visibility).toBe(2);
    });

    test("confusion perturbs movement; fear blocks combat via player flag and clears", () => {
        const level = grid(), player = new Player(7, 7);
        const mage = new Monster(4, 7, MonsterType.NoviceMage);
        const paladin = new Monster(4, 8, MonsterType.NovicePaladin);
        expect(tryOriginalMonsterSpell(mage, player, level, [mage], sequence(0, 0.6, 0))).toBe(true);
        expect(player.isConfused).toBe(true);
        expect(player.confusedMovement(1, 0, () => 0)).toEqual([-1,-1]);
        expect(tryOriginalMonsterSpell(paladin, player, level, [paladin], sequence(0, 0, 0))).toBe(true);
        expect(player.isAfraid).toBe(true);
        player.updateMonsterStatuses(10_000);
        expect(player.isConfused).toBe(false);
        expect(player.isAfraid).toBe(false);
    });

    test("fear blocks browser and headless melee and still spends the attack action", () => {
        const player = new Player(3,3), monster = new Monster(4,3,MonsterType.NoviceWarrior);
        player.applyOriginalSpellStatus("SCARE", 4);
        const before = monster.health;
        const random = jest.spyOn(Math, "random");
        expect(new CombatSystem().attack(player,monster)).toBe(false);
        expect(monster.health).toBe(before);
        expect(random).not.toHaveBeenCalled();
        const combat = new PlayerCombatSystem({ drop: jest.fn() } as any);
        const onAttack = jest.fn();
        expect(combat.attack(player,monster,1,onAttack)).toBe(false);
        expect(onAttack).toHaveBeenCalledTimes(1);
        expect(monster.health).toBe(before);
    });

    test("cause wounds saves before direct damage; priest healing uses native level x 6", () => {
        const level = grid(), player = new Player(7, 7);
        const paladin = new Monster(4, 7, MonsterType.NovicePaladin);
        player.statusDefenses.savingThrowPercent = 100;
        expect(tryOriginalMonsterSpell(paladin, player, level, [paladin], sequence(0, 0.99))).toBe(true);
        expect(player.health).toBe(player.maxHealth);
        player.statusDefenses.savingThrowPercent = 0;
        const initial = player.health;
        expect(tryOriginalMonsterSpell(paladin, player, level, [paladin], sequence(0, 0.99, 0, 0, 0))).toBe(true);
        expect(player.health).toBe(initial - 3);
        const priest = new Monster(4, 7, MonsterType.NovicePriest);
        priest.takeDamage(Math.min(8, priest.maxHealth - 1));
        const injured = priest.health;
        expect(tryOriginalMonsterSpell(priest, player, level, [priest], sequence(0, 0))).toBe(true);
        expect(priest.health).toBe(Math.min(priest.maxHealth, injured + 12));
    });

    test("blink lands on a walkable unoccupied tile within 10 and never overlaps player", () => {
        const level = grid(15, 15);
        const player = new Player(7, 7);
        const mage = new Monster(5, 5, MonsterType.NoviceMage);
        const other = new Monster(0, 0, MonsterType.Jackal);
        // Only two floor tiles are left open, the monster's current tile and one.
        for (let y=0; y < 15; y++) for (let x=0; x < 15; x++) level.setTileType(x, y, TileType.Wall);
        level.setTileType(5, 5, TileType.Floor);
        level.setTileType(10, 10, TileType.Floor);
        const success = blinkOriginalMonster(mage, player, [mage, other], level, () => 0);
        expect(success).toBe(true);
        expect([mage.x, mage.y]).toEqual([10,10]);
        expect(blinkOriginalMonster(mage, player, [mage,other], level, () => 0)).toBe(true);
        // Back to original tile (the only other eligible spot).
        expect([mage.x,mage.y]).toEqual([5,5]);
    });

    test("monster energy action is spent on casting rather than approaching or melee", () => {
        const level = grid(), player = new Player(7, 7);
        const mage = new Monster(4, 7, MonsterType.NoviceMage);
        const system = new MonsterSystem(level);
        const rng = jest.spyOn(Math, "random").mockReturnValue(0);
        mage.originalSleep = 0;
        for (let i = 0; i < 10; i++) system.update([mage], player);
        // 110 speed earns 10 energy/step; tenth tick = one action. Spell 0 -> BLINK.
        expect(rng).toHaveBeenCalled();
        expect(Math.max(Math.abs(mage.x - 4),Math.abs(mage.y - 7))).toBeGreaterThan(1);
    });
});
