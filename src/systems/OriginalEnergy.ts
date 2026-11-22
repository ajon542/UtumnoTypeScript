/** AngbandPlus src/tables.cpp extract_energy[200], indexed by speed. */
export const ORIGINAL_EXTRACT_ENERGY: readonly number[] = [
 ...Array(70).fill(1), ...Array(10).fill(2),
 2,2,2,2,2,2,2,3,3,3,
 3,3,3,3,3,4,4,4,4,4,
 5,5,5,5,6,6,7,7,8,9,
 ...Array.from({length: 10},(_,i)=>10+i),
 ...Array.from({length: 10},(_,i)=>20+i),
 30,31,32,33,34,35,36,36,37,37,
 38,38,39,39,40,40,40,41,41,41,
 42,42,42,43,43,43,44,44,44,44,
 45,45,45,45,45,46,46,46,46,46,
 47,47,47,47,47,48,48,48,48,48,
 ...Array(20).fill(49)
];
export const ORIGINAL_ENERGY_PER_ACTION = 100;
/** The browser maps one original energy step to 30 ms of real time.
 * A normal-speed (110) actor gains 10 energy per step and acts once every
 * 10 steps: 300 ms. This is a *shared* pacing scale for original-mode player
 * movement/melee/stairs, monster turns, interpolation and regeneration.
 * Do not change speed-to-energy ratios or original energy costs to tune feel.
 */
export const ORIGINAL_ENERGY_STEP_MS = 30;
export function energyAtSpeed(speed: number): number {
 return ORIGINAL_EXTRACT_ENERGY[Math.max(0,Math.min(199,Math.floor(speed)))];
}
export class OriginalEnergyMeter {
 private energy = 0;
 constructor(private speed: number) {}
 setSpeed(speed: number): void { this.speed = speed; }
 step(): boolean {
  this.energy += energyAtSpeed(this.speed);
  if (this.energy < ORIGINAL_ENERGY_PER_ACTION) return false;
  this.energy -= ORIGINAL_ENERGY_PER_ACTION;
  return true;
 }
}
