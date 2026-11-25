import { PLAYER_STARTING_GOLD } from "../core/GameConfig";
import { ORIGINAL_WEAPON_KINDS, ORIGINAL_ARMOR_KINDS, createBaseOriginalWeapon, createBaseOriginalArmor } from "../data/OriginalEquipment";
import { Player } from "../entities/Player";
import { Item, ItemType } from "../items/Item";
import { WARRIOR_STARTING_POINTS } from "./WarriorStartingAttributes";

/** AngbandPlus birth.cpp player_init[Warrior] and player_outfit().
 * Carried rather than auto-equipped, matching original inven_carry().
 * Food and torches are inventory supplies; hunger/light are not yet simulated.
 */
export function createStartingPlayer(x: number, y: number): Player {
    const player = new Player(x, y);
    player.addGold(PLAYER_STARTING_GOLD);
    if (WARRIOR_STARTING_POINTS !== 20) throw new Error("Invalid Warrior starting attribute allocation");
    const broad = ORIGINAL_WEAPON_KINDS.find(kind => kind.name === "Broadsword");
    if (!broad) throw new Error("Missing source Broadsword kind");
    const broadsword = createBaseOriginalWeapon(broad);
    // Source outfit retains its original names, stats, prices and order.
    const chain = createBaseOriginalArmor(ORIGINAL_ARMOR_KINDS.find(k => k.sourceId === 109)!);
    const shield = createBaseOriginalArmor(ORIGINAL_ARMOR_KINDS.find(k => k.sourceId === 130)!);
    const food = new Item("Ration of Food", ItemType.Consumable, { baseValue: 5 });
    const torches = new Item("Torch", ItemType.Consumable, { baseValue: 2 });
    food.quantity = 5;
    torches.quantity = 5;
    // Player.addItem prepends. Source outfit order: food, torches, shield, sword, mail.
    for (const item of [food, torches, shield, broadsword, chain]) player.addItem(item);
    return player;
}
