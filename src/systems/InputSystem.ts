import { Application, Container } from "pixi.js";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { VisibilityState } from "../dungeon/Tile";
import { TILE_SIZE } from "../core/GameConfig";
export class InputSystem {
    private readonly heldMovementKeys = new Set<string>();
    private pendingMovementKey: string | null = null;
    private movementTimer = 0;
    private readonly movementInterval = 150;
    public mouseDestination: { x: number; y: number } | null = null;
    public hasCombatTarget: () => boolean = () => false;
    constructor(
        app: Application,
        world: Container,
        getLevel: () => DungeonLevel,
        canMove: () => boolean,
        onKeyDown: (event: KeyboardEvent) => void,
        onWorldClick?: (x: number, y: number) => boolean
    ) {
        window.addEventListener("keydown", (event: KeyboardEvent) => {
            const key = event.key.toLowerCase();
            if (canMove() && this.isMovementKey(key)) {
                event.preventDefault();
                this.mouseDestination = null;
                if (!this.heldMovementKeys.has(key)) this.pendingMovementKey = key;
                this.heldMovementKeys.add(key);
                return;
            }
            onKeyDown(event);
        });
        window.addEventListener("keyup", (event: KeyboardEvent) => {
            this.heldMovementKeys.delete(event.key.toLowerCase());
        });
        window.addEventListener("blur", () => this.clearHeldKeys());
        app.canvas.addEventListener("pointerdown", (event: PointerEvent) => {
            if (event.button !== 0 || !canMove()) return;
            const rect = app.canvas.getBoundingClientRect();
            const screenX = (event.clientX - rect.left) * app.screen.width / rect.width;
            const screenY = (event.clientY - rect.top) * app.screen.height / rect.height;
            const local = world.toLocal({ x: screenX, y: screenY });
            const x = Math.floor(local.x / TILE_SIZE);
            const y = Math.floor(local.y / TILE_SIZE);
            if (onWorldClick?.(x, y)) {
                this.mouseDestination = null;
                this.clearHeldKeys();
                return;
            }
            const tile = getLevel().getTile(x, y);
            if (!tile?.isWalkable || tile.visibility === VisibilityState.Unexplored) return;
            this.mouseDestination = { x, y };
            this.clearHeldKeys();
        });
    }
    public update(deltaMs: number, canMove: boolean, onMoveKey: (key: string) => void, onMouseMove: () => void): void {
        this.movementTimer = Math.max(0, this.movementTimer - deltaMs);
        if (!canMove || this.movementTimer > 0) return;
        const heldKeys = Array.from(this.heldMovementKeys);
        const key = this.pendingMovementKey ?? heldKeys[heldKeys.length - 1];
        this.pendingMovementKey = null;
        if (key) {
            onMoveKey(key);
            this.movementTimer = this.movementInterval;
        } else if (this.mouseDestination || this.hasCombatTarget()) {
            onMouseMove();
            this.movementTimer = this.movementInterval;
        }
    }
    public clear(): void {
        this.mouseDestination = null;
        this.clearHeldKeys();
    }
    private clearHeldKeys(): void {
        this.heldMovementKeys.clear();
        this.pendingMovementKey = null;
    }
    private isMovementKey(key: string): boolean {
        return ["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(key);
    }
}
