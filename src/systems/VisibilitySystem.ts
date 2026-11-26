import { DungeonLevel } from "../dungeon/DungeonLevel";
import {
    VisibilityState
} from "../dungeon/Tile";
import { playerLightRadius } from "./LightSystem";
import { Player } from "../entities/Player";

export class VisibilitySystem {
    private readonly visionRadius = 6;

    constructor(
        private readonly level: DungeonLevel
    ) {}

    public update(player: Player): void {
        this.markVisibleTilesAsExplored();
        // Town and the outdoor arena have ambient light. Blindness is an
        // intentional real-time adaptation: see immediate neighbours only.
        if (this.level.depth === 0 && !player.isBlind) {
            for (const row of this.level.tiles) for (const tile of row) tile.visibility = VisibilityState.Visible;
            return;
        }
        const radius = player.isBlind ? 0 : this.level.terrainStyle === "courtyard" ? this.visionRadius : playerLightRadius(player);

        const sightRadius=Math.max(this.visionRadius,radius);
        for (
            let y = player.y - sightRadius;
            y <= player.y + sightRadius;
            y++
        ) {
            for (
                let x = player.x - sightRadius;
                x <= player.x + sightRadius;
                x++
            ) {
                const tile = this.level.getTile(x, y);

                if (!tile) {
                    continue;
                }

                const dx = Math.abs(x-player.x), dy = Math.abs(y-player.y);
                const adjacent = Math.max(dx,dy) <= 1;
                const distance = Math.hypot(dx,dy);
                if (player.isBlind && !adjacent) continue;
                if (!adjacent && distance > radius && (!tile.permanentlyLit || tile.magicallyDarkened)) continue;
                if (tile.magicallyDarkened && !adjacent && distance > 2) continue;

                if (
                    !this.isWithinVisionRadius(
                        player.x,
                        player.y,
                        x,
                        y, sightRadius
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
        targetY: number, radius=this.visionRadius
    ): boolean {
        const deltaX = targetX - startX;
        const deltaY = targetY - startY;

        const distance = Math.sqrt(
            deltaX * deltaX +
            deltaY * deltaY
        );

        return distance <= radius;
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
                    !tile.isWalkable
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