import { originalMonsterAttempts, originalObjectAttempts } from '../src/data/OriginalPopulationRules';
import { ORIGINAL_DROP_FLAGS, ORIGINAL_ITEM_ALLOCATIONS } from '../src/data/OriginalPopulationData';
import { chooseOriginalKind, ORIGINAL_WEAPON_KINDS } from '../src/data/OriginalEquipment';
import { MonsterSpawner } from '../src/systems/MonsterSpawner';
import { DungeonLevel } from '../src/dungeon/DungeonLevel';
import { TileType } from '../src/dungeon/Tile';
import { setOriginalMonsterMode } from '../src/data/OriginalMonsterMode';
import { LootSystem } from '../src/systems/LootSystem';
import { MonsterType } from '../src/data/MonsterConfig';

afterEach(() => setOriginalMonsterMode(false));
test('original monster attempt bounds follow generate.cpp', () => {
 expect(originalMonsterAttempts(1,()=>0)).toBe(17);
 expect(originalMonsterAttempts(1,()=>0.999)).toBe(24);
 expect(originalMonsterAttempts(30,()=>0)).toBe(25);
 expect(originalMonsterAttempts(30,()=>0.999)).toBe(32);
});
test('normal object allocations are never negative',()=>{
 for(let i=0;i<100;i++) expect(originalObjectAttempts(3,()=>i/100)).toBeGreaterThanOrEqual(0);
});
test('source data includes original floating eye and dagger',()=>{
 expect(ORIGINAL_DROP_FLAGS[25]).toBeDefined();
 expect(ORIGINAL_ITEM_ALLOCATIONS[43]).toContainEqual([0,1]);
});
test('original item selection respects depth allocation entries',()=>{
 const weapon=chooseOriginalKind(ORIGINAL_WEAPON_KINDS,1,()=>0);
 expect(ORIGINAL_ITEM_ALLOCATIONS[weapon.sourceId].some(([depth])=>depth<=1)).toBe(true);
});
test('original spawning is dungeon-wide, unique and avoids arrival',()=>{
 setOriginalMonsterMode(true);
 const level=new DungeonLevel(30,20,1);
 for(let y=1;y<19;y++)for(let x=1;x<29;x++)level.setTileType(x,y,TileType.Floor);
 const monsters=new MonsterSpawner().spawn(level,2,2);
 expect(monsters.length).toBeGreaterThanOrEqual(17);
 expect(new Set(monsters.map(m=>`${m.x},${m.y}`)).size).toBe(monsters.length);
 expect(monsters.every(m=>Math.max(Math.abs(m.x-2),Math.abs(m.y-2))>=5)).toBe(true);
});
test('original floating eye has no fabricated equipment drops',()=>{
 setOriginalMonsterMode(true);
 const loot=new LootSystem().generateLoot(1,MonsterType.FloatingEye);
 expect(loot.items).toHaveLength(0);
 expect(loot.gold).toBe(0);
});
