import { DungeonLevel } from "../dungeon/DungeonLevel";
import { TileType, VisibilityState } from "../dungeon/Tile";
import type { GroundItem } from "../entities/GroundItem";
import type { TreasureChest } from "../entities/TreasureChest";
import type { OriginalDungeonPressure } from "./OriginalDungeonPressure";
import { originalMonsterDistance } from "./OriginalMonsterAwareness";

// AngbandPlus map.cpp map_area(), spells2.cpp detection functions, consts.h MAX_DETECT.
export const ORIGINAL_MAPPING_RADIUS = 20;
export const ORIGINAL_DETECTION_RADIUS = 15;
export type ExplorationScrollAction = "mapping" | "detectTreasure" | "detectObjects" | "detectTraps" | "locateStairs";

export function isExplorationScrollAction(action: string | undefined): action is ExplorationScrollAction {
    return action === "mapping" || action === "detectTreasure" || action === "detectObjects" ||
        action === "detectTraps" || action === "locateStairs";
}

interface Position { readonly x: number; readonly y: number; }
interface ExplorationResult { readonly observed: boolean; readonly message: string; }

/** Reveal memories, not live line of sight. Detection never moves the player,
 * identifies the contents of an item, collects loot, or reveals monsters. */
export function applyExplorationScroll(
    action: ExplorationScrollAction,
    level: DungeonLevel,
    player: Position,
    groundItems: readonly GroundItem[],
    chests: readonly TreasureChest[],
    pressure: Pick<OriginalDungeonPressure, "traps" | "revealTrap"> | null
): ExplorationResult {
    const within = (p: Position, radius = ORIGINAL_DETECTION_RADIUS): boolean =>
        originalMonsterDistance(p.x, p.y, player.x, player.y) <= radius;
    const unseen = (p: Position): boolean =>
        level.getTile(p.x, p.y)?.visibility !== VisibilityState.Visible;
    const result = (observed: boolean, message: string): ExplorationResult =>
        ({ observed, message: observed ? message : "You notice nothing new." });

    if (action === "mapping") {
        // Original mapping always identifies the scroll, even if already mapped.
        for (let y = Math.max(0, player.y - ORIGINAL_MAPPING_RADIUS); y <= Math.min(level.height - 1, player.y + ORIGINAL_MAPPING_RADIUS); y++) {
            for (let x = Math.max(0, player.x - ORIGINAL_MAPPING_RADIUS); x <= Math.min(level.width - 1, player.x + ORIGINAL_MAPPING_RADIUS); x++) {
                const tile = level.getTile(x, y)!;
                if (within(tile, ORIGINAL_MAPPING_RADIUS) && tile.visibility === VisibilityState.Unexplored) {
                    tile.visibility = VisibilityState.Explored;
                }
            }
        }
        return result(true, "A map forms in your mind.");
    }

    let changed = false;
    if (action === "detectTreasure" || action === "detectObjects") {
        for (const pile of groundItems) {
            if (!within(pile) || !unseen(pile)) continue;
            if (action === "detectTreasure" && pile.loot.gold > 0 && !pile.detectedGold) {
                pile.detectedGold = true;
                changed = true;
            }
            if (action === "detectObjects" && pile.loot.items.length > 0 && !pile.detectedObjects) {
                pile.detectedObjects = true;
                changed = true;
            }
        }
        if (action === "detectObjects") {
            for (const chest of chests) {
                if (within(chest) && unseen(chest) && !chest.detected) {
                    chest.detected = true;
                    changed = true;
                }
            }
        }
        return result(changed, action === "detectTreasure" ? "You sense nearby treasure." : "You sense nearby objects.");
    }

    if (action === "detectTraps") {
        if (pressure) for (const trap of pressure.traps.values()) {
            if (!within(trap) || !pressure.revealTrap(trap)) continue;
            const tile = level.getTile(trap.x, trap.y);
            if (tile?.visibility === VisibilityState.Unexplored) tile.visibility = VisibilityState.Explored;
            changed = true;
        }
        return result(changed, "You sense nearby traps.");
    }

    // Utumno currently has stair anchors but no secret-door terrain type.
    for (let y = Math.max(0, player.y - ORIGINAL_DETECTION_RADIUS); y <= Math.min(level.height - 1, player.y + ORIGINAL_DETECTION_RADIUS); y++) {
        for (let x = Math.max(0, player.x - ORIGINAL_DETECTION_RADIUS); x <= Math.min(level.width - 1, player.x + ORIGINAL_DETECTION_RADIUS); x++) {
            const tile = level.getTile(x, y)!;
            if (within(tile) && tile.visibility === VisibilityState.Unexplored &&
                (tile.type === TileType.StairsUp || tile.type === TileType.StairsDown)) {
                tile.visibility = VisibilityState.Explored;
                changed = true;
            }
        }
    }
    return result(changed, "You sense nearby stairs.");
}
