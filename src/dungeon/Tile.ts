export enum TileType {
    Wall,
    Floor,
    StairsUp,
    StairsDown
}

export enum VisibilityState {
    Unexplored,
    Explored,
    Visible
}

export class Tile {
    public visibility = VisibilityState.Unexplored;
    public magicallyDarkened = false;
    public permanentlyLit = false;

    constructor(
        public readonly x: number,
        public readonly y: number,
        public type: TileType
    ) {}

    public get isWalkable(): boolean {
        return this.type !== TileType.Wall;
    }
}