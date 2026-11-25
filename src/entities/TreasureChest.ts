import { Entity } from "./Entity";

export class TreasureChest extends Entity {
    public detected = false;

    constructor(x: number, y: number) {
        super(x, y);
    }
}