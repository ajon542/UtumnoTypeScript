import { MONSTER_DEFINITIONS, MonsterType } from "../src/data/MonsterConfig";
import { ORIGINAL_EARLY_RACES } from "../src/data/OriginalEarlyMonsterCatalog";
import { OriginalUniqueRegistry } from "../src/data/OriginalUniqueRegistry";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";
import { DungeonLevel } from "../src/dungeon/DungeonLevel";
import { TileType } from "../src/dungeon/Tile";
import { Monster } from "../src/entities/Monster";
import { Player } from "../src/entities/Player";
import { Item, ItemType } from "../src/items/Item";
import { ArmorSlot } from "../src/items/EquipmentSlot";
import { cloneStockItem } from "../src/items/ItemFactory";
import { ORIGINAL_ARMOR_KINDS, ORIGINAL_WEAPON_KINDS, createOriginalArmorKind, createOriginalWeaponKind } from "../src/data/OriginalEquipment";
import { MonsterSystem } from "../src/systems/MonsterSystem";
import { applyOriginalMonsterBlows } from "../src/systems/OriginalMonsterCombat";
import { originalMonsterDetected, originalMonsterRendered } from "../src/systems/OriginalMonsterVisibility";
import { VisibilityState } from "../src/dungeon/Tile";
import { tryOriginalMonsterSpell, SUPPORTED_EARLY_SPELLS } from "../src/systems/OriginalMonsterSpells";

const floor = (size = 30, depth = 5): DungeonLevel => {
    const level = new DungeonLevel(size, size, depth);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) level.setTileType(x, y, TileType.Floor);
    return level;
};

const sequence = (...values: number[]) => {
    let cursor = 0;
    return () => values[cursor++] ?? 0;
};

const newIds = [30, 44, 45, 50, 52, 73, 81];

describe("M2.39.41d complete original depth-1–5 roster and special abilities", () => {
    beforeEach(() => {
        setOriginalMonsterMode(true);
        jest.spyOn(console, "log").mockImplementation(() => {});
    });
    afterEach(() => {
        setOriginalMonsterMode(false);
        jest.restoreAllMocks();
    });

    test("all 60 native-depth races are live with unmodified source definitions", () => {
        const active = Object.values(MONSTER_DEFINITIONS).filter(d => d.originalId !== undefined);
        expect(active).toHaveLength(60);
        for (const id of newIds) {
            const definition = active.find(d => d.originalId === id)!;
            const source = ORIGINAL_EARLY_RACES[id];
            expect(definition.originalDepth).toBe(source.nativeDepth);
            expect(definition.originalRarity).toBe(source.rarity);
            expect(definition.originalHpDice).toEqual(source.hpDice);
            expect(definition.originalArmorClass).toBe(source.armorClass);
            expect(definition.originalBlows).toEqual(source.blows);
            expect(definition.originalFlags).toEqual(source.flags);
            expect(definition.originalSpells).toEqual(source.spells);
            for (const spell of source.spells) expect(SUPPORTED_EARLY_SPELLS).toContain(spell);
        }
    });

    test("FORCE_MAXHP gives named uniques their exact source maximum HP", () => {
        expect(new Monster(5, 5, MonsterType.Grip).maxHealth).toBe(25);
        expect(new Monster(5, 5, MonsterType.Fang).maxHealth).toBe(25);
        expect(new Monster(5, 5, MonsterType.Smeagol).maxHealth).toBe(25);
        expect(new Monster(5, 5, MonsterType.Bullroarer).maxHealth).toBe(60);
    });

    test("unique per-run registry allows one live copy per floor and never respawns a slain unique", () => {
        const tracker = new OriginalUniqueRegistry();
        const grip = new Monster(2, 2, MonsterType.Grip);
        expect(tracker.canSpawn(MonsterType.Grip)).toBe(true);
        tracker.track(grip);
        expect(tracker.canSpawn(MonsterType.Grip)).toBe(false);
        expect(tracker.canSpawn(MonsterType.Fang)).toBe(true);
        tracker.beginLevel();
        expect(tracker.canSpawn(MonsterType.Grip)).toBe(true); // escaped, not slain
        const second = new Monster(3, 3, MonsterType.Grip);
        tracker.track(second);
        second.takeDamage(second.maxHealth);
        expect(tracker.isSlain(44)).toBe(true);
        second.takeDamage(10);
        tracker.beginLevel();
        expect(tracker.canSpawn(MonsterType.Grip)).toBe(false);
        expect(new OriginalUniqueRegistry().canSpawn(MonsterType.Grip)).toBe(true);
    });

    test("SHRIEK wakes nearby sleepers through walls, hastens visible monsters and leaves distant sleepers", () => {
        const level = floor();
        const player = new Player(5, 5);
        const shrieker = new Monster(6, 5, MonsterType.ShriekerMushroomPatch);
        const visible = new Monster(7, 5, MonsterType.NoviceWarrior);
        const hidden = new Monster(9, 6, MonsterType.NoviceWarrior);
        const distant = new Monster(28, 28, MonsterType.NoviceWarrior);
        visible.originalSleep = 25;
        hidden.originalSleep = 25;
        distant.originalSleep = 25;
        for (let y = 0; y < 30; y++) level.setTileType(8, y, TileType.Wall); // blocks LOS to hidden
        expect(tryOriginalMonsterSpell(shrieker, player, level, [shrieker, visible, hidden, distant], () => 0)).toBe(true);
        expect(visible.originalSleep).toBe(0);
        expect(visible.originalHasteActions).toBe(10);
        expect(hidden.originalSleep).toBe(0);
        expect(hidden.originalHasteActions).toBe(0);
        expect(distant.originalSleep).toBe(25);
        expect(distant.originalHasteActions).toBe(0);
    });

    test("aggravated monster uses source speed-to-energy bonus, which expires", () => {
        const ordinary = new Monster(3, 3, MonsterType.NoviceWarrior);
        const hasted = new Monster(3, 4, MonsterType.NoviceWarrior);
        hasted.applyOriginalHaste(1);
        for (let i = 0; i < 4; i++) expect(ordinary.canAct()).toBe(false);
        let hastenedAction = false;
        for (let i = 0; i < 6; i++) hastenedAction = hasted.canAct() || hastenedAction;
        expect(hastenedAction).toBe(true);
        expect(hasted.originalHasteActions).toBe(0);
    });

    test("poltergeist follows the player through interior walls; ordinary monsters cannot", () => {
        const level = floor(18, 3);
        for (let y = 0; y < 18; y++) level.setTileType(7, y, TileType.Wall);
        const player = new Player(11, 10);
        const ghost = new Monster(6, 10, MonsterType.Poltergeist);
        const normal = new Monster(6, 11, MonsterType.NoviceWarrior);
        jest.spyOn(Math, "random").mockReturnValue(0.99); // no spells or random movement
        const system = new MonsterSystem(level);
        for (let i = 0; i < 8; i++) system.update([ghost, normal], player, "original");
        expect(ghost.x).toBeGreaterThanOrEqual(7);
        expect(normal.x).toBeLessThanOrEqual(6);
        expect(level.getTile(7, 10)?.type).toBe(TileType.Wall); // pass, don't destroy
    });

    test("original INVISIBLE monsters are hidden until See Invisible is granted", () => {
        const player = new Player(5, 5);
        const ghost = new Monster(6, 5, MonsterType.Poltergeist);
        const smeagol = new Monster(6, 6, MonsterType.Smeagol);
        const normal = new Monster(4, 5, MonsterType.NoviceWarrior);
        expect(originalMonsterDetected(ghost, player)).toBe(false);
        expect(originalMonsterDetected(smeagol, player)).toBe(false);
        expect(originalMonsterRendered(ghost, VisibilityState.Visible, player)).toBe(false);
        expect(originalMonsterRendered(normal, VisibilityState.Visible, player)).toBe(true);
        player.statusDefenses.seeInvisible = true;
        expect(originalMonsterDetected(ghost, player)).toBe(true);
        expect(originalMonsterRendered(ghost, VisibilityState.Visible, player)).toBe(true);
        expect(originalMonsterRendered(ghost, VisibilityState.Explored, player)).toBe(false);
    });

    test("original enchantment losses change combat bonuses without degrading base armor AC", () => {
        const armor = createOriginalArmorKind(ORIGINAL_ARMOR_KINDS.find(k => k.sourceId === 94)!, 20, sequence(0, 0.99));
        const p = new Player(5, 5);
        p.equippedArmorSlots[armor.equipmentSlot as ArmorSlot] = armor;
        expect(armor.defense).toBe(4);
        const before = p.defensePower;
        expect(p.applyOriginalDisenchantment(() => 0.74)).toBe(true); // source slot 6: head
        expect(armor.defense).toBe(3);
        expect(p.defensePower).toBe(before - 1);
        expect(p.applyOriginalDisenchantment(() => 0.74)).toBe(true);
        expect(armor.defense).toBe(2);
        expect(p.applyOriginalDisenchantment(() => 0.74)).toBe(false);
        expect(armor.defense).toBe(2);
    });

    test("weapons lose to-hit and to-damage enchantment, not dice or kind damage", () => {
        const weapon = createOriginalWeaponKind(ORIGINAL_WEAPON_KINDS.find(k => k.sourceId === 43)!, 20, sequence(0, 0.99));
        const p = new Player(5, 5);
        p.equippedWeapon = weapon;
        expect(weapon.toHit).toBe(2);
        expect(weapon.damage?.bonus).toBe(2);
        const dice = [weapon.damage?.count, weapon.damage?.sides];
        expect(p.applyOriginalDisenchantment(() => 0)).toBe(true);
        expect(weapon.toHit).toBe(1);
        expect(weapon.damage?.bonus).toBe(1);
        expect([weapon.damage?.count, weapon.damage?.sides]).toEqual(dice);
        const clone = cloneStockItem(weapon);
        expect(clone.originalBaseToDamage).toBe(0);
    });

    test("disenchantment resistance and unimplemented source slots leave items unchanged", () => {
        const p = new Player(5, 5);
        p.equippedWeapon = new Item("Test", ItemType.Weapon, {toHit: 3, damage: {count: 1, sides: 4, bonus: 2}});
        p.statusDefenses.disenchantResistance = true;
        expect(p.applyOriginalDisenchantment(() => 0)).toBe(false);
        p.statusDefenses.disenchantResistance = false;
        expect(p.applyOriginalDisenchantment(() => 0.15)).toBe(false); // unsupported bow slot
        expect(p.equippedWeapon.toHit).toBe(3);
    });

    test("Bullroarer pack theft removes a single inventory unit and respects artifacts", () => {
        const p = new Player(5, 5);
        const potion = new Item("Health Potion", ItemType.Consumable);
        potion.quantity = 2;
        p.addItem(potion);
        expect(p.stealOriginalPackItem(() => 0)).toBe(true);
        expect(potion.quantity).toBe(1);
        expect(p.stealOriginalPackItem(() => 0)).toBe(true);
        expect(p.inventory).not.toContain(potion);
        const artifact = new Item("Artifact", ItemType.Weapon, {originalArtifact: true});
        p.addItem(artifact);
        expect(p.stealOriginalPackItem(() => 0)).toBe(false);
        expect(p.inventory).toContain(artifact);
    });

    test("Disenchanter Eye's zero-damage gaze removes armor enchantment on a successful hit", () => {
        const p = new Player(5, 5);
        const eye = new Monster(6, 5, MonsterType.DisenchanterEye);
        const helm = createOriginalArmorKind(ORIGINAL_ARMOR_KINDS.find(k => k.sourceId === 94)!, 20, sequence(0, 0.99));
        p.equippedArmorSlots[helm.equipmentSlot as ArmorSlot] = helm;
        const hp = p.health;
        // percentile 0 auto-hits; 0.74 selects head slot 6
        applyOriginalMonsterBlows(eye, p, sequence(0, 0.74));
        expect(p.health).toBe(hp);
        expect(helm.defense).toBe(3);
    });
});
