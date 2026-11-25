import { energyAtSpeed, ORIGINAL_EXTRACT_ENERGY, OriginalEnergyMeter } from '../src/systems/OriginalEnergy';

describe('M2.39.17 AngbandPlus energy scheduling', () => {
 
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

});
