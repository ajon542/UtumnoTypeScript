import { canWalkAt } from "./StairCollision";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Entity } from "../entities/Entity";

export class MovementSystem {
    constructor(
        private readonly level: DungeonLevel
    ) {}

    /** Angband's grid move checks the destination tile. Diagonal steps cost
     * one action, just like cardinal steps; no Euclidean distance surcharge.
     * Stairs retain their separate 3x3 footprint collision rule.
     */
    public canMoveFrom(x: number, y: number, deltaX: number, deltaY: number): boolean {
        if (!Number.isInteger(deltaX) || !Number.isInteger(deltaY) ||
            Math.abs(deltaX) > 1 || Math.abs(deltaY) > 1 || (!deltaX && !deltaY)) return false;
        const targetX = x + deltaX;
        const targetY = y + deltaY;
        return canWalkAt(this.level, targetX, targetY);
    }

    public move(
        entity: Entity,
        deltaX: number,
        deltaY: number
    ): boolean {
        const targetX = entity.x + deltaX;
        const targetY = entity.y + deltaY;

        if (!this.canMoveFrom(entity.x, entity.y, deltaX, deltaY)) return false;

        entity.x = targetX;
        entity.y = targetY;

        return true;
    }
}