import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";
import { createStartingPlayer } from "../src/systems/PlayerCreationSystem";
import { warriorAttackIntervalMs, warriorBlowsPerRound } from "../src/systems/OriginalWarriorMelee";
import { WARRIOR_BASE_STATS, WARRIOR_STARTING_POINTS, WARRIOR_STARTING_STR_INDEX, WARRIOR_STARTING_DEX_INDEX } from "../src/systems/WarriorStartingAttributes";
import { EquipmentSlot } from "../src/items/EquipmentSlot";

describe("M2.39.35 Human Warrior starting foundation", () => {
    afterEach(() => setOriginalMonsterMode(false));
    test("20-point allocation and source class modifiers feed real combat indices", () => {
        expect(WARRIOR_BASE_STATS).toEqual({str:16,int:12,wis:12,dex:15,con:15,chr:11});
        expect(WARRIOR_STARTING_POINTS).toBe(20);
        expect(WARRIOR_STARTING_STR_INDEX).toBe(18); // 18/30
        expect(WARRIOR_STARTING_DEX_INDEX).toBe(14); // 17 -> index 14
    });
    test("original mode carries original five kit kinds and 100 gold, without free auto-equipping", () => {
        setOriginalMonsterMode(true);
        const player = createStartingPlayer(2, 3);
        expect(player.gold).toBe(100);
        expect(player.equippedWeapon).toBeUndefined();
        expect(player.equippedArmor).toBeUndefined();
        expect(player.inventory.map(i => i.name)).toEqual(["Chain Mail", "Broadsword", "Small Metal Shield", "Torch", "Ration of Food"]);
        expect(player.inventory.find(i => i.name === "Torch")?.quantity).toBe(5);
        expect(player.inventory.find(i => i.name === "Ration of Food")?.quantity).toBe(5);
        const sword = player.inventory.find(i => i.name === "Broadsword")!;
        expect(warriorBlowsPerRound(sword, player.strengthIndex, player.dexterityIndex)).toBe(1);
        expect(warriorAttackIntervalMs(sword, 110, player.strengthIndex, player.dexterityIndex)).toBe(300);
        player.equipItem(sword);
        player.equipItem(player.inventory.find(i => i.name === "Chain Mail")!);
        player.equipItem(player.inventory.find(i => i.name === "Small Metal Shield")!);
        expect(player.equippedArmorSlots[EquipmentSlot.OffHand]?.name).toBe("Small Metal Shield");
        expect(player.defensePower).toBe(20); // Chain Mail 14 + Shield 3 + DEX 17 (+3 AC)
    });
    test("legacy character creation does not receive original-mode kit", () => {
        setOriginalMonsterMode(false);
        const player = createStartingPlayer(0, 0);
        expect(player.inventory).toHaveLength(0);
        expect(player.gold).toBe(100);
    });
});
