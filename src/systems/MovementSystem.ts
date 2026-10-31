import { canWalkAt } from "./StairCollision";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { Entity } from "../entities/Entity";

export class MovementSystem {
    constructor(
        private readonly level: DungeonLevel
    ) {}

    public move(
        entity: Entity,
        deltaX: number,
        deltaY: number
    ): boolean {
        const targetX = entity.x + deltaX;
        const targetY = entity.y + deltaY;

        const targetTile = this.level.getTile(
            targetX,
            targetY
        );

        if (!targetTile?.isWalkable || !canWalkAt(this.level, targetX, targetY)) {
            return false;
        }

        entity.x = targetX;
        entity.y = targetY;

        return true;
    }
}