import { DungeonLevel } from "../dungeon/DungeonLevel";
import {
    VisibilityState
} from "../dungeon/Tile";
import { playerLightRadius } from "./LightSystem";
import { Player } from "../entities/Player";

export class VisibilitySystem {
    private readonly visionRadius = 6;
    private readonly originalLitSight = 10;

    constructor(
        private readonly level: DungeonLevel
    ) {}

    public update(player: Player): void {
        this.markVisibleTilesAsExplored();
        // Town and the outdoor arena have ambient light. Blindness is an
        // intentional real-time adaptation: see immediate neighbours only.
        if (this.level.depth === 0 && !player.isBlind) {
            for (const row of this.level.tiles) for (const tile of row) tile.visibility = VisibilityState.Visible;
            return;
        }
        const radius = player.isBlind ? 0 : this.level.terrainStyle === "courtyard" ? this.visionRadius : playerLightRadius(player);

        const dungeon = this.level.depth > 0 && this.level.terrainStyle === "standard";
        const room = dungeon && !player.isBlind ? this.level.rooms.find(r=>player.x>=r.x&&player.x<r.x+r.width&&player.y>=r.y&&player.y<r.y+r.height) : undefined;
        // Reveal the occupied room as one unit, including its enclosing wall
        // ring. Derive the range from the actual room dimensions.
        const roomSight = room ? Math.ceil(Math.hypot(
            Math.max(player.x-room.x+1,room.x+room.width-player.x),
            Math.max(player.y-room.y+1,room.y+room.height-player.y)
        )) : 0;
        const sightRadius = player.isBlind ? 2 : Math.max(this.visionRadius,radius,dungeon ? this.originalLitSight : 0,roomSight);
        for (
            let y = player.y - sightRadius;
            y <= player.y + sightRadius;
            y++
        ) {
            for (
                let x = player.x - sightRadius;
                x <= player.x + sightRadius;
                x++
            ) {
                const tile = this.level.getTile(x, y);

                if (!tile) {
                    continue;
                }

                const dx = Math.abs(x-player.x), dy = Math.abs(y-player.y);
                const adjacent = Math.max(dx,dy) <= 1;
                const distance = Math.hypot(dx,dy);
                if (player.isBlind && !adjacent) continue;
                const insideRoom = !!room && x>=room.x && x<room.x+room.width && y>=room.y && y<room.y+room.height;
                const roomWall = !!room && !tile.isWalkable && x>=room.x-1 && x<=room.x+room.width && y>=room.y-1 && y<=room.y+room.height;
                const occupied = insideRoom || roomWall;
                // Ambient room light is revealed on entry. From the corridor,
                // carried light can still reveal nearby tiles through the door;
                // distant ambient-lit islands no longer appear in the fog.
                // Explicit magical light retains its normal independent range.
                const lit = tile.permanentlyLit && !tile.magicallyDarkened && (!dungeon || !tile.naturalRoomLight || occupied);
                if (!adjacent && distance > radius && !lit) continue;
                if(dungeon && distance > Math.max(radius,this.originalLitSight) && (!lit || !occupied)) continue;
                if (tile.magicallyDarkened && !adjacent && distance > 2) continue;

                if (
                    !this.isWithinVisionRadius(
                        player.x,
                        player.y,
                        x,
                        y, sightRadius
                    )
                ) {
                    continue;
                }

                if (
                    this.hasLineOfSight(
                        player.x,
                        player.y,
                        x,
                        y
                    )
                ) {
                    tile.visibility =
                        VisibilityState.Visible;
                }
            }
        }
        // A ray aimed along an enclosing wall can hit a neighbouring wall
        // before its endpoint, leaving a jagged outline in a fully lit room.
        // Reveal only boundary wall faces touching a currently visible interior
        // floor. Never extend sight to floors/monsters behind that wall.
        if(room) {
            for(let y=room.y-1;y<=room.y+room.height;y++) for(let x=room.x-1;x<=room.x+room.width;x++) {
                if(x>=room.x && x<room.x+room.width && y>=room.y && y<room.y+room.height) continue;
                const tile=this.level.getTile(x,y);
                if(!tile || tile.isWalkable || !tile.permanentlyLit || tile.magicallyDarkened) continue;
                for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) {
                    const ix=x+dx,iy=y+dy;
                    if(ix<room.x || ix>=room.x+room.width || iy<room.y || iy>=room.y+room.height) continue;
                    const floor=this.level.getTile(ix,iy);
                    if(floor?.isWalkable && floor.visibility===VisibilityState.Visible && floor.permanentlyLit && !floor.magicallyDarkened)
                        tile.visibility=VisibilityState.Visible;
                }
            }
        }
    }

    private isWithinVisionRadius(
        startX: number,
        startY: number,
        targetX: number,
        targetY: number, radius=this.visionRadius
    ): boolean {
        const deltaX = targetX - startX;
        const deltaY = targetY - startY;

        const distance = Math.sqrt(
            deltaX * deltaX +
            deltaY * deltaY
        );

        return distance <= radius;
    }

    /** Same tile occlusion used by dungeon visibility; monsters reuse it for sight. */
    public hasLineOfSight(
        startX: number,
        startY: number,
        targetX: number,
        targetY: number
    ): boolean {
        let x = startX;
        let y = startY;

        const deltaX = Math.abs(targetX - startX);
        const deltaY = Math.abs(targetY - startY);

        const stepX =
            startX < targetX ? 1 : -1;

        const stepY =
            startY < targetY ? 1 : -1;

        let error = deltaX - deltaY;

        while (true) {
            if (
                x === targetX &&
                y === targetY
            ) {
                return true;
            }

            // Do not let the player's own tile block vision.
            if (
                x !== startX ||
                y !== startY
            ) {
                const tile =
                    this.level.getTile(x, y);

                if (
                    !tile ||
                    !tile.isWalkable
                ) {
                    return false;
                }
            }

            const doubleError = 2 * error;

            if (doubleError > -deltaY) {
                error -= deltaY;
                x += stepX;
            }

            if (doubleError < deltaX) {
                error += deltaX;
                y += stepY;
            }
        }
    }

    private markVisibleTilesAsExplored(): void {
        for (const row of this.level.tiles) {
            for (const tile of row) {
                if (
                    tile.visibility ===
                    VisibilityState.Visible
                ) {
                    tile.visibility =
                        VisibilityState.Explored;
                }
            }
        }
    }
}