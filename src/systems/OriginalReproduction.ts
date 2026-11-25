import { ORIGINAL_MONSTER_BY_ID } from '../data/OriginalMonsterCatalog';
import { MONSTER_DEFINITIONS } from '../data/MonsterConfig';
import { DungeonLevel } from '../dungeon/DungeonLevel';
import { TileType } from '../dungeon/Tile';
import { Monster } from '../entities/Monster';
import { Player } from '../entities/Player';
import { canWalkAt } from './StairCollision';

export const ORIGINAL_MAX_REPRO = 100;
export const ORIGINAL_MULT_ADJ = 8;
const multiplying = (m: Monster): boolean => !m.isDead && !!(MONSTER_DEFINITIONS[m.type].originalFlags ?? ORIGINAL_MONSTER_BY_ID.get(MONSTER_DEFINITIONS[m.type].originalId ?? -1)?.flags)?.includes('MULTIPLY');

/** melee2.cpp process_monster + monster.cpp multiply_monster. The crowd
 * count includes the parent. The 18 scatter attempts include its own cell.
 * Stair footprints and in-flight actors remain blocked in the realtime adapter. */
export function tryOriginalReproduction(parent: Monster, player: Player, level: DungeonLevel,
    monsters: readonly Monster[], random = Math.random,
    blocked: (x: number, y: number) => boolean = () => false): Monster | null {
    if (!multiplying(parent) || parent.originalSleep > 0) return null;
    if (monsters.filter(multiplying).length >= ORIGINAL_MAX_REPRO) return null;
    const near = monsters.filter(m => !m.isDead && Math.max(Math.abs(m.x-parent.x), Math.abs(m.y-parent.y)) <= 1).length;
    if (near >= 4 || (near > 0 && Math.floor(random()*near*ORIGINAL_MULT_ADJ) !== 0)) return null;
    for (let attempt = 0; attempt < 18; attempt++) {
        const x = parent.x + Math.floor(random()*3)-1;
        const y = parent.y + Math.floor(random()*3)-1;
        if (level.getTile(x,y)?.type !== TileType.Floor || !canWalkAt(level,x,y) || blocked(x,y)) continue;
        if ((x === player.x && y === player.y) || monsters.some(m => !m.isDead && m.x === x && m.y === y)) continue;
        const child = new Monster(x,y,parent.type,level.depth);
        child.originalReproduced = true;
        return child;
    }
    return null;
}
