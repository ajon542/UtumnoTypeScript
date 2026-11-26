import { PLAYER_STARTING_GOLD } from "../core/GameConfig";
import { ORIGINAL_WEAPON_KINDS, ORIGINAL_ARMOR_KINDS, createBaseOriginalWeapon, createBaseOriginalArmor } from "../data/OriginalEquipment";
import { Player } from "../entities/Player";
import { createOriginalLight } from "../data/OriginalLight";
import { Item, ItemType } from "../items/Item";
import { WARRIOR_STARTING_POINTS } from "./WarriorStartingAttributes";

/** AngbandPlus birth.cpp player_init[Warrior] and player_outfit().
 * Weapons and armour are carried rather than auto-equipped, matching original inven_carry().
 * One torch is equipped for real-time navigation; four spares are carried. Hunger remains deferred.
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
    const food = new Item("Ration of Food", ItemType.Consumable, { baseValue: 3, originalKindId: 21 });
    food.quantity = 5;
    const torch = createOriginalLight(346)!;
    player.addItem(torch); player.equipItem(torch);
    // Keep independent fuel on each spare, rather than sharing stack fuel.
    for (const item of [food, ...Array.from({length:4},()=>createOriginalLight(346)!), shield, broadsword, chain]) player.addItem(item);
    return player;
}
