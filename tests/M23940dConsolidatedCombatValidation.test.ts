import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";
import { ORIGINAL_WEAPON_KINDS } from "../src/data/OriginalEquipment";
import { Monster, MonsterType } from "../src/entities/Monster";
import { Player } from "../src/entities/Player";
import { Item, ItemType } from "../src/items/Item";
import { EquipmentSlot } from "../src/items/EquipmentSlot";
import { CombatSystem } from "../src/systems/CombatSystem";
import { originalHurtDamage, playerHitChance, rollPlayerHit } from "../src/systems/OriginalCombatRules";
import { originalMeleeCritical } from "../src/systems/OriginalMeleeCritical";
import { warriorAttackIntervalMs, warriorBlowsPerRound } from "../src/systems/OriginalWarriorMelee";

// This is a *measurement harness*, not a replacement combat model. All attacks
// go through CombatSystem.attack, with a reproducible random sequence. We do not
// change monster HP, game timing or any runtime combat rules.
function seededRandom(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
        state = (Math.imul(1664525, state) + 1013904223) >>> 0;
        return state / 0x100000000;
    };
}

type Audit = { weapon: string; intervalMs: number; blows: number; attacks: number; hits: number; hitRate: number; averageHit: number; damagePerSecond: number; totalDamage: number };
function weaponItem(sourceId: number): Item {
    const kind = ORIGINAL_WEAPON_KINDS.find(candidate => candidate.sourceId === sourceId);
    if (!kind) throw new Error(`Missing original weapon ${sourceId}`);
    return new Item(kind.name, ItemType.Weapon, {
        originalKindId: kind.sourceId,
        damage: { count: kind.dice[0], sides: kind.dice[1], bonus: kind.toDamage },
        toHit: kind.toHit
    });
}

function auditWeapon(sourceId: number, seed: number, attacks = 4000): Audit {
    const player = new Player(0, 0);
    const weapon = weaponItem(sourceId);
    player.equippedWeapon = weapon;
    const monster = new Monster(1, 0, MonsterType.Kobold, 1);
    const previousRandom = Math.random;
    Math.random = seededRandom(seed);
    let hits = 0;
    let damage = 0;
    // Avoid killing the target while retaining the real attack/damage computation.
    const originalTakeDamage = monster.takeDamage;
    monster.takeDamage = (amount: number) => { hits++; damage += amount; };
    try {
        const combat = new CombatSystem();
        for (let i = 0; i < attacks; i++) {
            combat.attack(player, monster);
        }
    } finally {
        Math.random = previousRandom;
        monster.takeDamage = originalTakeDamage;
    }
    const intervalMs = warriorAttackIntervalMs(weapon, undefined, player.strengthIndex, player.dexterityIndex);
    return {
        weapon: weapon.name, intervalMs, blows: warriorBlowsPerRound(weapon, player.strengthIndex, player.dexterityIndex),
        attacks, hits, hitRate: hits / attacks, averageHit: hits ? damage / hits : 0,
        damagePerSecond: damage / (attacks * intervalMs / 1000), totalDamage: damage
    };
}

describe("M2.39.40d consolidated original combat validation", () => {
    beforeEach(() => setOriginalMonsterMode(true));
    afterEach(() => { setOriginalMonsterMode(false); jest.restoreAllMocks(); });

    test("Dagger, Smallsword and Broadsword use the live combat path, with reproducible measurements", () => {
        const ids = [43, 46, 34];
        const results = ids.map(id => auditWeapon(id, 0x3940d));
        const repeated = ids.map(id => auditWeapon(id, 0x3940d));
        expect(results).toEqual(repeated);
        expect(results.map(result => result.blows)).toEqual([3, 2, 1]);
        expect(results.map(result => result.intervalMs)).toEqual([99, 150, 300]);
        for (const result of results) {
            expect(result.hits).toBeGreaterThan(0);
            expect(result.hitRate).toBeGreaterThan(0.3);
            expect(result.hitRate).toBeLessThan(0.95);
            expect(result.averageHit).toBeGreaterThan(3); // STR bonus + original weapon dice
            expect(result.damagePerSecond).toBeGreaterThan(0);
        }
        // Guard against accidentally making the DPS comparison equal to damage per hit.
        expect(results[0].intervalMs).toBeLessThan(results[2].intervalMs);
        expect(results[0].averageHit).toBeLessThan(results[2].averageHit);
        // Opt in to printable measurements: npx jest --runInBand --silent=false M23940d
        console.log("[M2.39.40d][WEAPONS] " + JSON.stringify(results));
    });

    test("sampled hit rate agrees with the source-derived player hit probability", () => {
        const player = new Player(0, 0);
        const monster = new Monster(1, 0, MonsterType.Kobold, 1);
        const weapon = weaponItem(34);
        player.equippedWeapon = weapon;
        const armorHit = Object.values(player.equippedArmorSlots).reduce((sum, item) => sum + (item?.toHit ?? 0), 0);
        const statHit = 4; // current starting Warrior's STR/DEX combined modifier
        const predicted = playerHitChance(player.level, weapon.toHit, armorHit, monster.originalArmorClass ?? 0, true, statHit);
        const random = seededRandom(0xabbad00d);
        const attempts = 20000;
        let successful = 0;
        for (let i = 0; i < attempts; i++) {
            if (rollPlayerHit(player.level, weapon.toHit, armorHit, monster.originalArmorClass ?? 0, true, random, statHit)) successful++;
        }
        expect(Math.abs(successful / attempts - predicted)).toBeLessThan(0.02);
        console.log(`[M2.39.40d][HIT] AC=${monster.originalArmorClass} expected=${predicted.toFixed(4)} sampled=${(successful / attempts).toFixed(4)}`);
    });

    test("critical-hit RNG is reproducible and heavier weapons have higher per-hit crit chance", () => {
        const sample = (sourceId: number) => {
            const weight = ORIGINAL_WEAPON_KINDS.find(kind => kind.sourceId === sourceId)!.weight;
            const random = seededRandom(0xbada55);
            let crits = 0;
            for (let i = 0; i < 25000; i++) {
                if (originalMeleeCritical(5, weight, 4, 1, random).tier !== "none") crits++;
            }
            return crits;
        };
        const dagger = sample(43);
        const broad = sample(34);
        expect(dagger).toBe(sample(43));
        expect(broad).toBeGreaterThan(dagger);
        console.log(`[M2.39.40d][CRITS] per 25000 attacks dagger=${dagger} broadsword=${broad}`);
    });

    test("equipped armour AC combines with DEX; physical HURT damage is reduced only once", () => {
        const player = new Player(0, 0);
        player.equippedArmorSlots[EquipmentSlot.Chest] = new Item("Chain Mail", ItemType.Armor, { defense: 14 });
        player.equippedArmorSlots[EquipmentSlot.OffHand] = new Item("Small Metal Shield", ItemType.Armor, { defense: 3 });
        expect(player.defensePower).toBe(20);
        const mitigated = originalHurtDamage(25, player.defensePower);
        expect(mitigated).toBe(23);
        const before = player.health;
        player.takeDamage(mitigated, true); // already reduced by original HURT combat
        expect(before - player.health).toBe(Math.min(before, mitigated));
        console.log(`[M2.39.40d][ARMOUR] AC=${player.defensePower} rawHURT=25 reducedHURT=${mitigated}`);
    });
});
