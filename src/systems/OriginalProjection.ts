import type { DungeonLevel } from '../dungeon/DungeonLevel';
import type { Monster } from '../entities/Monster';
import type { Player } from '../entities/Player';
import { MONSTER_DEFINITIONS } from '../data/MonsterConfig';
import { originalMonsterDistance } from './OriginalMonsterAwareness';
import { VisibilitySystem } from './VisibilitySystem';

export type ProjectionPoint = { readonly x: number; readonly y: number };
export type ProjectionElement = 'ARROW' | 'MISSILE' | 'ACID' | 'ELEC' | 'FIRE' | 'COLD' | 'POIS' | 'LITE' | 'DARK';
export type ProjectionShape = 'bolt' | 'ball' | 'breath';
export interface ProjectionSpec {
    readonly shape: ProjectionShape;
    readonly element: ProjectionElement;
    readonly damage: number;
    readonly range: number;
    readonly radius: number;
}
export interface ProjectionCell extends ProjectionPoint { readonly distance: number }
export interface ProjectionGeometry {
    readonly path: readonly ProjectionPoint[];
    readonly impact: ProjectionPoint | null;
    readonly cells: readonly ProjectionCell[];
}
const same = (a: ProjectionPoint, b: ProjectionPoint) => a.x === b.x && a.y === b.y;

/** melee2.cpp bolt/breath and spells1.cpp project(). Grid tracing uses the
 * same Bresenham convention as Utumno visibility, not the C++ mmove2 routine.
 * Breaths and balls share a circular blast; only bolts stop at creatures. */
export function traceOriginalProjection(level: DungeonLevel, origin: ProjectionPoint, target: ProjectionPoint,
    spec: ProjectionSpec, occupied: readonly ProjectionPoint[]): ProjectionGeometry {
    const path: ProjectionPoint[] = [];
    const area = spec.shape !== 'bolt';
    let x = origin.x, y = origin.y;
    let impact: ProjectionPoint | null = null;
    const dx = Math.abs(target.x - x), dy = Math.abs(target.y - y);
    const sx = x < target.x ? 1 : -1, sy = y < target.y ? 1 : -1;
    let error = dx - dy;
    for (let step = 0; step < spec.range && !same({x,y}, target); step++) {
        const twice = 2 * error;
        if (twice > -dy) { error -= dy; x += sx; }
        if (twice < dx) { error += dx; y += sy; }
        if (!level.getTile(x,y)?.isWalkable) break;
        impact = {x,y};
        path.push(impact);
        if (!area && occupied.some(p => same(p, impact!))) break;
    }
    if (!impact) return { path, impact, cells: [] };
    if (!area) return { path, impact, cells: [{ ...impact, distance: 0 }] };
    const cells: ProjectionCell[] = [];
    const sight = new VisibilitySystem(level);
    for (let d = 0; d <= spec.radius; d++) {
        for (let cy = impact.y - d; cy <= impact.y + d; cy++) {
            for (let cx = impact.x - d; cx <= impact.x + d; cx++) {
                if (!level.getTile(cx,cy)?.isWalkable || originalMonsterDistance(impact.x, impact.y, cx, cy) !== d) continue;
                if (sight.hasLineOfSight(impact.x, impact.y, cx, cy)) cells.push({ x: cx, y: cy, distance: d });
            }
        }
    }
    return { path, impact, cells };
}

const randInt = (n: number, random: () => number) => Math.min(n - 1, Math.floor(Math.max(0, random()) * n));
const dice = (count: number, sides: number, random: () => number) => {
    let result = 0;
    for (let i = 0; i < count; i++) result += 1 + randInt(sides, random);
    return result;
};
export const NEW_PROJECTION_SPELLS = ['ARROW_1','BO_COLD','BA_POIS','BR_ACID','BR_ELEC','BR_FIRE','BR_COLD','BR_POIS','BR_LITE','BR_DARK'] as const;
export type ProjectionSpell = typeof NEW_PROJECTION_SPELLS[number];

/** melee2.cpp source dice, integer divisions and caps. No RNG for breath damage. */
export function originalProjectionSpell(spell: ProjectionSpell, hp: number, depth: number,
    powerful: boolean, random: () => number = Math.random): ProjectionSpec {
    const radius = powerful ? 3 : 2;
    if (spell === 'ARROW_1') return { shape: 'bolt', element: 'ARROW', damage: dice(1,6,random), radius: 0, range: 9 };
    if (spell === 'BO_COLD') return { shape: 'bolt', element: 'COLD', damage: dice(6,8,random) + Math.floor(Math.max(1,depth)/3), radius: 0, range: 9 };
    if (spell === 'BA_POIS') return { shape: 'ball', element: 'POIS', damage: dice(12,2,random), radius, range: 9 };
    const element = spell.slice(3) as ProjectionElement;
    const lightDark = element === 'LITE' || element === 'DARK';
    const cap = lightDark ? 400 : element === 'POIS' ? 800 : 1600;
    return { shape: 'breath', element, damage: Math.min(cap, Math.floor(Math.max(0,hp)/(lightDark ? 6 : 3))), radius, range: 9 };
}

/** Source project_p: distance division precedes resistance; player minimum
 * of one and cap of 1600 apply before resistance. Item destruction deferred. */
export function applyOriginalProjectionToPlayer(player: Player, element: ProjectionElement, raw: number, distance: number,
    random: () => number = Math.random): number {
    let damage = Math.min(1600, Math.max(1, Math.floor(raw / (distance + 1))));
    if (player.isDead) return 0;
    switch (element) {
        case 'ACID': case 'ELEC': case 'FIRE': case 'COLD':
            return player.takeOriginalElementalDamage(element, damage);
        case 'POIS': {
            const d = player.effectiveStatusDefenses;
            if (d.poisonResistance) damage = Math.floor((damage+2)/3);
            if (d.poisonOpposition) damage = Math.floor((damage+2)/3);
            player.takeDamage(damage);
            if (!player.isDead && !d.poisonResistance && !d.poisonOpposition) player.applyOriginalPoisonTurns(10 + randInt(damage,random));
            return damage;
        }
        case 'LITE': case 'DARK': {
            const d = player.effectiveStatusDefenses;
            if (element === 'LITE' ? d.lightResistance : d.darkResistance) damage = Math.floor(damage*4/(7+randInt(6,random)));
            else if (!player.isBlind && !d.blindnessResistance) player.applyOriginalSpellStatus('BLIND', 3 + randInt(5,random));
            break;
        }
    }
    player.takeDamage(damage);
    return damage;
}

/** Source project_m: basic elemental immunity is 1/9 damage for monsters,
 * not player-style total immunity. Non-player damage cannot kill uniques. */
export function applyOriginalProjectionToMonster(monster: Monster, element: ProjectionElement, raw: number, distance: number,
    random: () => number = Math.random, playerOrigin = false): number {
    if (monster.isDead) return 0;
    let damage = Math.floor(raw/(distance+1));
    const race = MONSTER_DEFINITIONS[monster.type];
    const flags = race.originalFlags ?? [];
    if (element === 'MISSILE' && flags.includes('RES_MAGIC')) damage = 0;
    if ((element === 'FIRE' || element === 'COLD') && flags.includes(`HURT_${element}`)) damage *= 2;
    if (['ACID','ELEC','FIRE','COLD','POIS'].includes(element) && flags.includes(`IM_${element}`)) damage = Math.floor(damage/9);
    if (element === 'LITE' || element === 'DARK') {
        if (race.originalSpells?.includes(`BR_${element}`)) damage = Math.floor(damage*2/(7+randInt(6,random)));
        else if (element === 'LITE' && flags.includes('HURT_LITE')) damage *= 2;
    }
    if (!playerOrigin && flags.includes('UNIQUE')) damage = Math.min(damage, Math.max(0,monster.health-1));
    monster.originalSleep = 0;
    if (damage > 0) monster.takeDamage(damage);
    return damage;
}

/** Monster-origin projection only for now. Callers own death cleanup, loot,
 * presentation and future terrain/object effects. Monster hits precede player hits. */
export function resolveOriginalMonsterProjection(level: DungeonLevel, caster: Monster, player: Player,
    monsters: readonly Monster[], spec: ProjectionSpec, random: () => number = Math.random): ProjectionGeometry {
    const others = monsters.filter(m => m !== caster && !m.isDead);
    const geometry = traceOriginalProjection(level, caster, player, spec, [...others, player]);
    for (const cell of geometry.cells) {
        const victim = others.find(m => !m.isDead && same(m,cell));
        if (victim) applyOriginalProjectionToMonster(victim,spec.element,spec.damage,cell.distance,random);
    }
    const hit = geometry.cells.find(cell => same(player,cell));
    if (hit) applyOriginalProjectionToPlayer(player,spec.element,spec.damage,hit.distance,random);
    return geometry;
}
