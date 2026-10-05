export enum TileType {
    Wall,
    Floor
}

export class Tile {
    constructor(
        public readonly x: number,
        public readonly y: number,
        public type: TileType
    ) {}

    public get isWalkable(): boolean {
        return this.type === TileType.Floor;
    }
}