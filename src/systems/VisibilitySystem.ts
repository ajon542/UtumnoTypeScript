import { DungeonLevel } from "../dungeon/DungeonLevel";
import {
    TileType,
    VisibilityState
} from "../dungeon/Tile";
import { Player } from "../entities/Player";

export class VisibilitySystem {
    private readonly visionRadius = 6;

    constructor(
        private readonly level: DungeonLevel
    ) {}

    public update(player: Player): void {
        this.markVisibleTilesAsExplored();
        // Source blindness prevents seeing the map while preserving explored
        // history. Re-expose tiles when the status expires.
        if (player.isBlind) return;

        for (
            let y = player.y - this.visionRadius;
            y <= player.y + this.visionRadius;
            y++
        ) {
            for (
                let x = player.x - this.visionRadius;
                x <= player.x + this.visionRadius;
                x++
            ) {
                const tile = this.level.getTile(x, y);

                if (!tile) {
                    continue;
                }

                if (tile.magicallyDarkened && (x-player.x)**2 + (y-player.y)**2 > 4) continue;

                if (
                    !this.isWithinVisionRadius(
                        player.x,
                        player.y,
                        x,
                        y
                    )
                ) {
                    continue;
                }

                if (
                    this.hasLineOfSight(
                        player.x,
                        player.y,
                        x,
                        y
                    )
                ) {
                    tile.visibility =
                        VisibilityState.Visible;
                }
            }
        }
    }

    private isWithinVisionRadius(
        startX: number,
        startY: number,
        targetX: number,
        targetY: number
    ): boolean {
        const deltaX = targetX - startX;
        const deltaY = targetY - startY;

        const distance = Math.sqrt(
            deltaX * deltaX +
            deltaY * deltaY
        );

        return distance <= this.visionRadius;
    }

    /** Same tile occlusion used by dungeon visibility; monsters reuse it for sight. */
    public hasLineOfSight(
        startX: number,
        startY: number,
        targetX: number,
        targetY: number
    ): boolean {
        let x = startX;
        let y = startY;

        const deltaX = Math.abs(targetX - startX);
        const deltaY = Math.abs(targetY - startY);

        const stepX =
            startX < targetX ? 1 : -1;

        const stepY =
            startY < targetY ? 1 : -1;

        let error = deltaX - deltaY;

        while (true) {
            if (
                x === targetX &&
                y === targetY
            ) {
                return true;
            }

            // Do not let the player's own tile block vision.
            if (
                x !== startX ||
                y !== startY
            ) {
                const tile =
                    this.level.getTile(x, y);

                if (
                    !tile ||
                    tile.type === TileType.Wall
                ) {
                    return false;
                }
            }

            const doubleError = 2 * error;

            if (doubleError > -deltaY) {
                error -= deltaY;
                x += stepX;
            }

            if (doubleError < deltaX) {
                error += deltaX;
                y += stepY;
            }
        }
    }

    private markVisibleTilesAsExplored(): void {
        for (const row of this.level.tiles) {
            for (const tile of row) {
                if (
                    tile.visibility ===
                    VisibilityState.Visible
                ) {
                    tile.visibility =
                        VisibilityState.Explored;
                }
            }
        }
    }
}