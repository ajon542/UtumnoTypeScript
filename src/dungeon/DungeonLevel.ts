import { Room } from "./Room";
import { Tile, TileType } from "./Tile";

export class DungeonLevel {
    public readonly tiles: Tile[][];
    public readonly rooms: Room[] = [];

    constructor(
        public readonly width: number,
        public readonly height: number,
        public readonly depth: number,
        public readonly terrainStyle: "standard" | "courtyard" = "standard"
    ) {
        this.tiles = this.createTiles();
    }

    public getTile(x: number, y: number): Tile | undefined {
        if (
            x < 0 ||
            y < 0 ||
            x >= this.width ||
            y >= this.height
        ) {
            return undefined;
        }

        return this.tiles[y][x];
    }

    public setTileType(
        x: number,
        y: number,
        type: TileType
    ): void {
        const tile = this.getTile(x, y);

        if (tile) {
            tile.type = type;
            tile.stairFacing = undefined;
        }
    }

    private createTiles(): Tile[][] {
        const tiles: Tile[][] = [];

        for (let y = 0; y < this.height; y++) {
            const row: Tile[] = [];

            for (let x = 0; x < this.width; x++) {
                row.push(
                    new Tile(
                        x,
                        y,
                        TileType.Wall,
                        this.depth > 0
                    )
                );
            }

            tiles.push(row);
        }

        return tiles;
    }
}