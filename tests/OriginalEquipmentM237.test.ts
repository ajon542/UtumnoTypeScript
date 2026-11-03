import { ORIGINAL_WEAPON_KINDS, ORIGINAL_ARMOR_KINDS, generateOriginalWeapon, generateOriginalArmor, eligibleOriginalKinds } from "../src/data/OriginalEquipment";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";
import { LootSystem } from "../src/systems/LootSystem";
import { Player } from "../src/entities/Player";
import { Monster } from "../src/entities/Monster";
import { CombatSystem } from "../src/systems/CombatSystem";
import { ItemType } from "../src/items/Item";
import { cloneStockItem } from "../src/items/ItemFactory";
describe("M2.37 original source equipment",()=>{
 afterEach(()=>setOriginalMonsterMode(false));
 test("source dagger and broadsword dice and value",()=>{
  expect(ORIGINAL_WEAPON_KINDS.find(k=>k.sourceId===43)?.dice).toEqual([1,4]);
  expect(ORIGINAL_WEAPON_KINDS.find(k=>k.sourceId===34)?.dice).toEqual([2,5]);
  expect(ORIGINAL_WEAPON_KINDS.find(k=>k.sourceId===43)?.value).toBe(10);
 });
 test("source armour slots and early depth gating",()=>{
  expect(ORIGINAL_ARMOR_KINDS.find(k=>k.sourceId===91)?.slot).toBe("Feet");
  expect(eligibleOriginalKinds(ORIGINAL_WEAPON_KINDS,1).every(k=>k.depth<=3)).toBe(true);
 });
 test("generated equipment preserves source metadata in stock clones",()=>{
  const w=generateOriginalWeapon(1,()=>0.99),a=generateOriginalArmor(1,()=>0.99);
  expect(w.type).toBe(ItemType.Weapon);expect(a.type).toBe(ItemType.Armor);
  expect(w.originalKindId).toBeDefined();expect(a.originalKindId).toBeDefined();
  expect(cloneStockItem(w).originalKindId).toBe(w.originalKindId);
  expect(cloneStockItem(w).attackIntervalMs).toBe(w.attackIntervalMs);
 });
 test("original mode routes loot through source equipment",()=>{
  setOriginalMonsterMode(true);
  const loot=new LootSystem();
  expect(loot.generateItem(1).originalKindId).toBeDefined();
 });
});
