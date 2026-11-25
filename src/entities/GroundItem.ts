import { Entity } from "./Entity";
import { LootDrop } from "../items/LootDrop";

export class GroundItem extends Entity {
    // Detection belongs to this particular pile, not its tile or item kind.
    public detectedGold = false;
    public detectedObjects = false;

    public get isDetected(): boolean {
        return this.detectedGold || this.detectedObjects;
    }

    constructor(
        x: number,
        y: number,
        public readonly loot: LootDrop
    ) {
        super(x, y);
    }

    public get isEmpty(): boolean {
        return this.loot.gold === 0 && this.loot.items.length === 0;
    }
}