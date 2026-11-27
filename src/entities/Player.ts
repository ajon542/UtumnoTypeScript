import { ORIGINAL_ARTIFACT_BY_ID } from "../data/OriginalArtifactCatalog";
import { ORIGINAL_EGO_BY_ID } from "../data/OriginalEgos";
import { originalDeviceKind } from "../data/OriginalDeviceData";
import { ORIGINAL_LAUNCHER_HOLD } from "../data/OriginalRangedData";
import { EQUIPMENT_DEFENSE_FLAGS, equipmentAdjustedStat, type EquipmentFlag, type EquipmentStat } from "../items/EquipmentProperties";
import type { CombatObserver } from "../systems/CombatTelemetry";
import { EQUIPPABLE_ARMOR_SLOTS, ArmorSlot, EquipmentSlot, isRingSlot } from "../items/EquipmentSlot";
import { Entity } from "./Entity";
import { Item, ItemType } from "../items/Item";
import { cloneStockItem } from "../items/ItemFactory";
import { canCarry, packStackTarget, canStack, MAX_BACKPACK_STACK } from "../items/BackpackRules";
import {
    PLAYER_BASE_HEALTH,
    PLAYER_BASE_XP_REQUIREMENT,
} from "../core/GameConfig";
import { rollWarriorHitPoints } from "../systems/WarriorHitPoints";
import { DiceSystem } from "../systems/DiceSystem";
import { originalXpThreshold, ORIGINAL_XP_FRACTION_SCALE, ORIGINAL_PLAYER_EXP_THRESHOLDS } from "../data/OriginalExperience";
import { weaponScore, armorScore } from "../systems/EquipmentEvaluation";
import { ORIGINAL_ENERGY_STEP_MS } from "../systems/OriginalEnergy";
import { originalEncumbrance } from "../systems/OriginalEncumbrance";
import { WARRIOR_BASE_STATS, WARRIOR_CLASS_BONUS, WARRIOR_STARTING_STR_INDEX, WARRIOR_STARTING_DEX_INDEX, modifiedStat, statIndex } from "../systems/WarriorStartingAttributes";
import { warriorStrengthDamageBonus, warriorDexterityArmorBonus } from "../systems/OriginalCombatRules";

export class Player extends Entity {
    public health: number;
    private hitPointProgression: readonly number[];
    public maxHealth = PLAYER_BASE_HEALTH;

    public level = 1;
    /** Total accumulated experience, not experience within the current level. */
    public experience = 0;
    /** AngbandPlus 16-bit fractional XP accumulator. */
    public experienceFraction = 0;
    public gold = 0;
    /** No mana for a Human Warrior. The source DRAIN_MANA spell is harmless at zero mana. */
    public mana = 0;
    public maxMana = 0;
    /** Temporary stat damage reduces current, not maximum, stats (spells1.cpp). */
    public readonly currentStats: Record<"str" | "dex" | "con" | "int" | "wis" | "chr", number> = {
        str: modifiedStat(WARRIOR_BASE_STATS.str, WARRIOR_CLASS_BONUS.str),
        dex: modifiedStat(WARRIOR_BASE_STATS.dex, WARRIOR_CLASS_BONUS.dex),
        con: modifiedStat(WARRIOR_BASE_STATS.con, WARRIOR_CLASS_BONUS.con),
        int: modifiedStat(WARRIOR_BASE_STATS.int, WARRIOR_CLASS_BONUS.int),
        wis: modifiedStat(WARRIOR_BASE_STATS.wis, WARRIOR_CLASS_BONUS.wis),
        chr: modifiedStat(WARRIOR_BASE_STATS.chr, WARRIOR_CLASS_BONUS.chr)
    };
    public readonly baseStats = { ...WARRIOR_BASE_STATS };
    private intrinsicStrengthIndex = WARRIOR_STARTING_STR_INDEX;
    private intrinsicDexterityIndex = WARRIOR_STARTING_DEX_INDEX;
    public get strengthIndex(): number { return this.equipmentStatBonus("str") ? statIndex(this.effectiveStat("str")) : this.intrinsicStrengthIndex; }
    public set strengthIndex(value: number) { this.intrinsicStrengthIndex = value; }
    public get dexterityIndex(): number { return this.equipmentStatBonus("dex") ? statIndex(this.effectiveStat("dex")) : this.intrinsicDexterityIndex; }
    public set dexterityIndex(value: number) { this.intrinsicDexterityIndex = value; }

    public wornEquipment(): Item[] {
        return [this.equippedWeapon, ...Object.values(this.equippedArmorSlots)].filter((i): i is Item=>!!i);
    }
    public equipmentStatBonus(stat: EquipmentStat, knownOnly = false): number {
        return this.wornEquipment().reduce((n,i)=>n+(!knownOnly||i.equipmentKnown?(i.equipmentProperties?.statBonuses?.[stat]??0):0),0);
    }
    public effectiveStat(stat: EquipmentStat): number {
        return equipmentAdjustedStat(this.currentStats[stat],this.equipmentStatBonus(stat));
    }
    public hasEquipmentFlag(flag: EquipmentFlag, knownOnly = false): boolean {
        return this.wornEquipment().some(i=>(!knownOnly||i.equipmentKnown)&&i.equipmentProperties?.flags?.includes(flag));
    }
    /** Read effective defenses on demand, so even removal/import cannot leave stale buffs. */
    public get effectiveStatusDefenses(): Player["statusDefenses"] {
        const d={...this.statusDefenses};
        for(const item of this.wornEquipment()) for(const flag of item.equipmentProperties?.flags??[]) {
            const key=EQUIPMENT_DEFENSE_FLAGS[flag as keyof typeof EQUIPMENT_DEFENSE_FLAGS];
            if(key)d[key]=true;
        }
        if(this.acidOppositionRemainingMs>0)d.acidOpposition=true;
        if(this.elecOppositionRemainingMs>0)d.elecOpposition=true;
        if(this.poisonOppositionRemainingMs>0)d.poisonOpposition=true;
        if(this.fireOppositionRemainingMs>0)d.fireOpposition=true;
        if(this.coldOppositionRemainingMs>0)d.coldOpposition=true;
        return d;
    }


    /** Real-time status durations in milliseconds; applied by original AngbandPlus attacks. */
    public poisonRemainingMs = 0;
    public paralysisRemainingMs = 0;
    /** Brief recovery protection so a stationary gazer cannot permanently lock controls. */
    public paralysisRecoveryMs = 0;
    /** AngbandPlus: timed blind/confused/afraid decrease every 10 game turns.
     * Runtime adapter: current game tick (30ms) x 10 per status unit. */
    public blindnessRemainingMs = 0;
    public confusionRemainingMs = 0;
    public fearRemainingMs = 0;
    /** Source traps apply timed slowness, temporary cut wounds, poison and sleep.
     * Duration is converted from original 10-world-tick status units. */
    public slowRemainingMs = 0;
    /** Positive timed speed from a Potion of Speed. */
    public hasteRemainingMs = 0;
    public get isHasted(): boolean { return this.hasteRemainingMs > 0; }
    // Temporary elemental opposition is independent of equipment/innate defenses.
    public acidOppositionRemainingMs = 0;
    public elecOppositionRemainingMs = 0;
    public poisonOppositionRemainingMs = 0;
    private artifactRechargeElapsedMs = 0;
    public fireOppositionRemainingMs = 0;
    public coldOppositionRemainingMs = 0;
    // Source xtra1.cpp: separate heroism and berserk timers; blessing and
    // holy chant share one timer. Bonuses apply only while active.
    public heroismRemainingMs = 0;
    public berserkRemainingMs = 0;
    public blessingRemainingMs = 0;
    public get temporaryToHitBonus(): number {
        return (this.heroismRemainingMs > 0 ? 12 : 0) +
            (this.berserkRemainingMs > 0 ? 24 : 0) + (this.blessingRemainingMs > 0 ? 10 : 0);
    }
    public get temporaryArmorBonus(): number {
        return (this.berserkRemainingMs > 0 ? -10 : 0) + (this.blessingRemainingMs > 0 ? 5 : 0);
    }
    public get temporaryMaxHealthBonus(): number {
        return (this.heroismRemainingMs > 0 ? 10 : 0) + (this.berserkRemainingMs > 0 ? 30 : 0);
    }
    public get resistsFear(): boolean {
        return this.effectiveStatusDefenses.fearResistance || this.heroismRemainingMs > 0 || this.berserkRemainingMs > 0;
    }
    private syncBuffHealth(previousBonus: number): void {
        const difference = this.temporaryMaxHealthBonus - previousBonus;
        if (difference === 0) return;
        this.maxHealth += difference;
        this.health = Math.min(this.health, this.maxHealth);
    }
    /** Extend a source timer without multiplying its bonuses. HP overflow is
     * clamped when a buff expires, rather than subtracting HP or dealing damage. */
    public extendCombatBuff(buff: "heroism" | "berserk" | "blessing", turns: number): boolean {
        if (this.isDead || !Number.isFinite(turns) || turns <= 0) return false;
        const previousBonus = this.temporaryMaxHealthBonus;
        const key = buff === "heroism" ? "heroismRemainingMs" : buff === "berserk" ? "berserkRemainingMs" : "blessingRemainingMs";
        const observed = this[key] === 0;
        const unit = 10 * ORIGINAL_ENERGY_STEP_MS;
        this[key] = Math.min(10000 * unit, this[key] + Math.floor(turns) * unit);
        this.syncBuffHealth(previousBonus);
        return observed;
    }
    public cutSeverity = 0;
    private cutTickMs = 0;
    public get isSlowed(): boolean { return this.slowRemainingMs > 0; }
    public applyOriginalSlowTurns(turns: number): void {
        this.slowRemainingMs += Math.max(0, turns) * 10 * ORIGINAL_ENERGY_STEP_MS;
    }
    public applyOriginalCut(amount: number): void {
        this.cutSeverity = Math.min(1000, this.cutSeverity + Math.max(0, Math.floor(amount)));
    }
    public applyOriginalPoisonTurns(turns: number): void {
        if (this.effectiveStatusDefenses.poisonResistance || this.effectiveStatusDefenses.poisonOpposition) return;
        this.poisonRemainingMs += Math.max(0, turns) * 10 * ORIGINAL_ENERGY_STEP_MS;
    }
    public applyOriginalSleepTurns(turns: number): void {
        if (this.effectiveStatusDefenses.freeAction) return;
        this.paralysisRemainingMs += Math.max(0, turns) * 10 * ORIGINAL_ENERGY_STEP_MS;
    }

    /** Clear active timed conditions and their pending damage ticks, without healing or restoring attributes. */
    /** Recall is a pending level transition, not a combat buff. */
    public recallRemainingMs = 0;
    public advanceRecall(deltaMs: number): boolean {
        if (this.isDead || this.recallRemainingMs <= 0) return false;
        this.recallRemainingMs = Math.max(0, this.recallRemainingMs - Math.max(0, deltaMs));
        return this.recallRemainingMs === 0;
    }

    public clearTimedStatusEffects(): void {
        this.recallRemainingMs = 0;
        this.poisonRemainingMs = this.paralysisRemainingMs = this.paralysisRecoveryMs = 0;
        this.blindnessRemainingMs = this.confusionRemainingMs = this.fearRemainingMs = 0;
        this.slowRemainingMs = this.hasteRemainingMs = 0;
        this.fireOppositionRemainingMs = this.coldOppositionRemainingMs = 0;
        this.acidOppositionRemainingMs = this.elecOppositionRemainingMs = this.poisonOppositionRemainingMs = 0;
        const previousBonus = this.temporaryMaxHealthBonus;
        this.heroismRemainingMs = this.berserkRemainingMs = this.blessingRemainingMs = 0;
        this.syncBuffHealth(previousBonus);
        this.cutSeverity = this.poisonTickMs = this.cutTickMs = 0;
    }

    public get isBlind(): boolean { return this.blindnessRemainingMs > 0; }
    public get isConfused(): boolean { return this.confusionRemainingMs > 0; }
    public get isAfraid(): boolean { return this.fearRemainingMs > 0; }
    /** Deterministic direction perturbation for the current top-down control adapter. */
    public confusedMovement(dx: number, dy: number, random: () => number = Math.random): readonly [number, number] {
        if (!this.isConfused) return [dx, dy];
        // Unlike a plain UI label, confusion interferes with choosing a precise
        // direction. No extra player action is granted or charged here.
        const directions: readonly (readonly [number, number])[] = [
            [-1,-1], [0,-1], [1,-1], [-1,0], [1,0], [-1,1], [0,1], [1,1]
        ];
        return directions[Math.min(7, Math.floor(Math.max(0, random()) * 8))];
    }
    private poisonTickMs = 0;
    /** Intrinsic / developer defenses only; combat reads effectiveStatusDefenses. */
    public statusDefenses = {
        freeAction: false, featherFall: false, poisonResistance: false, poisonOpposition: false,
        savingThrowPercent: 0, blindnessResistance: false, confusionResistance: false, fearResistance: false,
        acidResistance: false, elecResistance: false, fireResistance: false, coldResistance: false,
        lightResistance: false, darkResistance: false,
        acidOpposition: false, elecOpposition: false, fireOpposition: false, coldOpposition: false,
        acidImmunity: false, elecImmunity: false, fireImmunity: false, coldImmunity: false,
        strengthSustain: false, dexteritySustain: false, constitutionSustain: false, disenchantResistance: false, seeInvisible: false
    };
    private statusRoll: () => number = Math.random;
    /** Injectable for deterministic browser/headless regression tests. */
    public setStatusRandomSource(random: () => number): void { this.statusRoll = random; }
    private resistsStatus(effect: "POISON" | "PARALYZE"): boolean {
        const defenses = this.effectiveStatusDefenses;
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
    /** Source melee2.cpp RF5_SCARE, RF5_BLIND, RF5_CONF, RF5_CAUSE_1.
     * One save per spell (not per animation frame); original spell durations
     * use max(current, old+new), represented in 500ms world-tick units. */
    public resistOriginalSpell(spell: "SCARE" | "BLIND" | "CONF" | "CAUSE_1" | "SLOW"): boolean {
        const d = this.effectiveStatusDefenses;
        if ((spell === "SLOW" && d.freeAction) ||
            (spell === "SCARE" && this.resistsFear) ||
            (spell === "BLIND" && d.blindnessResistance) ||
            (spell === "CONF" && d.confusionResistance)) return true;
        return this.statusRoll() * 100 < Math.max(0, Math.min(100, d.savingThrowPercent));
    }
    public applyOriginalSpellStatus(spell: "SCARE" | "BLIND" | "CONF", turns: number): void {
        if (this.isDead) return;
        const ms = Math.max(0, Math.floor(turns)) * 10 * ORIGINAL_ENERGY_STEP_MS;
        if (spell === "SCARE" && !this.resistsFear) this.fearRemainingMs += ms;
        if (spell === "BLIND") this.blindnessRemainingMs += ms;
        if (spell === "CONF") this.confusionRemainingMs += ms;
        console.log(`[UTUMNO][BALANCE][PLAYER][STATUS][APPLY] ${spell} | Added ${ms}ms | HP ${this.health}/${this.maxHealth}`);
    }
    /** melee1.cpp RBE_BLIND/CONFUSE/TERRIFY: successful hit applies status;
     * only fear has a saving throw. Duration is randint(monster level)+10 or +3. */
    public applyOriginalMeleeCondition(effect: "BLIND" | "CONFUSE" | "TERRIFY", level: number, random: () => number = Math.random): void {
        if (this.isDead) return;
        const defenses = this.effectiveStatusDefenses;
        if (effect === "BLIND" && defenses.blindnessResistance) return;
        if (effect === "CONFUSE" && defenses.confusionResistance) return;
        if (effect === "TERRIFY" && (this.resistsFear ||
            this.statusRoll() * 100 < Math.max(0, Math.min(100, defenses.savingThrowPercent)))) return;
        const turns = (effect === "BLIND" ? 10 : 3) + 1 +
            Math.floor(Math.max(0, random()) * Math.max(1, Math.floor(level)));
        this.applyOriginalSpellStatus(effect === "BLIND" ? "BLIND" : effect === "CONFUSE" ? "CONF" : "SCARE", turns);
    }

    /** spells1.cpp acid_dam/elec_dam/fire_dam/cold_dam.
     * The current item system cannot yet represent elemental inventory damage
     * or acid erosion of an enchantment; HP resistance/immunity is source-derived. */
    public takeOriginalElementalDamage(element: "ACID" | "ELEC" | "FIRE" | "COLD", incoming: number): number {
        const prefix = element.toLowerCase() as "acid" | "elec" | "fire" | "cold";
        const defenses = this.effectiveStatusDefenses;
        if (incoming <= 0 || defenses[`${prefix}Immunity`]) return 0;
        let damage = Math.max(0, Math.floor(incoming));
        if (defenses[`${prefix}Resistance`]) damage = Math.floor((damage + 2) / 3);
        const timedOpposition = (element === "FIRE" && this.fireOppositionRemainingMs > 0) ||
            (element === "COLD" && this.coldOppositionRemainingMs > 0);
        if (defenses[`${prefix}Opposition`] || timedOpposition) damage = Math.floor((damage + 2) / 3);
        this.takeDamage(damage);
        return damage;
    }

    /** spells1.cpp dec_stat(stat, 10, FALSE): current stat only, sustains block.
     * STR/DEX indices are refreshed immediately for combat and AC calculations. */
    public applyOriginalStatDrain(stat: "STR" | "DEX" | "CON" | "INT" | "WIS" | "CHR", random: () => number = Math.random): boolean {
        const key = stat.toLowerCase() as keyof typeof this.currentStats;
        if ((stat === "STR" && this.effectiveStatusDefenses.strengthSustain) ||
            (stat === "DEX" && this.effectiveStatusDefenses.dexteritySustain) ||
            (stat === "CON" && this.effectiveStatusDefenses.constitutionSustain) || this.hasEquipmentFlag(`SUST_${stat}` as EquipmentFlag)) return false;
        let current = this.currentStats[key];
        if (current <= 3) return false;
        if (current <= 18) current--;
        else {
            const maxLossRoll = Math.floor((Math.floor((current - 18) / 2) + 1) / 2) + 1;
            const loss = Math.max(5, Math.floor(((1 + Math.floor(Math.max(0, random()) * maxLossRoll)) + maxLossRoll) * 10 / 100));
            current = Math.max(18, current - loss);
        }
        this.currentStats[key] = Math.max(3, current);
        if (stat === "STR") this.strengthIndex = statIndex(current);
        if (stat === "DEX") this.dexterityIndex = statIndex(current);
        console.log(`[UTUMNO][BALANCE][PLAYER][STAT_DRAIN] ${stat} | Current ${current}`);
        return true;
    }

    /** Restore a drained stat to its undamaged, class-adjusted starting value.
     * Permanent stat increases are not yet implemented. Never reduce a higher stat. */
    public restoreOriginalStat(stat: "STR" | "DEX"): boolean {
        const key = stat === "STR" ? "str" : "dex";
        const maximum = modifiedStat(this.baseStats[key], WARRIOR_CLASS_BONUS[key]);
        if (this.currentStats[key] >= maximum) return false;
        this.currentStats[key] = maximum;
        if (stat === "STR") this.strengthIndex = statIndex(maximum);
        else this.dexterityIndex = statIndex(maximum);
        return true;
    }

    /** melee2.cpp RF5_DRAIN_MANA: randint(race level)/2 + 1 mana;
     * heals the caster for 6 per drained point. Warriors begin at zero. */
    public drainOriginalMana(raceLevel: number, random: () => number = Math.random): number {
        if (this.mana <= 0) return 0;
        const drain = Math.min(this.mana, Math.floor((1 + Math.floor(Math.max(0, random()) * Math.max(1, raceLevel))) / 2) + 1);
        this.mana -= drain;
        return drain;
    }

    /** Original thief dex saving throw from tables.cpp adj_dex_safe. */
    public resistsOriginalTheft(random: () => number = Math.random): boolean {
        const dexSafety = [0,1,2,3,4,5,5,6,6,7,7,8,8,9,9,10,10,15,15,20,25,30,35,40,45,50,60,70,80,90,100,100,100,100,100,100,100,100];
        const chance = Math.min(100, dexSafety[Math.min(37, Math.max(0, this.dexterityIndex))] + this.level);
        return !this.isParalyzed && random() * 100 < chance;
    }

    /** melee1.cpp EAT_GOLD: (gold+randint(gold))/15, min 2, max gold. */
    public stealOriginalGold(random: () => number = Math.random): number {
        if (this.gold === 0) return 0;
        const amount = Math.min(this.gold, Math.max(2, Math.floor((this.gold + 1 + Math.floor(random() * this.gold)) / 15)));
        this.gold -= amount;
        console.log(`[UTUMNO][BALANCE][PLAYER][THEFT] GOLD | Lost ${amount} | Remaining ${this.gold}`);
        return amount;
    }

    /** melee1.cpp RBE_EAT_ITEM: try ten random pack slots, leave artifacts
     * and worn equipment alone; a stack loses only one item. */
    public stealOriginalPackItem(random: () => number = Math.random): boolean {
        for (let i = 0; i < 10; i++) {
            const index = Math.min(22, Math.floor(Math.max(0, random()) * 23));
            const item = this.inventory[index];
            if (!item || item.originalArtifact) continue;
            if (this.removeItem(item)) {
                console.log(`[UTUMNO][BALANCE][PLAYER][THEFT] ITEM | ${item.name}`);
                return true;
            }
        }
        return false;
    }

    /** spells1.cpp: uniformly pick one of eight original equipment slots;
     * launcher included; ammunition is not a disenchantment target. */
    public applyOriginalDisenchantment(random: () => number = Math.random): boolean {
        if (this.effectiveStatusDefenses.disenchantResistance) return false;
        const slot = 1 + Math.min(7, Math.floor(Math.max(0, random()) * 8));
        const item = slot === 1 ? this.equippedWeapon :
            slot === 2 ? this.equippedLauncher :
            slot === 3 ? this.equippedArmorSlots[EquipmentSlot.Chest] :
            slot === 4 ? this.equippedArmorSlots[EquipmentSlot.Cloak] :
            slot === 5 ? this.equippedArmorSlots[EquipmentSlot.OffHand] :
            slot === 6 ? this.equippedArmorSlots[EquipmentSlot.Head] :
            slot === 7 ? this.equippedArmorSlots[EquipmentSlot.Hands] :
            slot === 8 ? this.equippedArmorSlots[EquipmentSlot.Feet] : undefined;
        if (!item) return false;
        const changed = item.disenchantOriginalBonuses(random);
        if (changed) console.log(`[UTUMNO][BALANCE][PLAYER][DISENCHANT] ${item.name} | Slot ${slot}`);
        return changed;
    }

    /** Only food is edible: never confuse healing/portal consumables with TV_FOOD. */
    public eatOriginalFood(random: () => number = Math.random): boolean {
        // INVEN_PACK is 23 slots. Each source attempt may select an empty slot.
        for (let i = 0; i < 10; i++) {
            const item = this.inventory[Math.floor(random() * 23)];
            if (!item || item.type !== ItemType.Consumable || !/^(ration of food|food ration|piece of elvish waybread|slime mold|biscuit|jerky)$/i.test(item.name)) continue;
            this.removeItem(item);
            console.log(`[UTUMNO][BALANCE][PLAYER][THEFT] FOOD | ${item.name}`);
            return true;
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
        // The AngbandPlus world tick decrements blindness, confusion, fear
        // once per 10 game turns; fractional wall-clock time is retained.
        this.blindnessRemainingMs = Math.max(0, this.blindnessRemainingMs - dt);
        this.confusionRemainingMs = Math.max(0, this.confusionRemainingMs - dt);
        this.fearRemainingMs = Math.max(0, this.fearRemainingMs - dt);
        this.slowRemainingMs = Math.max(0, this.slowRemainingMs - dt);
        this.hasteRemainingMs = Math.max(0, this.hasteRemainingMs - dt);
        this.artifactRechargeElapsedMs += dt;
        const worldTurnMs=10*ORIGINAL_ENERGY_STEP_MS;
        const elapsedTurns=Math.floor(this.artifactRechargeElapsedMs/worldTurnMs);
        if(elapsedTurns){
            this.artifactRechargeElapsedMs-=elapsedTurns*worldTurnMs;
            // player.cpp Process: worn artifact activations and backpack rods.
            for(const item of this.wornEquipment())if(item.activationTimeout) item.activationTimeout=Math.max(0,item.activationTimeout-elapsedTurns);
            let ready=false;
            for(const item of this.inventory)if(item.type===ItemType.Device&&originalDeviceKind(item.originalKindId)?.category==="rod"&&item.devicePval){
                item.devicePval=Math.max(0,item.devicePval-elapsedTurns); if(!item.devicePval)ready=true;
            }
            if(ready)this.combineDeviceStacks();
        }
        this.acidOppositionRemainingMs = Math.max(0,this.acidOppositionRemainingMs-dt);
        this.elecOppositionRemainingMs = Math.max(0,this.elecOppositionRemainingMs-dt);
        this.poisonOppositionRemainingMs = Math.max(0,this.poisonOppositionRemainingMs-dt);
        this.fireOppositionRemainingMs = Math.max(0, this.fireOppositionRemainingMs - dt);
        this.coldOppositionRemainingMs = Math.max(0, this.coldOppositionRemainingMs - dt);
        const previousBuffHealth = this.temporaryMaxHealthBonus;
        this.heroismRemainingMs = Math.max(0, this.heroismRemainingMs - dt);
        this.berserkRemainingMs = Math.max(0, this.berserkRemainingMs - dt);
        this.blessingRemainingMs = Math.max(0, this.blessingRemainingMs - dt);
        this.syncBuffHealth(previousBuffHealth);
        if (this.cutSeverity > 0) {
            this.cutTickMs += dt;
            while (this.cutTickMs >= 10 * ORIGINAL_ENERGY_STEP_MS && this.cutSeverity > 0 && !this.isDead) {
                this.cutTickMs -= 10 * ORIGINAL_ENERGY_STEP_MS;
                const bleeding = this.cutSeverity > 200 ? 3 : this.cutSeverity > 100 ? 2 : 1;
                this.applyHealthDamage(bleeding, "bleeding");
                this.cutSeverity = Math.max(0, this.cutSeverity - 1);
                console.log(`[UTUMNO][BALANCE][PLAYER][STATUS][CUT] Damage ${bleeding} | HP ${this.health}/${this.maxHealth}`);
            }
        } else this.cutTickMs = 0;
        const wasParalyzed = this.paralysisRemainingMs > 0;
        if (this.poisonRemainingMs > 0) {
            const active = Math.min(dt, this.poisonRemainingMs);
            this.poisonRemainingMs = Math.max(0, this.poisonRemainingMs - dt);
            this.poisonTickMs += active;
            while (this.poisonTickMs >= 1000 && !this.isDead) {
                this.poisonTickMs -= 1000;
                this.applyHealthDamage(1, "poison");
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

    public combatObserver?: CombatObserver;
    /** Optional runtime protection, installed only on a test Arena character. */
    public damageProtection?: () => boolean;

    private applyHealthDamage(amount: number, source: "direct" | "bleeding" | "poison"): number {
        const healthBefore = this.health;
        // AngbandPlus AC affects the to-hit roll, not raw damage after a hit.
        const damage = Math.max(0, Math.floor(amount));
        const protectedDamage = damage > 0 && this.damageProtection?.() === true;
        if (!protectedDamage) this.health = Math.max(0, this.health - damage);
        const hpLost = healthBefore - this.health;
        this.combatObserver?.({kind:"player-damage", source, incoming:amount, calculatedDamage:damage,
            damagePrevented:protectedDamage ? damage : 0, hpLost, before:healthBefore, after:this.health});
        if (protectedDamage) console.log(`[UTUMNO][ARENA][GOD MODE] Prevented ${damage} damage (${source}) | HP ${healthBefore} -> ${this.health}/${this.maxHealth}`);
        return damage;
    }

    public takeDamage(amount: number): void {
        const healthBefore = this.health;
        const damage = this.applyHealthDamage(amount, "direct");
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

        {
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

    }

    /** All weights are integer tenths of a pound; worn gear is counted once. */
    public get encumbrance() {
        return originalEncumbrance(this.carriedWeight, this.strengthIndex, this.isHasted, this.isSlowed);
    }

    public get carriedWeight(): number {
        return [...this.inventory, ...this.wornEquipment()].reduce((sum,item)=>sum+item.totalWeight,0);
    }

    public canAddItem(item: Item): boolean { return canCarry(this.inventory,item); }

    /** Returns the actual backpack entry, or undefined without mutation. */
    public addItem(item: Item): Item | undefined {
        if (!this.canAddItem(item)) return undefined;
        const existing = packStackTarget(this.inventory,item);
        if (existing) {
            existing.quantity += item.quantity;
            if(existing.type===ItemType.Device&&item.equipmentKnown)existing.equipmentKnown=true;
            this.inventory.splice(this.inventory.indexOf(existing),1);
            this.inventory.unshift(existing);
            return existing;
        }
        this.inventory.unshift(item);
        return item;
    }

    /** Source combines compatible stacks when a rod finishes charging. */
    public combineDeviceStacks():void {
        for(let i=this.inventory.length-1;i>=0;i--){
            const item=this.inventory[i]; if(item.type!==ItemType.Device)continue;
            const target=this.inventory.slice(0,i).find(other=>other.quantity+item.quantity<=MAX_BACKPACK_STACK&&canStack(other,item));
            if(target){target.quantity+=item.quantity; target.equipmentKnown ||= item.equipmentKnown;this.inventory.splice(i,1);}
        }
    }
    public removeItem(item: Item, quantity = 1): boolean {
        const index = this.inventory.indexOf(item);
        if (index < 0 || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > item.quantity) return false;
        if (item.quantity > quantity) item.quantity -= quantity;
        else this.inventory.splice(index,1);
        return true;
    }

    public get equippedLauncher(): Item | undefined { return this.equippedArmorSlots[EquipmentSlot.Launcher]; }
    public get equippedAmmunition(): Item | undefined { return this.equippedArmorSlots[EquipmentSlot.Ammunition]; }
    /** One missile leaves the quiver even if the equipped stack is cursed. */
    public consumeEquippedAmmunition(): boolean {
        const ammo=this.equippedAmmunition;
        if(!ammo||ammo.quantity<1)return false;
        if(ammo.quantity>1)ammo.quantity--;
        else delete this.equippedArmorSlots[EquipmentSlot.Ammunition];
        return true;
    }
    public get generalEquipmentToHit(): number {
        const hold = ORIGINAL_LAUNCHER_HOLD[this.strengthIndex];
        const heavyPenalty = this.equippedLauncher ? 2 * Math.min(0, hold - Math.floor(this.equippedLauncher.weight / 10)) : 0;
        return heavyPenalty + Object.values(this.equippedArmorSlots).reduce((n, i) => n + (i?.type === ItemType.Launcher ? 0 : i?.toHit ?? 0), 0);
    }

    public equipItem(item: Item, onOverflow?: (item: Item) => void): boolean {
        const index = this.inventory.indexOf(item);
        if (index < 0 || item.type === ItemType.Consumable || item.type===ItemType.Device) return false;
        let armorSlot: ArmorSlot | undefined;
        if (item.type === ItemType.Armor || item.type === ItemType.Launcher || item.type === ItemType.Ammunition) {
            const slot=item.equipmentSlot;
            if (!slot || !EQUIPPABLE_ARMOR_SLOTS.includes(slot as ArmorSlot)) return false;
            armorSlot = isRingSlot(slot) ? (!this.equippedArmorSlots[EquipmentSlot.RingLeft] ? EquipmentSlot.RingLeft :
                !this.equippedArmorSlots[EquipmentSlot.RingRight] ? EquipmentSlot.RingRight : undefined) : slot as ArmorSlot;
            if (!armorSlot) return false;
        }
        const previous = armorSlot ? this.equippedArmorSlots[armorSlot] : this.equippedWeapon;
        if (previous?.cursed) return false;
        // Preflight the post-removal pack. Runtime callers can place displaced
        // equipment on the floor; callers without a floor sink remain atomic.
        const quantity = item.type === ItemType.Ammunition ? item.quantity : 1;
        const remaining=this.inventory.flatMap(i=>i!==item?[i]:i.quantity>quantity?[Object.assign(cloneStockItem(i),{quantity:i.quantity-quantity})]:[]);
        const overflow = previous && !canCarry(remaining,previous);
        if (overflow && !onOverflow) return false;
        const equipped=item.quantity>quantity?cloneStockItem(item):item;
        this.removeItem(item,quantity);
        if (previous && !overflow) this.addItem(previous);
        if (armorSlot) { equipped.equipmentSlot=armorSlot; this.equippedArmorSlots[armorSlot]=equipped; }
        else this.equippedWeapon=equipped;
        if (equipped.cursed) equipped.equipmentSensed=true;
        if (overflow && previous) onOverflow!(previous);
        return true;
    }

    public unequipItem(item: Item, onOverflow?: (item: Item) => void): boolean {
        if (item.cursed || !this.isEquipped(item)) return false;
        const overflow = !this.canAddItem(item);
        if (overflow && !onOverflow) return false;
        if (this.equippedWeapon===item) this.equippedWeapon=undefined;
        else {
            const slot=EQUIPPABLE_ARMOR_SLOTS.find(slot=>this.equippedArmorSlots[slot]===item);
            if (!slot) return false;
            delete this.equippedArmorSlots[slot];
        }
        if (overflow) onOverflow!(item);
        else this.addItem(item);
        return true;
    }

    public removeEquipmentCurses(): boolean {
        let changed = false;
        for (const item of [this.equippedWeapon, ...Object.values(this.equippedArmorSlots)]) {
            if (!item?.cursed) continue;
            // Source spells2.cpp remove_curse_aux(FALSE): neither heavy nor permanent curses.
            const flags=[...(ORIGINAL_ARTIFACT_BY_ID.get(item.originalArtifactId ?? -1)?.flags ?? []), ...(ORIGINAL_EGO_BY_ID.get(item.originalEgoId ?? -1)?.flags ?? [])];
            if(flags.includes("HEAVY_CURSE")||flags.includes("PERMA_CURSE"))continue;
            item.cursed = false; item.equipmentSensed = true; changed = true;
        }
        return changed;
    }

    private weaponEvaluationContext() {
        return {
            level: this.level,
            strengthIndex: this.strengthIndex,
            dexterityIndex: this.dexterityIndex,
            armorToHit: this.generalEquipmentToHit,
            temporaryToHit: this.temporaryToHitBonus,
            monsterAC: 10
        };
    }

    public equipIfBetter(item: Item): void {
        if (item.type === ItemType.Weapon) {
            if (!this.equippedWeapon || weaponScore(item, this.weaponEvaluationContext()) > weaponScore(this.equippedWeapon, this.weaponEvaluationContext())) this.equipItem(item);
        } else if (item.type === ItemType.Armor) {
            const slot = item.equipmentSlot;
            if (!slot || !EQUIPPABLE_ARMOR_SLOTS.includes(slot as ArmorSlot)) return;
            if (isRingSlot(slot)) { this.equipItem(item); return; }
            const current = this.equippedArmorSlots[slot as ArmorSlot];
            if (!current || armorScore(item) > armorScore(current)) this.equipItem(item);
        }
    }

    /** Original mode returns the character's Strength to-damage modifier.
     * Weapon dice and the weapon's to-damage bonus are added separately.
     * Non-weapon equipment damage bonuses are added here, after weapon multipliers.
     */
    public get attackPower(): number {
        return warriorStrengthDamageBonus(this.strengthIndex) + Object.values(this.equippedArmorSlots).reduce((n,i)=>n+(i?.type===ItemType.Launcher?0:i?.type===ItemType.Ammunition?(i.damage?.bonus??0):(i?.additionalDamage??0)),0);
    }

    public get defensePower(): number {
        const equipmentAC = EQUIPPABLE_ARMOR_SLOTS.reduce((total, slot) => total + (this.equippedArmorSlots[slot]?.defense ?? 0), 0);
        // Original source xtra1.cpp adds DEX to_a to all equipped armour AC.
        return equipmentAC + (this.equippedWeapon?.originalArtifactId!==undefined?this.equippedWeapon.defense:0) + warriorDexterityArmorBonus(this.dexterityIndex) + this.temporaryArmorBonus;
    }

    /** Pre-rolled Human Warrior maximum HP at a given level. */
    public maxHealthAtLevel(level: number): number {
        if (!Number.isSafeInteger(level) || level < 1 || level > this.hitPointProgression.length) throw new RangeError("Unsupported Warrior level");
        return this.hitPointProgression[level - 1];
    }

    private levelUp(): void {
        this.level++;
        this.maxHealth = this.hitPointProgression[Math.min(this.level, this.hitPointProgression.length) - 1] + this.temporaryMaxHealthBonus;

        console.log(
            `[UTUMNO][BALANCE][PLAYER][LEVEL] Level ${this.level} | Max HP ${this.maxHealth} | XP to next ${this.experienceToNextLevel}`
        );
    }

    /** Development-only level calibration. Called exclusively by src/debug. */
    public debugRestoreHitPointProgression(values: readonly number[]): void {
        this.hitPointProgression = [...values];
    }

    public debugSetLevel(target: number): void {
        if (!Number.isSafeInteger(target) || target < 1 || target > this.hitPointProgression.length) {
            throw new RangeError("Unsupported Warrior level");
        }
        this.level = target;
        this.experience = this.experienceAtCurrentLevel;
        this.experienceFraction = 0;
        this.maxHealth = this.maxHealthAtLevel(target) + this.temporaryMaxHealthBonus;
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