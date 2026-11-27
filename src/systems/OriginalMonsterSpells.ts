import type { CombatObserver } from "./CombatTelemetry";
import { MONSTER_DEFINITIONS, MonsterType } from "../data/MonsterConfig";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Monster } from "../entities/Monster";
import { Player } from "../entities/Player";
import { VisibilitySystem } from "./VisibilitySystem";
import { originalMonsterDistance } from "./OriginalMonsterAwareness";
import { NEW_UTILITY_SPELLS, UtilitySpell, UtilitySpellWorld, castOriginalUtilitySpell } from "./OriginalUtilitySpells";
import { NEW_PROJECTION_SPELLS, ProjectionSpell, originalProjectionSpell, resolveOriginalMonsterProjection } from "./OriginalProjection";

/** Supported early AngbandPlus RF4/RF5/RF6 spells from melee2.cpp.
 * Definitions stay inactive until every one of their source spells is supported.
 * Casting consumes the current monster action, before movement or melee.
 */
export const SUPPORTED_EARLY_SPELLS = [
    "ARROW_2", "MISSILE", "CAUSE_1", "SCARE", "BLIND", "CONF", "HEAL", "BLINK", "SHRIEK", "DRAIN_MANA"
] as const;
type EarlySpell = typeof SUPPORTED_EARLY_SPELLS[number];
const UTILITY_SET: ReadonlySet<string> = new Set(NEW_UTILITY_SPELLS);
const PROJECTION_SET: ReadonlySet<string> = new Set(NEW_PROJECTION_SPELLS);
const SPELL_SET: ReadonlySet<string> = new Set([...SUPPORTED_EARLY_SPELLS, ...NEW_PROJECTION_SPELLS, ...NEW_UTILITY_SPELLS]);
/** Source consts.h: MAX_RANGE = 9. */
export const ORIGINAL_SPELL_RANGE = 9;

type Random = () => number;
const randint0 = (n: number, random: Random): number => Math.min(n - 1, Math.floor(Math.max(0, random()) * n));
const damroll = (count: number, sides: number, random: Random): number => {
    let total = 0;
    for (let i = 0; i < count; i++) total += 1 + randint0(sides, random);
    return total;
};

/** Original RF6_BLINK uses teleport_away(monster, 10); this is a bounded
 * walkable-grid adapter (prefers 5–10 tile distances, falls back to 1–10).
 * No collision with the player, walls, or another living monster. */
export function blinkOriginalMonster(monster: Monster, player: Player, others: readonly Monster[], level: DungeonLevel, random: Random = Math.random, radius = 10): boolean {
    const choices: { x: number; y: number; distance: number }[] = [];
    for (let y = Math.max(0, monster.y - radius); y <= Math.min(level.height - 1, monster.y + radius); y++) {
        for (let x = Math.max(0, monster.x - radius); x <= Math.min(level.width - 1, monster.x + radius); x++) {
            const distance = Math.max(Math.abs(x - monster.x), Math.abs(y - monster.y));
            if (distance < 1 || distance > radius || !level.getTile(x, y)?.isWalkable) continue;
            if (x === player.x && y === player.y) continue;
            if (others.some(other => other !== monster && !other.isDead && other.x === x && other.y === y)) continue;
            choices.push({ x, y, distance });
        }
    }
    const preferred = choices.filter(choice => choice.distance >= Math.ceil(radius / 2));
    const pool = preferred.length ? preferred : choices;
    if (!pool.length) return false;
    const target = pool[randint0(pool.length, random)];
    monster.x = target.x;
    monster.y = target.y;
    return true;
}

/** True only when the monster actually spends its action casting.
 * Frequency is source integer 100/N percent, not probability 1/N rounded.
 * Make no RNG draws for monsters without spells or beyond sight/range.
 */
export function tryOriginalMonsterSpell(
    monster: Monster, player: Player, level: DungeonLevel, monsters: readonly Monster[],
    random: Random = Math.random, world?: UtilitySpellWorld, observer?: CombatObserver,
    onFeedback?: (spell:string,damage:number,fearApplied:boolean)=>void
): boolean {
    if (monster.isDead || player.isDead || monster.originalConfusion>0) return false;
    const race = MONSTER_DEFINITIONS[monster.type];
    const frequency = race.originalSpellFrequency ?? 0;
    const spells = race.originalSpells ?? [];
    if (!frequency || !spells.length) return false;
    const distance = Math.max(Math.abs(monster.x - player.x), Math.abs(monster.y - player.y));
    if (distance > ORIGINAL_SPELL_RANGE || !new VisibilitySystem(level).hasLineOfSight(monster.x, monster.y, player.x, player.y)) return false;
    if (random() * 100 >= Math.floor(100 / frequency)) return false;
    const spell = spells[randint0(spells.length, random)];
    if (!SPELL_SET.has(spell)) {
        // Never silently turn an unknown spell into a wasted or harmless turn.
        throw new Error(`Unsupported source monster spell ${spell} for ${race.name ?? MonsterType[monster.type]}`);
    }
    const levelNumber = Math.max(1, race.originalDepth ?? 1);
    const before = player.health, fearBefore=player.fearRemainingMs;
    const report = (details: Record<string, unknown> = {}) => {
        observer?.({kind:"spell", monster:monster.type, spell, casterHP:monster.health, hpLost:before-player.health, before, after:player.health, ...details});
        onFeedback?.(spell,Math.max(0,before-player.health),player.fearRemainingMs>fearBefore);
    };
    if (PROJECTION_SET.has(spell)) {
        const spec = originalProjectionSpell(spell as ProjectionSpell, monster.health, levelNumber,
            race.originalFlags?.includes("POWERFUL") ?? false, random);
        const geometry = resolveOriginalMonsterProjection(level, monster, player, monsters, spec, random);
        report({raw:spec.damage, element:spec.element, shape:spec.shape, impact:geometry.impact, playerHit:geometry.cells.some(c=>c.x===player.x&&c.y===player.y), distance:geometry.cells.find(c=>c.x===player.x&&c.y===player.y)?.distance??null, defenses:{...player.effectiveStatusDefenses}, fireOppositionMs:player.fireOppositionRemainingMs, coldOppositionMs:player.coldOppositionRemainingMs});
        console.log(`[UTUMNO][BALANCE][MONSTER][SPELL] ${race.name ?? MonsterType[monster.type]} | ${spell} | Depth ${levelNumber} | Player ${player.health}/${player.maxHealth}`);
        return true;
    }
    if (UTILITY_SET.has(spell)) {
        castOriginalUtilitySpell(spell as UtilitySpell, monster, player, level, monsters, random, world);
        report();
        console.log(`[UTUMNO][BALANCE][MONSTER][SPELL] ${race.name} | ${spell} | Depth ${levelNumber} | Player ${player.health}/${player.maxHealth}`);
        return true;
    }
    switch (spell as EarlySpell) {
        case "ARROW_2": player.takeDamage(damroll(3, 6, random)); break;
        case "MISSILE": player.takeDamage(damroll(2, 6, random) + Math.floor(levelNumber / 3)); break;
        case "CAUSE_1":
            if (!player.resistOriginalSpell("CAUSE_1")) player.takeDamage(damroll(3, 8, random));
            break;
        case "SCARE":
            if (!player.resistOriginalSpell("SCARE")) player.applyOriginalSpellStatus("SCARE", 4 + randint0(4, random));
            break;
        case "BLIND":
            if (!player.resistOriginalSpell("BLIND")) player.applyOriginalSpellStatus("BLIND", 12 + randint0(4, random));
            break;
        case "CONF":
            if (!player.resistOriginalSpell("CONF")) player.applyOriginalSpellStatus("CONF", 4 + randint0(4, random));
            break;
        case "HEAL": monster.health = Math.min(monster.maxHealth, monster.health + levelNumber * 6); break;
        case "BLINK": blinkOriginalMonster(monster, player, monsters, level, random); break;
        case "SHRIEK": {
            // Source spells2.cpp aggravate_monsters(): wake sleepers within
            // twice MAX_SIGHT (10), haste other monsters visible to player.
            const sight = new VisibilitySystem(level);
            for (const other of monsters) {
                if (other === monster || other.isDead) continue;
                if (originalMonsterDistance(other.x, other.y, player.x, player.y) < 20) other.originalSleep = 0;
                if (sight.hasLineOfSight(player.x, player.y, other.x, other.y)) {
                    other.applyOriginalHaste(10);
                }
            }
            break;
        }
        case "DRAIN_MANA": {
            const drained = player.drainOriginalMana(levelNumber, random);
            if (drained > 0) monster.health = Math.min(monster.maxHealth, monster.health + 6 * drained);
            break;
        }
    }
    report();
    console.log(`[UTUMNO][BALANCE][MONSTER][SPELL] ${race.name ?? MonsterType[monster.type]} | ${spell} | Depth ${levelNumber} | Player ${player.health}/${player.maxHealth}`);
    return true;
}
