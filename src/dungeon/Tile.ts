export enum TileType {
    Wall,
    Floor,
    StairsUp,
    StairsDown,
    DoorClosed,
    DoorOpen
}

// Direction is the side of the stair tile on which the entrance opens.
export type StairFacing = "N" | "E" | "S" | "W";
export const STAIR_DIRECTIONS = {
    N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0]
} as const;

export enum VisibilityState {
    Unexplored,
    Explored,
    Visible
}

export class Tile {
    public visibility = VisibilityState.Unexplored;
    public magicallyDarkened = false;
    public permanentlyLit = false;
    /** Ambient generation light, distinct from explicit magical illumination. */
    public naturalRoomLight = false;
    public stairFacing?: StairFacing;

    constructor(
        public readonly x: number,
        public readonly y: number,
        public type: TileType,
        private readonly dungeon = false
    ) {}

    public get isDoor(): boolean {
        return this.type === TileType.DoorClosed || this.type === TileType.DoorOpen;
    }

    public get isWalkable(): boolean {
        return this.type === TileType.Floor || this.type === TileType.DoorOpen ||
            (!this.dungeon && (this.type === TileType.StairsUp || this.type === TileType.StairsDown));
    }
}