import { DungeonLevel } from "../dungeon/DungeonLevel";
import { VisibilityState } from "../dungeon/Tile";

export class DebugSystem {
    private mapRevealed = false;

    public toggleMap(level: DungeonLevel): boolean {
        this.mapRevealed = !this.mapRevealed;

        if (this.mapRevealed) {
            this.revealMap(level);
        }

        return this.mapRevealed;
    }

    public revealMap(level: DungeonLevel): void {
        for (const row of level.tiles) {
            for (const tile of row) {
                tile.visibility = VisibilityState.Visible;
            }
        }
    }

    public get isMapRevealed(): boolean {
        return this.mapRevealed;
    }
}