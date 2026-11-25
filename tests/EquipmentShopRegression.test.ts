import { Player } from '../src/entities/Player';
import { Item, ItemType, ConsumableEffect } from '../src/items/Item';
import { ARMOR_SLOTS, EquipmentSlot } from '../src/items/EquipmentSlot';
import { Shop } from '../src/shops/Shop';
import { equipmentComparison, shopListings } from '../src/shops/ShopListings';

const armour = (slot: typeof ARMOR_SLOTS[number], defense: number, name = `${slot} armour`) =>
    new Item(name, ItemType.Armor, { equipmentSlot: slot, defense, baseValue: 50 });
const weapon = (name: string, count: number, sides: number, bonus = 0) =>
    new Item(name, ItemType.Weapon, { damage: { count, sides, bonus }, baseValue: 40 });
const potion = () => new Item('Health Potion', ItemType.Consumable, {
    effect: ConsumableEffect.Heal, strength: 5, baseValue: 12
});

describe('equipment and comparison regressions', () => {
    test.each(ARMOR_SLOTS)('%s equips independently and contributes to total defence', slot => {
        const player = new Player(0, 0);
        const baseDefence = player.defensePower;
        const item = armour(slot, 3);
        player.addItem(item);
        player.equipItem(item);
        expect(player.getEquippedArmor(slot)).toBe(item);
        expect(player.defensePower).toBe(baseDefence + 3);
        expect(player.inventory).not.toContain(item);
        player.unequipItem(item);
        expect(player.getEquippedArmor(slot)).toBeUndefined();
        expect(player.defensePower).toBe(baseDefence);
        expect(player.inventory[0]).toBe(item);
    });

    test('five armour slots sum without replacing each other', () => {
        const player = new Player(0, 0);
        const baseDefence = player.defensePower;
        ARMOR_SLOTS.forEach((slot, index) => {
            const item = armour(slot, index + 1);
            player.addItem(item);
            player.equipItem(item);
        });
        expect(player.defensePower).toBe(baseDefence + 15);
        expect(ARMOR_SLOTS.every(slot => player.getEquippedArmor(slot) !== undefined)).toBe(true);
    });

    test('swapping gloves does not disturb chest armour or other slots', () => {
        const player = new Player(0, 0);
        const baseDefence = player.defensePower;
        const chest = armour(EquipmentSlot.Chest, 5);
        const oldGloves = armour(EquipmentSlot.Hands, 3, 'Old gloves');
        const newGloves = armour(EquipmentSlot.Hands, 1, 'Cloth gloves');
        for (const item of [chest, oldGloves]) { player.addItem(item); player.equipItem(item); }
        player.addItem(newGloves);
        expect(equipmentComparison(newGloves, player.getEquippedArmor(EquipmentSlot.Hands))).toBe('vs equipped: -2 defence');
        player.equipItem(newGloves);
        expect(player.getEquippedArmor(EquipmentSlot.Hands)).toBe(newGloves);
        expect(player.getEquippedArmor(EquipmentSlot.Chest)).toBe(chest);
        expect(player.defensePower).toBe(baseDefence + 6);
        expect(player.inventory).toContain(oldGloves);
    });

    test('armour comparisons cover upgrade, downgrade, tie and empty slot', () => {
        const old = armour(EquipmentSlot.Head, 3);
        expect(equipmentComparison(armour(EquipmentSlot.Head, 5), old)).toBe('vs equipped: +2 defence');
        expect(equipmentComparison(armour(EquipmentSlot.Head, 1), old)).toBe('vs equipped: -2 defence');
        expect(equipmentComparison(armour(EquipmentSlot.Head, 3), old)).toBe('vs equipped: +0 defence');
        expect(equipmentComparison(armour(EquipmentSlot.Head, 1))).toBe('vs equipped: +1 defence');
    });

    test('weapon comparisons use average dice damage including bonus', () => {
        const equipped = weapon('Old', 1, 6, 1); // 4.5 average
        expect(equipmentComparison(weapon('Upgrade', 2, 6), equipped)).toBe('vs equipped: +2.5 avg damage');
        expect(equipmentComparison(weapon('Downgrade', 1, 4), equipped)).toBe('vs equipped: -2 avg damage');
        expect(equipmentComparison(weapon('Equal', 1, 6, 1), equipped)).toBe('vs equipped: +0 avg damage');
    });

    test('auto-equip compares within the matching slot only', () => {
        const player = new Player(0, 0);
        const chest = armour(EquipmentSlot.Chest, 10);
        const gloves = armour(EquipmentSlot.Hands, 2);
        for (const item of [chest, gloves]) { player.addItem(item); player.equipItem(item); }
        const upgrade = armour(EquipmentSlot.Hands, 3);
        player.addItem(upgrade);
        player.equipIfBetter(upgrade);
        expect(player.getEquippedArmor(EquipmentSlot.Hands)).toBe(upgrade);
        expect(player.getEquippedArmor(EquipmentSlot.Chest)).toBe(chest);
    });
});

describe('inventory and shop regressions', () => {
    test('new items appear first; matching consumables stack and move to front', () => {
        const player = new Player(0, 0);
        const first = weapon('First', 1, 4);
        const second = weapon('Second', 1, 6);
        player.addItem(first);
        player.addItem(potion());
        player.addItem(second);
        player.addItem(potion());
        expect(player.inventory).toHaveLength(3);
        expect(player.inventory[0].name).toBe('Health Potion');
        expect(player.inventory[0].quantity).toBe(2);
        expect(player.inventory.slice(1)).toEqual([second, first]);
        expect(player.removeItem(player.inventory[0])).toBe(true);
        expect(player.inventory[0].quantity).toBe(1);
    });

    test('buy transfers one item, deducts exact price, and prepends inventory', () => {
        const player = new Player(0, 0);
        const existing = armour(EquipmentSlot.Head, 1);
        const item = weapon('Shop sword', 1, 6);
        player.addItem(existing);
        player.addGold(100);
        const shop = new Shop('Weaponsmith', [ItemType.Weapon], [item]);
        expect(shop.buy(player, item)).toBe(true);
        expect(player.gold).toBe(60);
        expect(player.inventory).toEqual([item, existing]);
        expect(shop.inventory).toHaveLength(0);
        expect(shop.buy(player, item)).toBe(false);
    });

    test('insufficient gold does not mutate shop or player inventory', () => {
        const player = new Player(0, 0);
        const item = weapon('Expensive sword', 1, 6);
        player.addGold(10);
        const shop = new Shop('Weaponsmith', [ItemType.Weapon], [item]);
        expect(shop.buy(player, item)).toBe(false);
        expect(player.gold).toBe(10);
        expect(player.inventory).toEqual([]);
        expect(shop.inventory).toEqual([item]);
    });

    test('selling appends stock and pays the correct resale value', () => {
        const player = new Player(0, 0);
        const stock = weapon('Stock', 1, 4);
        const item = weapon('Sold', 1, 6);
        player.addItem(item);
        const shop = new Shop('Weaponsmith', [ItemType.Weapon], [stock]);
        expect(shop.sell(player, item)).toBe(true);
        expect(player.gold).toBe(item.sellValue);
        expect(shop.inventory).toEqual([stock, item]);
        expect(player.inventory).not.toContain(item);
    });

    test('equipped and wrong-category items cannot be sold', () => {
        const player = new Player(0, 0);
        const item = armour(EquipmentSlot.Hands, 3);
        const shop = new Shop('Armoury', [ItemType.Armor]);
        player.addItem(item);
        player.equipItem(item);
        expect(shop.sell(player, item)).toBe(false);
        expect(player.getEquippedArmor(EquipmentSlot.Hands)).toBe(item);
        const sword = weapon('Sword', 1, 6);
        player.addItem(sword);
        expect(shop.sell(player, sword)).toBe(false);
        expect(shop.inventory).toHaveLength(0);
    });

    test('shop listings group equivalent items, retain first position and preserve distinct slots', () => {
        const a = armour(EquipmentSlot.Hands, 2, 'Cloth');
        const b = armour(EquipmentSlot.Hands, 2, 'Cloth');
        const c = armour(EquipmentSlot.Feet, 2, 'Cloth');
        const listings = shopListings([a, c, b]);
        expect(listings).toHaveLength(2);
        expect(listings[0]).toEqual({ item: a, quantity: 2 });
        expect(listings[1]).toEqual({ item: c, quantity: 1 });
    });

    test('shop listings count stacked consumables without mutating source', () => {
        const a = potion();
        const b = potion();
        a.quantity = 3;
        expect(shopListings([a, b])).toEqual([{ item: a, quantity: 4 }]);
        expect(a.quantity).toBe(3);
        expect(b.quantity).toBe(1);
    });
});
