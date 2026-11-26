import { ORIGINAL_ENERGY_PER_ACTION, ORIGINAL_ENERGY_STEP_MS, energyAtSpeed } from "./OriginalEnergy";
import { warriorBlowsPerRound, WARRIOR_BASE_SPEED } from "./OriginalWarriorMelee";
import { Item } from "../items/Item";

/**
 * Real-time adaptation of AngbandPlus's shared player-energy budget.
 *
 * Original cmd1.cpp spends 100 energy to walk and floor(100 / blows) to
 * attack, while cmd2.cpp spends 100 energy to use stairs. The browser grants
 * that energy over time using the same speed table as original monsters.
 *
 * An action starts immediately when ready; spending energy delays the next
 * action by exactly its cost. We intentionally don't bank idle energy: the
 * original turn scheduler prevents stacking a burst of free actions after
 * waiting, and a bank would make mouse/held-key movement erratic in real time.
 */
export class PlayerActionClock {
    private remainingMs = 0;

    constructor(private playerSpeed: number = WARRIOR_BASE_SPEED) {}
    /** Source temporary slowing changes speed-to-energy conversion, not turn cost. */
    public setSpeed(speed: number): void { this.playerSpeed = speed; }

    public get isReady(): boolean { return this.remainingMs <= 0; }
    public get waitMs(): number { return this.remainingMs; }

    /** The time for one full movement action at the current speed. */
    public get moveActionMs(): number {
        return ORIGINAL_ENERGY_PER_ACTION * ORIGINAL_ENERGY_STEP_MS / energyAtSpeed(this.playerSpeed);
    }

    /** A changed direction must never grant a free tile or shorten the action
     * debt. Finish the visual path before permitting the next logical action.
     */
    public ensureWaitAtLeast(milliseconds: number): void {
        if (Number.isFinite(milliseconds) && milliseconds > this.remainingMs) {
            this.remainingMs = milliseconds;
        }
    }

    public update(deltaMs: number): void {
        if (!Number.isFinite(deltaMs) || deltaMs <= 0) return;
        this.remainingMs = Math.max(0, this.remainingMs - deltaMs);
    }

    public tryMove(): boolean { return this.trySpend(ORIGINAL_ENERGY_PER_ACTION); }
    public tryStairs(): boolean { return this.trySpend(ORIGINAL_ENERGY_PER_ACTION); }
    public tryShoot(shotsPerRound:number):boolean {
        if(!Number.isSafeInteger(shotsPerRound)||shotsPerRound<1||shotsPerRound>100)return false;
        return this.trySpend(Math.floor(ORIGINAL_ENERGY_PER_ACTION/shotsPerRound));
    }

    public tryAttack(weapon: Item | undefined, strIndex: number, dexIndex: number): boolean {
        return this.trySpend(Math.floor(ORIGINAL_ENERGY_PER_ACTION /
            warriorBlowsPerRound(weapon, strIndex, dexIndex)));
    }

    public reset(): void { this.remainingMs = 0; }

    private trySpend(energyCost: number): boolean {
        if (!this.isReady) return false;
        this.remainingMs = energyCost * ORIGINAL_ENERGY_STEP_MS / energyAtSpeed(this.playerSpeed);
        return true;
    }
}
