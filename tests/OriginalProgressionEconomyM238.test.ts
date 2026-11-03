import { Player } from "../src/entities/Player";
import { Item, ItemType } from "../src/items/Item";
import { EquipmentSlot } from "../src/items/EquipmentSlot";
import { weaponScore, armorScore } from "../src/systems/EquipmentEvaluation";
import { ORIGINAL_WEAPON_KINDS, ORIGINAL_ARMOR_KINDS } from "../src/data/OriginalEquipment";

describe("M2.38 original equipment progression and economy", () => {
    test("source starter equipment remains distinct from deep equipment", () => {
        expect(ORIGINAL_WEAPON_KINDS.find(k=>k.sourceId===43)?.depth).toBe(0);
        expect(ORIGINAL_WEAPON_KINDS.find(k=>k.sourceId===36)?.depth).toBeGreaterThan(50);
        expect(ORIGINAL_ARMOR_KINDS.find(k=>k.sourceId===101)?.armor).toBe(2);
    });
    test("real-time weapon comparison includes attack interval", () => {
        const quick=new Item("Quick",ItemType.Weapon,{damage:{count:1,sides:6,bonus:0},attackIntervalMs:350});
        const slow=new Item("Slow",ItemType.Weapon,{damage:{count:1,sides:8,bonus:0},attackIntervalMs:800});
        expect(weaponScore(quick,true)).toBeGreaterThan(weaponScore(slow,true));
        expect(weaponScore(slow,false)).toBeGreaterThan(weaponScore(quick,false));
    });
    test("armour score considers offensive penalty", () => {
        const a=new Item("A",ItemType.Armor,{equipmentSlot:EquipmentSlot.Chest,defense:5,toHit:0});
        const b=new Item("B",ItemType.Armor,{equipmentSlot:EquipmentSlot.Chest,defense:5,toHit:-4});
        expect(armorScore(a)).toBeGreaterThan(armorScore(b));
    });
    test("XP rejects negative and nonfinite amounts", () => {
        const player=new Player(0,0);
        player.gainExperience(-100);
        player.gainExperience(Number.POSITIVE_INFINITY);
        expect(player.level).toBe(1);
        expect(player.experience).toBe(0);
    });
    test("poison suppresses passive regeneration", () => {
        const player=new Player(0,0);
        player.takeDamage(1);
        player.applyMonsterStatus("POISON");
        const before=player.health;
        player.updateRegeneration(1000);
        expect(player.health).toBeLessThanOrEqual(before);
    });
});
