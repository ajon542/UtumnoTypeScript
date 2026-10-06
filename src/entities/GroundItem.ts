import { Entity } from "./Entity";
import { Item } from "../items/Item";

export class GroundItem extends Entity {
    constructor(
        x: number,
        y: number,
        public readonly item: Item
    ) {
        super(x, y);
    }
}