import { Entity } from "./Entity";
import { OriginalEnergyMeter, energyAtSpeed } from "../systems/OriginalEnergy";
import { originalSleepAfterAction, originalStartingSleep } from "../systems/OriginalMonsterAwareness";

export { MonsterType } from "../data/MonsterConfig";
import { MonsterType, MONSTER_DEFINITIONS } from "../data/MonsterConfig";

export class Monster extends Entity {
    public health: number;
    public readonly maxHealth: number;
    public readonly actionInterval: number;
    public readonly experienceReward: number;
    /** Original monster experience numerator (mexp * monster race level). */
    public readonly originalExperienceNumerator?: number;
    public readonly originalArmorClass?: number;
    public readonly originalRandomMovement: number;
    private readonly originalEnergyMeter: OriginalEnergyMeter;
    public readonly attackDice?: readonly [number, number];
    public readonly originalBlows?: readonly import("../data/MonsterConfig").MonsterBlow[];
    public readonly attackEffect?: string;
    public readonly immobile: boolean;
    /** Original monster sleep counter; spawner initializes sleeping monsters. */
    public originalSleep = 0;
    /** Set by the run-scoped unique registry; invoked exactly once on lethal damage. */
    public onOriginalDeath?: () => void;
    /** Source spawned flag: offspring grant XP but no generated treasure. */
    public originalReproduced = false;
    public originalHasteActions = 0;
    // Source fast/slow counters: spells1.cpp increments and caps at 200.
    // The archived source has no decrement path for these counters.
    public originalDeviceFast = 0;
    public originalDeviceSlow = 0;
    public originalConfusion = 0;
    public processOriginalConfusion(rng:()=>number=Math.random):void {
        if(this.originalConfusion>0)this.originalConfusion=Math.max(0,this.originalConfusion-1-Math.floor(rng()*(Math.floor((MONSTER_DEFINITIONS[this.type].originalDepth??0)/10)+1)));
    }
    public get originalEffectiveSpeed():number {
        return (MONSTER_DEFINITIONS[this.type].originalSpeed??110)+((this.originalHasteActions>0||this.originalDeviceFast>0)?10:0)-(this.originalDeviceSlow>0?10:0);
    }
    public hitsTaken = 0;

    constructor(
        x: number,
        y: number,
        public readonly type: MonsterType,
        depth: number = 1
    ) {
        super(x, y);

        const definition = MONSTER_DEFINITIONS[type];
        if (definition.originalId === undefined) {
            throw new Error(`Missing original monster race definition: ${MonsterType[type]}`);
        }
        this.originalArmorClass = definition.originalArmorClass;
        this.originalRandomMovement = definition.originalRandomMovement ?? 0;
        this.attackDice = definition.originalDamageDice;
        this.originalBlows = definition.originalBlows;
        this.attackEffect = definition.originalAttackEffect;
        this.immobile = !!definition.immobile;
        this.maxHealth = definition.originalHpDice
            ? definition.originalFlags?.includes("FORCE_MAXHP")
                ? definition.originalHpDice[0] * definition.originalHpDice[1]
                : rollDice(definition.originalHpDice)
            : (() => { throw new Error(`Missing original HP dice: ${MonsterType[type]}`); })();
        this.experienceReward = (definition.originalExperience ?? 0) * (definition.originalDepth ?? 1);
        this.originalExperienceNumerator = this.experienceReward;
        this.originalEnergyMeter = new OriginalEnergyMeter(definition.originalSpeed ?? 110);
        this.actionInterval = Math.max(1, Math.ceil(100 / energyAtSpeed(definition.originalSpeed ?? 110)));

        this.health = this.maxHealth;
    }

    public takeDamage(amount: number): void {
        if (amount > 0) this.originalSleep = 0; // cmd1.cpp: successful melee wakes victim.
        const wasAlive = !this.isDead;
        this.health = Math.max(0, this.health - amount);
        this.hitsTaken++;
        if (wasAlive && this.isDead) this.onOriginalDeath?.();
    }

    /** Called for monsters created by the dungeon spawner (PM_FORCE_SLEEP). */
    public initializeOriginalSleep(random: () => number = Math.random): void {
        this.originalSleep = originalStartingSleep(MONSTER_DEFINITIONS[this.type].originalSleep ?? 0, random);
    }

    public processOriginalSleep(distance: number, random: () => number = Math.random): boolean {
        if (this.originalSleep <= 0) return false;
        this.originalSleep = originalSleepAfterAction(this.originalSleep, distance, undefined, random);
        return this.originalSleep > 0;
    }

    public get isDead(): boolean {
        return this.health <= 0;
    }

    /** Aggravation increases source speed by 10 for a short period.
     * The real-time adapter counts monster actions rather than C++ world turns. */
    public applyOriginalHaste(actions = 10): void {
        this.originalHasteActions = Math.max(this.originalHasteActions, actions);
    }

    public canAct(): boolean {
        this.originalEnergyMeter.setSpeed(this.originalEffectiveSpeed);
        const ready = this.originalEnergyMeter.step();
        if (ready && this.originalHasteActions > 0) this.originalHasteActions--;
        return ready;
    }

}
/** Uniform dice rolls used by the original monster roster. */
export function rollDice(dice: readonly [number, number]): number {
    const [count, sides] = dice;
    let result = 0;
    for (let i = 0; i < count; i++) result += 1 + Math.floor(Math.random() * sides);
    return result;
}
