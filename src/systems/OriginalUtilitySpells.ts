import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType } from "../dungeon/Tile";
import { Monster } from "../entities/Monster";
import { Player } from "../entities/Player";
import { originalMonsterDistance } from "./OriginalMonsterAwareness";
import { canWalkAt } from "./StairCollision";
import { VisibilitySystem } from "./VisibilitySystem";

export const NEW_UTILITY_SPELLS = ["TPORT", "TELE_TO", "SLOW", "TRAPS", "DARKNESS"] as const;
export type UtilitySpell = typeof NEW_UTILITY_SPELLS[number];
type Point = { x: number; y: number };
export interface UtilitySpellWorld {
    /** Ground objects, chests and existing traps, including hidden traps. */
    occupiedFloor: () => readonly Point[];
    createTraps: () => number;
    playerTeleported: () => void;
    terrainDarkened: () => void;
    playerTransitOrigin?: Point;
}
const choose = <T>(pool: readonly T[], random: () => number): T | undefined =>
    pool[Math.min(pool.length - 1, Math.max(0, Math.floor(random() * pool.length)))];

/** Source teleport_away(MAX_SIGHT*2+5): prefer distance 12–25,
 * then relax the bounds. Enumerate finite candidates rather than retry forever. */
export function teleportOriginalMonster(monster: Monster, player: Player, monsters: readonly Monster[], level: DungeonLevel,
    random: () => number, reserved?: Point): boolean {
    const occupied = new Set([player, ...monsters.filter(m => !m.isDead), ...(reserved ? [reserved] : [])].map(p => `${p.x},${p.y}`));
    const choices: (Point & { d: number })[] = [];
    for (let y = 1; y < level.height - 1; y++) for (let x = 1; x < level.width - 1; x++) {
        if (!canWalkAt(level, x, y) || occupied.has(`${x},${y}`)) continue;
        choices.push({ x, y, d: originalMonsterDistance(monster.x, monster.y, x, y) });
    }
    for (const [min, max] of [[12,25], [6,50], [3,100], [1,200], [1,Infinity]]) {
        const pool = choices.filter(p => p.d >= min && p.d <= max);
        if (!pool.length) continue;
        const target = choose(pool, random)!;
        monster.x = target.x; monster.y = target.y;
        return true;
    }
    return false;
}

/** Source teleport_player_to: find naked floor close to the caster,
 * expanding the search if the surrounding squares are occupied. */
export function teleportPlayerToMonster(monster: Monster, player: Player, monsters: readonly Monster[], level: DungeonLevel,
    occupiedFloor: readonly Point[], random: () => number): boolean {
    const occupied = new Set([player, monster, ...monsters.filter(m => !m.isDead), ...occupiedFloor].map(p => `${p.x},${p.y}`));
    let nearest = Infinity;
    let pool: Point[] = [];
    for (let y = 1; y < level.height - 1; y++) for (let x = 1; x < level.width - 1; x++) {
        if (level.getTile(x,y)?.type !== TileType.Floor || !canWalkAt(level,x,y) || occupied.has(`${x},${y}`)) continue;
        const d = Math.max(Math.abs(x-monster.x), Math.abs(y-monster.y));
        if (d > nearest) continue;
        if (d < nearest) { nearest = d; pool = []; }
        pool.push({x,y});
    }
    if (!pool.length) return false;
    const target = choose(pool,random)!;
    player.x = target.x; player.y = target.y;
    return true;
}

/** Source unlite_area(0,3) + unlite_room. Mark the blast and containing
 * room (including enclosing walls) dark, clearing permanent and natural
 * light while retaining explored memory. */
export function darkenOriginalTerrain(level: DungeonLevel, player: Player): void {
    const sight = new VisibilitySystem(level);
    for (let y=player.y-3;y<=player.y+3;y++) for(let x=player.x-3;x<=player.x+3;x++) {
        const tile=level.getTile(x,y);
        if (tile && originalMonsterDistance(x,y,player.x,player.y)<=3 && sight.hasLineOfSight(player.x,player.y,x,y)) { tile.magicallyDarkened=true; tile.permanentlyLit=false; tile.naturalRoomLight=false; }
    }
    for (const room of level.rooms) {
        if (player.x<room.x || player.x>=room.x+room.width || player.y<room.y || player.y>=room.y+room.height) continue;
        for(let y=room.y-1;y<=room.y+room.height;y++) for(let x=room.x-1;x<=room.x+room.width;x++) {
            const tile=level.getTile(x,y);
            if(!tile) continue;
            const inside=x>=room.x&&x<room.x+room.width&&y>=room.y&&y<room.y+room.height;
            if(inside||!tile.isWalkable) { tile.magicallyDarkened=true; tile.permanentlyLit=false; tile.naturalRoomLight=false; }
        }
    }
    sight.update(player);
}

export function castOriginalUtilitySpell(spell: UtilitySpell, monster: Monster, player: Player, level: DungeonLevel,
    monsters: readonly Monster[], random: () => number, world?: UtilitySpellWorld): void {
    switch(spell) {
        case "TPORT": teleportOriginalMonster(monster,player,monsters,level,random,world?.playerTransitOrigin); break;
        case "SLOW":
            if (!player.resistOriginalSpell("SLOW")) player.applyOriginalSlowTurns(4 + Math.min(3,Math.max(0,Math.floor(random()*4))));
            break;
        case "TELE_TO":
            if (!world) throw new Error("TELE_TO requires dungeon world occupancy and relocation hooks");
            if (teleportPlayerToMonster(monster,player,monsters,level,world.occupiedFloor(),random)) world.playerTeleported();
            break;
        case "TRAPS":
            if (!world) throw new Error("TRAPS requires dungeon pressure");
            world.createTraps(); break;
        case "DARKNESS": darkenOriginalTerrain(level,player); world?.terrainDarkened(); break;
    }
}
