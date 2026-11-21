import { EQUIPPABLE_ARMOR_SLOTS, ArmorSlot, EquipmentSlot } from "../items/EquipmentSlot";
import { Entity } from "./Entity";
import { Item, ItemType } from "../items/Item";
import {
    ARMOR_DAMAGE_REDUCTION_SCALE,
    PLAYER_BASE_ATTACK,
    PLAYER_BASE_HEALTH,
    PLAYER_BASE_XP_REQUIREMENT,
    PLAYER_REGENERATION_INTERVAL_MS
} from "../core/GameConfig";
import { rollWarriorHitPoints } from "../systems/WarriorHitPoints";
import { DiceSystem } from "../systems/DiceSystem";
import { isOriginalMonsterMode } from "../data/OriginalMonsterMode";
import { originalXpThreshold, ORIGINAL_XP_FRACTION_SCALE, ORIGINAL_PLAYER_EXP_THRESHOLDS } from "../data/OriginalExperience";
import { weaponScore, armorScore } from "../systems/EquipmentEvaluation";
import { ORIGINAL_ENERGY_STEP_MS } from "../systems/OriginalEnergy";
import { WARRIOR_BASE_STATS, WARRIOR_STARTING_STR_INDEX, WARRIOR_STARTING_DEX_INDEX } from "../systems/WarriorStartingAttributes";
import { warriorStrengthDamageBonus, warriorDexterityArmorBonus } from "../systems/OriginalCombatRules";

export class Player extends Entity {
    public health: number;
    private readonly hitPointProgression: readonly number[];
    public maxHealth = PLAYER_BASE_HEALTH;

    public level = 1;
    /** Total accumulated experience, not experience within the current level. */
    public experience = 0;
    /** AngbandPlus 16-bit fractional XP accumulator. */
    public experienceFraction = 0;
    public gold = 0;
    public readonly baseStats = { ...WARRIOR_BASE_STATS };
    public strengthIndex = WARRIOR_STARTING_STR_INDEX;
    public dexterityIndex = WARRIOR_STARTING_DEX_INDEX;

    /** Real-time status durations in milliseconds; only applied by original-mode attacks. */
    public poisonRemainingMs = 0;
    public paralysisRemainingMs = 0;
    /** Brief recovery protection so a stationary gazer cannot permanently lock controls. */
    public paralysisRecoveryMs = 0;
    private poisonTickMs = 0;
    /** Original-style status defenses. No equipment currently grants these flags;
     * the equipment-property integration is a separate milestone. */
    public statusDefenses = { freeAction: false, poisonResistance: false, poisonOpposition: false, savingThrowPercent: 0 };
    private statusRoll: () => number = Math.random;
    /** Injectable for deterministic browser/headless regression tests. */
    public setStatusRandomSource(random: () => number): void { this.statusRoll = random; }
    private resistsStatus(effect: "POISON" | "PARALYZE"): boolean {
        const defenses = this.statusDefenses;
        if (effect === "POISON" && (defenses.poisonResistance || defenses.poisonOpposition)) {
            console.log("[UTUMNO][BALANCE][PLAYER][STATUS][RESIST] POISON | Reason resistance");
            return true;
        }
        if (effect === "PARALYZE") {
            if (defenses.freeAction) {
                console.log("[UTUMNO][BALANCE][PLAYER][STATUS][RESIST] PARALYZE | Reason Free Action");
                return true;
            }
            // AngbandPlus melee1.cpp: percent(SKILL_SAV) after Free Action.
            const chance = Math.max(0, Math.min(100, defenses.savingThrowPercent));
            if (this.statusRoll() * 100 < chance) {
                console.log(`[UTUMNO][BALANCE][PLAYER][STATUS][RESIST] PARALYZE | Reason saving throw | Chance ${chance}%`);
                return true;
            }
        }
        return false;
    }
    public get isParalyzed(): boolean { return this.paralysisRemainingMs > 0; }
    public applyMonsterStatus(effect: "POISON" | "PARALYZE"): void {
        if (this.isDead || this.resistsStatus(effect)) return;
        const previous = effect === "POISON" ? this.poisonRemainingMs : this.paralysisRemainingMs;
        if (effect === "POISON") this.poisonRemainingMs = Math.max(this.poisonRemainingMs, 6000);
        else {
            // Repeated gazes cannot extend an active paralysis or immediately
            // reapply it during the recovery window. The status clock is shared
            // by the browser and headless simulation.
            if (this.paralysisRemainingMs > 0 || this.paralysisRecoveryMs > 0) {
                console.log(`[UTUMNO][BALANCE][PLAYER][STATUS][RESIST] PARALYZE | Active ${Math.round(this.paralysisRemainingMs)}ms | Recovery ${Math.round(this.paralysisRecoveryMs)}ms`);
                return;
            }
            this.paralysisRemainingMs = 1200;
        }
        const remaining = effect === "POISON" ? this.poisonRemainingMs : this.paralysisRemainingMs;
        const event = previous > 0 ? "REFRESH" : "APPLY";
        console.log(`[UTUMNO][BALANCE][PLAYER][STATUS][${event}] ${effect} | Previous ${previous}ms | Remaining ${remaining}ms | HP ${this.health}/${this.maxHealth}`);
    }
    /** Shared browser/headless status clock. Status damage bypasses armour. */
    public updateMonsterStatuses(deltaMs: number): void {
        const dt = Math.max(0, deltaMs);
        if (this.isDead) return;
        const wasPoisoned = this.poisonRemainingMs > 0;
        const wasParalyzed = this.paralysisRemainingMs > 0;
        if (this.poisonRemainingMs > 0) {
            const active = Math.min(dt, this.poisonRemainingMs);
            this.poisonRemainingMs = Math.max(0, this.poisonRemainingMs - dt);
            this.poisonTickMs += active;
            while (this.poisonTickMs >= 1000 && !this.isDead) {
                this.poisonTickMs -= 1000;
                this.health = Math.max(0, this.health - 1);
                console.log(`[UTUMNO][BALANCE][PLAYER][STATUS][POISON_TICK] HP ${this.health}/${this.maxHealth}`);
            }
        } else this.poisonTickMs = 0;
        // Recovery begins exactly when paralysis ends, even if dt crosses
        // the boundary; account for elapsed time after that boundary.
        const paralysisBefore = this.paralysisRemainingMs;
        this.paralysisRemainingMs = Math.max(0, paralysisBefore - dt);
        if (paralysisBefore > 0 && this.paralysisRemainingMs === 0) {
            this.paralysisRecoveryMs = Math.max(0, 1500 - Math.max(0, dt - paralysisBefore));
        } else if (paralysisBefore === 0) {
            this.paralysisRecoveryMs = Math.max(0, this.paralysisRecoveryMs - dt);
        }
        if (wasPoisoned && this.poisonRemainingMs === 0) console.log("[UTUMNO][BALANCE][PLAYER][STATUS][END] POISON");
        if (wasParalyzed && this.paralysisRemainingMs === 0) console.log("[UTUMNO][BALANCE][PLAYER][STATUS][END] PARALYZE");
    }
    private regenerationTimer = 0;
    /** AngbandPlus player.cpp uses a 16-bit fixed-point HP remainder. */
    private originalHpRegenFraction = 0;
    public readonly inventory: Item[] = [];
    public equippedWeapon?: Item;
    /** Independent armour slots; more equipment categories can be added later. */
    public readonly equippedArmorSlots: Partial<Record<ArmorSlot, Item>> = {};

    /** Temporary compatibility accessor for the existing single-armour HUD. */
    public get equippedArmor(): Item | undefined {
        return this.equippedArmorSlots[EquipmentSlot.Chest];
    }
    public set equippedArmor(item: Item | undefined) {
        if (item) this.equippedArmorSlots[EquipmentSlot.Chest] = item;
        else delete this.equippedArmorSlots[EquipmentSlot.Chest];
    }

    public getEquippedArmor(slot: ArmorSlot): Item | undefined {
        return this.equippedArmorSlots[slot];
    }

    public isEquipped(item: Item): boolean {
        return this.equippedWeapon === item || EQUIPPABLE_ARMOR_SLOTS.some(slot => this.equippedArmorSlots[slot] === item);
    }

    constructor(
        x: number,
        y: number
    ) {
        super(x, y);

        this.hitPointProgression = rollWarriorHitPoints();
        this.maxHealth = this.hitPointProgression[0];
        this.health = this.maxHealth;
    }

    public takeDamage(amount: number, alreadyReduced = false): void {
        const healthBefore = this.health;
        const damageReduction = ARMOR_DAMAGE_REDUCTION_SCALE / (ARMOR_DAMAGE_REDUCTION_SCALE + this.defensePower);
        const damage = alreadyReduced ? Math.max(0, Math.floor(amount)) : Math.max(1, Math.round(amount * damageReduction));

        this.health = Math.max(0, this.health - damage);
        if (!isOriginalMonsterMode()) this.regenerationTimer = 0;

        console.log(
            `[UTUMNO][BALANCE][PLAYER][DAMAGE] Incoming ${amount} | Defense ${this.defensePower} | Damage ${damage} | HP ${healthBefore} -> ${this.health}/${this.maxHealth}`
        );
    }

    public heal(amount: number): number {
        if (this.isDead || this.health >= this.maxHealth || amount <= 0) {
            return 0;
        }

        const healthBefore = this.health;
        this.health = Math.min(this.maxHealth, this.health + amount);

        console.log(
            `[UTUMNO][BALANCE][PLAYER][HEAL] HP ${healthBefore} -> ${this.health}/${this.maxHealth}`
        );

        return this.health - healthBefore;
    }

    public gainExperience(amount: number): void {
        if (!Number.isSafeInteger(amount) || amount <= 0) return;
        this.experience += amount;
        while (this.level < ORIGINAL_PLAYER_EXP_THRESHOLDS.length && this.experience >= this.experienceToNextLevel) this.levelUp();
    }

    /** Original monster XP: (mexp * monster race level) / player level.
     * The reference retains the remainder as a 16-bit fixed-point fraction. */
    public gainMonsterExperience(numerator: number): number {
        if (!Number.isSafeInteger(numerator) || numerator <= 0) return 0;
        const before = this.experience;
        const levelAtKill = this.level;
        const whole = Math.floor(numerator / levelAtKill);
        const remainder = numerator % levelAtKill;
        const fraction = Math.floor(remainder * ORIGINAL_XP_FRACTION_SCALE / levelAtKill);
        const combined = this.experienceFraction + fraction;
        this.experienceFraction = combined % ORIGINAL_XP_FRACTION_SCALE;
        this.gainExperience(whole + Math.floor(combined / ORIGINAL_XP_FRACTION_SCALE));
        return this.experience - before;
    }

    public get experienceToNextLevel(): number {
        return originalXpThreshold(Math.min(this.level, ORIGINAL_PLAYER_EXP_THRESHOLDS.length));
    }

    public get experienceAtCurrentLevel(): number {
        return this.level <= 1 ? 0 : originalXpThreshold(this.level - 1);
    }

    public get isDead(): boolean {
        return this.health <= 0;
    }

    public updateRegeneration(deltaMs: number): void {
        this.updateMonsterStatuses(deltaMs);
        if (this.poisonRemainingMs > 0 || this.isDead) {
            this.regenerationTimer = 0;
            return;
        }
        if (this.health >= this.maxHealth) {
            this.regenerationTimer = 0;
            return;
        }

        this.regenerationTimer += deltaMs;

        if (isOriginalMonsterMode()) {
            // AngbandPlus player.cpp: ProcessWorld every 10 game turns, then
            // RegenHP(PY_REGEN_NORMAL=197). Use the established 50 ms/turn
            // runtime adapter; retain the original 16-bit fractional HP.
            const interval = ORIGINAL_ENERGY_STEP_MS * 10;
            while (this.regenerationTimer >= interval && this.health < this.maxHealth) {
                this.regenerationTimer -= interval;
                const hpFixed = this.maxHealth * 197 + 1442 + this.originalHpRegenFraction;
                const whole = Math.floor(hpFixed / 65536);
                this.originalHpRegenFraction = hpFixed % 65536;
                if (whole > 0) {
                    const before = this.health;
                    this.health = Math.min(this.maxHealth, this.health + whole);
                    console.log(`[UTUMNO][BALANCE][PLAYER][REGEN] HP ${before} -> ${this.health}/${this.maxHealth}`);
                }
            }
            if (this.health === this.maxHealth) this.originalHpRegenFraction = 0;
            return;
        }

        if (this.regenerationTimer >= PLAYER_REGENERATION_INTERVAL_MS) {
            const healthBefore = this.health;

            this.health = Math.min(this.maxHealth, this.health + 1);
            this.regenerationTimer = 0;

            console.log(
                `[UTUMNO][BALANCE][PLAYER][REGEN] HP ${healthBefore} -> ${this.health}/${this.maxHealth}`
            );
        }
    }

    public addItem(item: Item): void {
        if (item.type === ItemType.Consumable) {
            const existing = this.inventory.find(existing =>
                existing.type === ItemType.Consumable &&
                existing.name === item.name &&
                existing.strength === item.strength &&
                existing.effect === item.effect &&
                existing.baseValue === item.baseValue
            );

            if (existing) {
                existing.quantity += item.quantity;
                this.inventory.splice(this.inventory.indexOf(existing), 1);
                this.inventory.unshift(existing);
                return;
            }
        }

        this.inventory.unshift(item);
    }

    public removeItem(item: Item): boolean {
        const index = this.inventory.indexOf(item);

        if (index === -1) {
            return false;
        }

        if (item.type === ItemType.Consumable && item.quantity > 1) {
            item.quantity--;
            return true;
        }

        this.inventory.splice(index, 1);

        if (this.equippedWeapon === item) {
            this.equippedWeapon = undefined;
        }

        for (const slot of EQUIPPABLE_ARMOR_SLOTS) {
            if (this.equippedArmorSlots[slot] === item) delete this.equippedArmorSlots[slot];
        }

        return true;
    }

    public equipItem(item: Item): void {
        const index = this.inventory.indexOf(item);
        if (index < 0) return;
        if (item.type === ItemType.Weapon) {
            const previous = this.equippedWeapon;
            this.inventory.splice(index, 1);
            if (previous) this.inventory.unshift(previous);
            this.equippedWeapon = item;
        } else if (item.type === ItemType.Armor) {
            const slot = item.equipmentSlot;
            if (!slot || !EQUIPPABLE_ARMOR_SLOTS.includes(slot as ArmorSlot)) return;
            const armorSlot = slot as ArmorSlot;
            const previous = this.equippedArmorSlots[armorSlot];
            this.inventory.splice(index, 1);
            if (previous) this.inventory.unshift(previous);
            this.equippedArmorSlots[armorSlot] = item;
        }
    }

    public unequipItem(item: Item): void {
        if (this.equippedWeapon === item) {
            this.equippedWeapon = undefined;
        } else {
            const slot = EQUIPPABLE_ARMOR_SLOTS.find(slot => this.equippedArmorSlots[slot] === item);
            if (!slot) return;
            delete this.equippedArmorSlots[slot];
        }
        this.inventory.unshift(item);
    }

    private weaponEvaluationContext() {
        return {
            level: this.level,
            strengthIndex: this.strengthIndex,
            dexterityIndex: this.dexterityIndex,
            armorToHit: Object.values(this.equippedArmorSlots).reduce((n, armor) => n + (armor?.toHit ?? 0), 0),
            monsterAC: 10
        };
    }

    public equipIfBetter(item: Item): void {
        if (item.type === ItemType.Weapon) {
            if (!this.equippedWeapon || weaponScore(item, isOriginalMonsterMode(), this.weaponEvaluationContext()) > weaponScore(this.equippedWeapon, isOriginalMonsterMode(), this.weaponEvaluationContext())) this.equipItem(item);
        } else if (item.type === ItemType.Armor) {
            const slot = item.equipmentSlot;
            if (!slot || !EQUIPPABLE_ARMOR_SLOTS.includes(slot as ArmorSlot)) return;
            const current = this.equippedArmorSlots[slot as ArmorSlot];
            if (!current || armorScore(item) > armorScore(current)) this.equipItem(item);
        }
    }

    /** Original mode returns the character's Strength to-damage modifier.
     * Weapon dice and the weapon's to-damage bonus are added separately.
     * No non-weapon to-damage items are represented in the current item model.
     */
    public get attackPower(): number {
        return isOriginalMonsterMode() ? warriorStrengthDamageBonus(this.strengthIndex) : PLAYER_BASE_ATTACK;
    }

    public get defensePower(): number {
        const equipmentAC = EQUIPPABLE_ARMOR_SLOTS.reduce((total, slot) => total + (this.equippedArmorSlots[slot]?.defense ?? 0), 0);
        // Original source xtra1.cpp adds DEX to_a to all equipped armour AC.
        // Legacy mode retains its existing equipment-only defence calculation.
        return equipmentAC + (isOriginalMonsterMode() ? warriorDexterityArmorBonus(this.dexterityIndex) : 0);
    }

    /** Pre-rolled Human Warrior maximum HP at a given level. */
    public maxHealthAtLevel(level: number): number {
        if (!Number.isSafeInteger(level) || level < 1 || level > this.hitPointProgression.length) throw new RangeError("Unsupported Warrior level");
        return this.hitPointProgression[level - 1];
    }

    private levelUp(): void {
        this.level++;
        this.maxHealth = this.hitPointProgression[Math.min(this.level, this.hitPointProgression.length) - 1];

        console.log(
            `[UTUMNO][BALANCE][PLAYER][LEVEL] Level ${this.level} | Max HP ${this.maxHealth} | XP to next ${this.experienceToNextLevel}`
        );
    }

    /** Development-only level calibration. Called exclusively by src/debug. */
    public debugSetLevel(target: number): void {
        if (!Number.isSafeInteger(target) || target < 1 || target > this.hitPointProgression.length) {
            throw new RangeError("Unsupported Warrior level");
        }
        this.level = target;
        this.experience = this.experienceAtCurrentLevel;
        this.experienceFraction = 0;
        this.maxHealth = this.maxHealthAtLevel(target);
        this.health = Math.min(this.health, this.maxHealth);
    }

    public addGold(amount: number): void {
        if (!Number.isSafeInteger(amount) || amount <= 0) {
            return;
        }

        this.gold += amount;
    }

    public spendGold(amount: number): boolean {
        if (!Number.isSafeInteger(amount) || amount <= 0) {
            return false;
        }

        if (this.gold < amount) {
            return false;
        }

        this.gold -= amount;
        return true;
    }
}