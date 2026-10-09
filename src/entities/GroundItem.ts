import { Entity } from "./Entity";
import { LootDrop } from "../items/LootDrop";

export class GroundItem extends Entity {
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