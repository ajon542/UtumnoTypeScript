import { DungeonLevel } from "../dungeon/DungeonLevel";
import { VisibilityState } from "../dungeon/Tile";
import { Player } from "../entities/Player";

export class VisibilitySystem {
    private readonly visionRadius = 6;

    constructor(
        private readonly level: DungeonLevel
    ) {}

    public update(player: Player): void {
        this.markVisibleTilesAsExplored();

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

                const distance = Math.sqrt(
                    Math.pow(x - player.x, 2) +
                    Math.pow(y - player.y, 2)
                );

                if (distance > this.visionRadius) {
                    continue;
                }

                tile.visibility =
                    VisibilityState.Visible;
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