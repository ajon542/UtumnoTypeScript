import { DungeonLevel } from "./DungeonLevel";
import { Room } from "./Room";
import { TileType, VisibilityState } from "./Tile";

export enum TownShopType {
    Weaponsmith,
    Armoury,
    GeneralStore,
    Alchemist
}

export interface TownShop {
    type: TownShopType;
    name: string;
    doorX: number;
    doorY: number;
}

export class TownGenerator {
    public readonly shops: TownShop[] = [];

    public generate(): DungeonLevel {
        const width = 40;
        const height = 30;

        const level = new DungeonLevel(width, height, 0);
        this.shops.length = 0;

        // Create the walkable town area.
        for (let y = 1; y < height - 1; y++) {
            for (let x = 1; x < width - 1; x++) {
                level.setTileType(x, y, TileType.Floor);
            }
        }

        // Preserve the existing town spawn.
        const townRoom = new Room(1, 1, width - 2, height - 2);
        level.rooms.push(townRoom);

        // Buildings in the upper and lower parts of town.
        this.addBuilding(level, 5, 4, 10, 6, TownShopType.Weaponsmith, "Weaponsmith");
        this.addBuilding(level, 25, 4, 10, 6, TownShopType.Armoury, "Armoury");
        this.addBuilding(level, 5, 17, 10, 6, TownShopType.GeneralStore, "General Store");
        this.addBuilding(level, 25, 17, 10, 6, TownShopType.Alchemist, "Alchemist");

        // Preserve the dungeon entrance.
        level.setTileType(
            townRoom.centerX,
            townRoom.centerY + 5,
            TileType.StairsDown
        );

        // The town is fully visible.
        for (const row of level.tiles) {
            for (const tile of row) {
                tile.visibility = VisibilityState.Visible;
            }
        }

        return level;
    }

    private addBuilding(
        level: DungeonLevel,
        x: number,
        y: number,
        width: number,
        height: number,
        type: TownShopType,
        name: string
    ): void {
        // Create the building footprint.
        for (let tileY = y; tileY < y + height; tileY++) {
            for (let tileX = x; tileX < x + width; tileX++) {
                level.setTileType(tileX, tileY, TileType.Wall);
            }
        }

        // Place a walkable door in the front wall.
        const doorX = x + Math.floor(width / 2);
        const doorY = y + height - 1;

        level.setTileType(doorX, doorY, TileType.Floor);

        this.shops.push({
            type,
            name,
            doorX,
            doorY
        });
    }
}