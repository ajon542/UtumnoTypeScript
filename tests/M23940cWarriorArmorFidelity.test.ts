import { Player } from "../src/entities/Player";
import { Item, ItemType } from "../src/items/Item";
import { EquipmentSlot } from "../src/items/EquipmentSlot";
import { isOriginalMonsterMode, setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";
import { ORIGINAL_DEX_TO_ARMOR, warriorDexterityArmorBonus, originalHurtDamage, rollOriginalHit } from "../src/systems/OriginalCombatRules";

describe("M2.39.40c original Warrior armour class", () => {
    afterEach(() => setOriginalMonsterMode(false));

    test("original adj_dex_ta index table is faithfully offset", () => {
        expect(ORIGINAL_DEX_TO_ARMOR).toHaveLength(38);
        expect(warriorDexterityArmorBonus(0)).toBe(-10);
        expect(warriorDexterityArmorBonus(6)).toBe(0); // DEX 9
        expect(warriorDexterityArmorBonus(14)).toBe(3); // DEX 17, starting Warrior
        expect(warriorDexterityArmorBonus(15)).toBe(4); // DEX 18/00
        expect(warriorDexterityArmorBonus(37)).toBe(32);
    });

    test("equipment AC and DEX add without double-counting, legacy unchanged", () => {
        const player = new Player(0, 0);
        const chest = new Item("Chain Mail", ItemType.Armor, { equipmentSlot: EquipmentSlot.Chest, defense: 14 });
        const shield = new Item("Small Metal Shield", ItemType.Armor, { equipmentSlot: EquipmentSlot.OffHand, defense: 3 });
        player.equippedArmorSlots[EquipmentSlot.Chest] = chest;
        player.equippedArmorSlots[EquipmentSlot.OffHand] = shield;
        setOriginalMonsterMode(false);
        expect(player.defensePower).toBe(17);
        setOriginalMonsterMode(true);
        expect(player.defensePower).toBe(20);
        player.dexterityIndex = 6;
        expect(player.defensePower).toBe(17);
        player.dexterityIndex = 0;
        expect(player.defensePower).toBe(7); // negative DEX armour penalty remains active
    });

    test("original incoming hit check and HURT mitigation share combined AC", () => {
        setOriginalMonsterMode(true);
        const player = new Player(0, 0);
        player.equippedArmorSlots[EquipmentSlot.Chest] = new Item("Chain Mail", ItemType.Armor, { defense: 14 });
        player.equippedArmorSlots[EquipmentSlot.OffHand] = new Item("Small Metal Shield", ItemType.Armor, { equipmentSlot: EquipmentSlot.OffHand, defense: 3 });
        const combinedAC = player.defensePower;
        expect(combinedAC).toBe(20);
        expect(originalHurtDamage(25, combinedAC)).toBe(23);
        // First percentile roll is 50, then attack quality roll 15 against floor(20*3/4)=15: hit.
        expect(rollOriginalHit(60, combinedAC, (() => { const values = [0.5, 0.25]; return () => values.shift()!; })())).toBe(true);
        expect(isOriginalMonsterMode()).toBe(true);
    });
});
