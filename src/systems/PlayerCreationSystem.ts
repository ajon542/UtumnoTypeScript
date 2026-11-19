import { PLAYER_STARTING_GOLD } from "../core/GameConfig";
import { isOriginalMonsterMode } from "../data/OriginalMonsterMode";
import { ORIGINAL_WEAPON_KINDS } from "../data/OriginalEquipment";
import { Player } from "../entities/Player";
import { Item, ItemType } from "../items/Item";
import { EquipmentSlot } from "../items/EquipmentSlot";
import { WARRIOR_STARTING_POINTS } from "./WarriorStartingAttributes";

/** AngbandPlus birth.cpp player_init[Warrior] and player_outfit().
 * Carried rather than auto-equipped, matching original inven_carry().
 * Food and torches are inventory supplies; hunger/light are not yet simulated.
 */
export function createStartingPlayer(x: number, y: number): Player {
    const player = new Player(x, y);
    player.addGold(PLAYER_STARTING_GOLD);
    if (!isOriginalMonsterMode()) return player;
    if (WARRIOR_STARTING_POINTS !== 20) throw new Error("Invalid Warrior starting attribute allocation");
    const broad = ORIGINAL_WEAPON_KINDS.find(kind => kind.name === "Broadsword");
    if (!broad) throw new Error("Missing source Broadsword kind");
    const broadsword = new Item("Broadsword", ItemType.Weapon, {
        damage: { count: broad.dice[0], sides: broad.dice[1], bonus: broad.toDamage },
        toHit: broad.toHit, baseValue: broad.value, originalKindId: broad.sourceId
    });
    // AngbandPlus dat/k_info.txt: Chain Mail N:109 P:14:1d4:-2:0:0, tval37 sval4.
    // Shield N:130 P:3:1d2:0:0:0, tval34 sval3.
    const chain = new Item("Chain Mail", ItemType.Armor, { equipmentSlot: EquipmentSlot.Chest, defense: 14, baseValue: 750, toHit: -2 });
    const shield = new Item("Small Metal Shield", ItemType.Armor, { equipmentSlot: EquipmentSlot.OffHand, defense: 3, baseValue: 50 });
    const food = new Item("Ration of Food", ItemType.Consumable, { baseValue: 5 });
    const torches = new Item("Torch", ItemType.Consumable, { baseValue: 2 });
    food.quantity = 5;
    torches.quantity = 5;
    // Player.addItem prepends. Source outfit order: food, torches, shield, sword, mail.
    for (const item of [food, torches, shield, broadsword, chain]) player.addItem(item);
    return player;
}
