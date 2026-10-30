import { Item, ItemType } from "../items/Item";
import { EquipmentSlot } from "../items/EquipmentSlot";
import { PLAYER_STARTING_GOLD } from "../core/GameConfig";
import { Player } from "../entities/Player";

export function createStartingPlayer(x: number, y: number): Player {
    const player = new Player(x, y);
    player.addGold(PLAYER_STARTING_GOLD);
    // Stage 2 test gear: each piece can be equipped independently.
    player.addItem(new Item("Leather Cap", ItemType.Armor, { equipmentSlot: EquipmentSlot.Head, defense: 2, baseValue: 25 }));
    player.addItem(new Item("Ragged Tunic", ItemType.Armor, { equipmentSlot: EquipmentSlot.Chest, defense: 1, baseValue: 5 }));
    player.addItem(new Item("Leather Gloves", ItemType.Armor, { equipmentSlot: EquipmentSlot.Hands, defense: 1, baseValue: 15 }));
    player.addItem(new Item("Chainmail Leggings", ItemType.Armor, { equipmentSlot: EquipmentSlot.Legs, defense: 4, baseValue: 60 }));
    player.addItem(new Item("Leather Boots", ItemType.Armor, { equipmentSlot: EquipmentSlot.Feet, defense: 2, baseValue: 20 }));
    player.addItem(new Item("Steel Helmet", ItemType.Armor, { equipmentSlot: EquipmentSlot.Head, defense: 5, baseValue: 75 }));
    return player;
}
