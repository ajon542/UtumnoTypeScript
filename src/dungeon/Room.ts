/** Purpose assigned to a generated room; gameplay systems use this metadata. */
export enum RoomType {
    Ordinary = "ordinary",
    MonsterDen = "monster-den",
    Guardroom = "guardroom",
    TreasureChamber = "treasure-chamber"
}

export class Room {
    constructor(
        public readonly x: number,
        public readonly y: number,
        public readonly width: number,
        public readonly height: number,
        public type: RoomType = RoomType.Ordinary
    ) {}

    public get centerX(): number {
        return Math.floor(this.x + this.width / 2);
    }

    public get centerY(): number {
        return Math.floor(this.y + this.height / 2);
    }

    public intersects(other: Room): boolean {
        return (
            this.x <= other.x + other.width &&
            this.x + this.width >= other.x &&
            this.y <= other.y + other.height &&
            this.y + this.height >= other.y
        );
    }
}