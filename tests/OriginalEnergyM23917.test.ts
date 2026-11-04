import { energyAtSpeed, ORIGINAL_EXTRACT_ENERGY, OriginalEnergyMeter } from '../src/systems/OriginalEnergy';
import { Monster, MonsterType } from '../src/entities/Monster';
import { setOriginalMonsterMode } from '../src/data/OriginalMonsterMode';

describe('M2.39.17 AngbandPlus energy scheduling', () => {
 afterEach(()=>setOriginalMonsterMode(false));
 test('source table has 200 entries and exact boundary values',()=>{
  expect(ORIGINAL_EXTRACT_ENERGY).toHaveLength(200);
  expect(energyAtSpeed(90)).toBe(3);
  expect(energyAtSpeed(100)).toBe(5);
  expect(energyAtSpeed(110)).toBe(10);
  expect(energyAtSpeed(120)).toBe(20);
  expect(energyAtSpeed(199)).toBe(49);
 });
 test('normal actor acts after 10 steps; slow actor after 20',()=>{
  const normal=new OriginalEnergyMeter(110), slow=new OriginalEnergyMeter(100);
  let n=0,s=0;
  for(let i=0;i<200;i++){if(normal.step())n++;if(slow.step())s++;}
  expect(n).toBe(20);expect(s).toBe(10);
 });
 test('original monsters use source energy; legacy unchanged',()=>{
  setOriginalMonsterMode(true);
  const normal=new Monster(0,0,MonsterType.GiantWhiteMouse);
  const slow=new Monster(0,0,MonsterType.LargeBrownSnake);
  let n=0,s=0;
  for(let i=0;i<200;i++){if(normal.canAct())n++;if(slow.canAct())s++;}
  expect(n).toBe(20);expect(s).toBe(10);
  setOriginalMonsterMode(false);
  const legacy=new Monster(0,0,MonsterType.Rat);
  expect(legacy.canAct()).toBe(true);
 });
});
