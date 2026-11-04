from pathlib import Path
root=Path('/mnt/data/m23916')
p=root/'src/systems/OriginalCombatRules.ts'
s=p.read_text(); anchor='export function monsterHitChance(depth: number, playerDefense: number): number {'
insert='''/** AngbandPlus melee1.cpp monster blow power table (effect, not method). */
export const ORIGINAL_BLOW_POWER: Readonly<Record<string, number>> = {
    HURT: 60, POISON: 5, UN_BONUS: 20, UN_POWER: 15,
    EAT_GOLD: 5, EAT_ITEM: 5, EAT_FOOD: 5, EAT_LITE: 5,
    ACID: 0, ELEC: 10, FIRE: 10, COLD: 10,
    BLIND: 2, CONFUSE: 10, TERRIFY: 10, PARALYZE: 2,
    LOSE_STR: 0, LOSE_DEX: 0, LOSE_CON: 0, LOSE_INT: 0,
    LOSE_WIS: 0, LOSE_CHR: 0, LOSE_ALL: 2,
    SHATTER: 60, EXP_10: 5, EXP_20: 5, EXP_40: 5, EXP_80: 5
};

/** Reference cmd1.cpp:test_hit, shared with player attacks. */
export function rollOriginalHit(quality: number, armorClass: number, random: () => number = Math.random): boolean {
    const percentile = Math.floor(random() * 100);
    if (percentile < 10) return percentile < 5;
    if (quality <= 0) return false;
    return Math.floor(random() * quality) >= Math.floor(armorClass * 3 / 4);
}

export function originalMonsterAttackQuality(effect: string, monsterLevel: number, stunned = false): number {
    const power = ORIGINAL_BLOW_POWER[effect];
    if (power === undefined) throw new Error(`Unsupported original monster blow effect: ${effect}`);
    return power + Math.max(1, Math.floor(monsterLevel)) * 3 - (stunned ? 50 : 0);
}

/** Reference melee1.cpp:RBE_HURT only. Other blow effects do not receive this reduction. */
export function originalHurtDamage(raw: number, armorClass: number): number {
    const damage = Math.max(0, Math.floor(raw));
    const ac = Math.max(0, Math.min(150, Math.floor(armorClass)));
    return damage - Math.floor(damage * ac / 250);
}

'''
s=s.replace(anchor,insert+anchor); p.write_text(s)
p=root/'src/entities/Player.ts';s=p.read_text();s=s.replace('public takeDamage(amount: number): void {','public takeDamage(amount: number, alreadyReduced = false): void {').replace('const damage = Math.max(1, Math.round(amount * damageReduction));','const damage = alreadyReduced ? Math.max(0, Math.floor(amount)) : Math.max(1, Math.round(amount * damageReduction));');p.write_text(s)
p=root/'src/systems/OriginalMonsterCombat.ts';p.write_text('''import { Monster, rollDice } from "../entities/Monster";
import { Player } from "../entities/Player";
import { MONSTER_DEFINITIONS } from "../data/MonsterConfig";
import { originalHurtDamage, originalMonsterAttackQuality, rollOriginalHit } from "./OriginalCombatRules";

/** AngbandPlus melee1.cpp hit checks and HURT armour mitigation.
 * Status durations and secondary effects remain adaptations.
 */
export function applyOriginalMonsterBlows(monster: Monster, player: Player): void {
    const definition = MONSTER_DEFINITIONS[monster.type];
    const level = definition.originalDepth ?? 1;
    for (const blow of monster.originalBlows ?? []) {
        if (player.isDead) break;
        const quality = originalMonsterAttackQuality(blow.effect, level);
        const ac = player.defensePower;
        // The reference bypasses test_hit for effect=0; this roster uses named effects.
        const hit = rollOriginalHit(quality, ac);
        if (!hit) {
            console.log(`[BALANCE][PLAYER][MISS] ${monster.type} | ${blow.method}/${blow.effect} | Quality ${quality} | AC ${ac}`);
            continue;
        }
        const raw = rollDice(blow.dice);
        const damage = blow.effect === "HURT" ? originalHurtDamage(raw, ac) : raw;
        console.log(`[BALANCE][PLAYER][HIT] ${monster.type} | ${blow.method}/${blow.effect} | Quality ${quality} | AC ${ac} | Raw ${raw} | Damage ${damage}`);
        if (damage > 0) player.takeDamage(damage, true);
        if (blow.effect === "POISON" || blow.effect === "PARALYZE") {
            player.applyMonsterStatus(blow.effect);
        }
    }
}
''')
p=root/'tests/OriginalMonsterAccuracyM23916.test.ts';p.write_text('''import { originalHurtDamage, originalMonsterAttackQuality, rollOriginalHit } from "../src/systems/OriginalCombatRules";
import { Player } from "../src/entities/Player";
import { Monster, MonsterType } from "../src/entities/Monster";
import { applyOriginalMonsterBlows } from "../src/systems/OriginalMonsterCombat";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";

describe("M2.39.16 reference monster melee", () => {
    afterEach(() => { setOriginalMonsterMode(false); jest.restoreAllMocks(); });
    test("blow effect determines accuracy quality", () => {
        expect(originalMonsterAttackQuality("HURT", 1)).toBe(63);
        expect(originalMonsterAttackQuality("PARALYZE", 1)).toBe(5);
        expect(originalMonsterAttackQuality("HURT", 1, true)).toBe(13);
    });
    test("automatic hit and miss precede armour checks", () => {
        expect(rollOriginalHit(1, 100, () => 0)).toBe(true);
        expect(rollOriginalHit(100, 0, () => 0.07)).toBe(false);
        expect(rollOriginalHit(0, 0, () => 0.5)).toBe(false);
        expect(rollOriginalHit(100, 20, () => 0.5)).toBe(true);
        expect(rollOriginalHit(100, 20, () => 0.1)).toBe(false);
    });
    test("HURT mitigation uses reference integer arithmetic and AC cap", () => {
        expect(originalHurtDamage(4, 2)).toBe(4);
        expect(originalHurtDamage(10, 25)).toBe(9);
        expect(originalHurtDamage(10, 150)).toBe(4);
        expect(originalHurtDamage(10, 200)).toBe(4);
    });
    test("original HURT blow avoids legacy armour reduction", () => {
        setOriginalMonsterMode(true);
        const player = new Player(0, 0);
        const monster = new Monster(1, 0, MonsterType.GiantYellowCentipede, 1);
        jest.spyOn(Math, "random").mockReturnValue(0);
        const hp = player.health;
        applyOriginalMonsterBlows(monster, player);
        expect(player.health).toBe(hp - 2); // two 1d3 HURT blows, minimum 1 each
    });
});
''')
p=root/'docs/milestones/M2.39.16-README.md';p.parent.mkdir(parents=True,exist_ok=True);p.write_text('''# M2.39.16 — Monster accuracy and HURT armour

Reference: NickMcConnell-AngbandPlus commit 6f7afcf, `src/melee1.cpp` and `src/cmd1.cpp`.

- Monster blow quality uses effect power + 3 × original monster level.
- Uses the reference two-roll `test_hit` logic, including 5% auto hit and 5% auto miss.
- `HURT` damage uses integer `damage -= damage * min(AC, 150) / 250`.
- Non-HURT blow damage bypasses legacy generic armour reduction; poison/paralysis durations remain adaptations.
- Logs incoming monster misses and hits with quality, AC and damage.
- Non-original monster attacks and direct `Player.takeDamage` retain legacy behavior.

**Remaining fidelity work:** player total AC modifiers, stun on monsters, secondary blow effects and critical cuts/stuns. Browser and headless simulator share `OriginalMonsterCombat`.
''')
