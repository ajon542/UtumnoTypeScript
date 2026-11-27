import { Application, Container } from "pixi.js";
import { DungeonLevel } from "../dungeon/DungeonLevel";
import { VisibilityState } from "../dungeon/Tile";
import { canPlanPlayerStep } from "./DoorSystem";
import { TILE_SIZE } from "../core/GameConfig";

export type MovementFacing = "up" | "down" | "left" | "right";
export type MovementVector = readonly [number, number];

/** Cardinal keys, plus the original Angband keypad directions.
 * KeyboardEvent.code recognises the numpad even when NumLock is off.
 */
export function movementKey(event: Pick<KeyboardEvent, "key"> & { code?: string }): string {
    const code = event.code?.toLowerCase();
    if (code && /^numpad[1-9]$/.test(code) && code !== "numpad5") return code;
    return event.key.toLowerCase();
}

export function movementVectorForKey(key: string): MovementVector | undefined {
    const vectors: Readonly<Record<string, MovementVector>> = {
        arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
        arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
        numpad1: [-1, 1], numpad2: [0, 1], numpad3: [1, 1],
        numpad4: [-1, 0], numpad6: [1, 0], numpad7: [-1, -1],
        numpad8: [0, -1], numpad9: [1, -1]
    };
    return vectors[key];
}

/** Most-recent key wins when opposing cardinal keys are held. A numpad key
 * specifies an entire vector; WASD and arrow keys can be combined diagonally.
 */
export function movementVectorForHeldKeys(keys: ReadonlySet<string>): MovementVector | undefined {
    let x = 0;
    let y = 0;
    let explicit: MovementVector | undefined;
    for (const key of keys) {
        const vector = movementVectorForKey(key);
        if (!vector) continue;
        if (key.startsWith("numpad")) explicit = vector;
        else {
            if (vector[0]) x = vector[0];
            if (vector[1]) y = vector[1];
        }
    }
    return explicit ?? (x || y ? [x, y] : undefined);
}

export function movementKeyForVector([x, y]: MovementVector): string {
    const keypad = ["numpad7", "numpad8", "numpad9", "numpad4", "", "numpad6", "numpad1", "numpad2", "numpad3"];
    return keypad[(y + 1) * 3 + x + 1];
}

/** Four-direction artwork is sufficient for now; direction changes only when
 * the tile movement itself changes, not merely when a key is buffered.
 */
export function movementFacingForKey(key: string): MovementFacing | undefined {
    const vector = movementVectorForKey(key);
    if (!vector) return undefined;
    const [x, y] = vector;
    if (x && !y) return x > 0 ? "right" : "left";
    if (y) return y > 0 ? "down" : "up";
    return undefined;
}

export class InputSystem {
    private readonly heldMovementKeys = new Set<string>();
    private pendingMovementKey: string | null = null;
    private readonly cleanup: (() => void)[] = [];
    public dispose(): void { this.clear(); for (const remove of this.cleanup.splice(0)) remove(); }
    public mouseDestination: { x: number; y: number } | null = null;
    public hasCombatTarget: () => boolean = () => false;
    constructor(
        app: Application,
        world: Container,
        getLevel: () => DungeonLevel,
        canMove: () => boolean,
        onKeyDown: (event: KeyboardEvent) => void,
        onWorldClick?: (x: number, y: number) => boolean,
        onMovementIntent?: (direction: MovementVector) => boolean | void,
        isEnabled: () => boolean = () => true,
        onHudPointer?: (x: number, y: number) => boolean,
        aimingRanged: () => boolean = () => false
    ) {
        const onDown = (event: KeyboardEvent): void => {
            if (!isEnabled()) return;
            const key = movementKey(event);
            if (canMove() && !aimingRanged() && this.isMovementKey(key)) {
                event.preventDefault();
                this.mouseDestination = null;
                if (!this.heldMovementKeys.has(key)) {
                    // Queue a quick tap for the next available action.
                    this.pendingMovementKey = key;
                }
                this.heldMovementKeys.add(key);
                {
                    const vector = movementVectorForHeldKeys(this.heldMovementKeys);
                    // A retargeted in-progress step has already used this input.
                    // Do not replay a released quick tap as another tile action.
                    if (vector && onMovementIntent?.(vector)) this.pendingMovementKey = null;
                }
                return;
            }
            onKeyDown(event);
        };
        const onUp = (event: KeyboardEvent): void => {
            if (!isEnabled()) return;
            const key = movementKey(event);
            if (!this.heldMovementKeys.delete(key)) return;
            {
                const vector = movementVectorForHeldKeys(this.heldMovementKeys);
                if (vector && onMovementIntent?.(vector)) this.pendingMovementKey = null;
            }
        };
        const onBlur = (): void => { if (isEnabled()) this.clearHeldKeys(); };
        const onPointer = (event: PointerEvent): void => {
            if (!isEnabled() || event.button !== 0 || !canMove()) return;
            const rect = app.canvas.getBoundingClientRect();
            const screenX = (event.clientX - rect.left) * app.screen.width / rect.width;
            const screenY = (event.clientY - rect.top) * app.screen.height / rect.height;
            if (onHudPointer?.(screenX, screenY)) return;
            const local = world.toLocal({ x: screenX, y: screenY });
            const x = Math.floor(local.x / TILE_SIZE);
            const y = Math.floor(local.y / TILE_SIZE);
            if (onWorldClick?.(x, y)) {
                this.mouseDestination = null;
                this.clearHeldKeys();
                return;
            }
            const tile = getLevel().getTile(x, y);
            if (!tile || !canPlanPlayerStep(getLevel(), x, y) || tile.visibility === VisibilityState.Unexplored) return;
            this.mouseDestination = { x, y };
            this.clearHeldKeys();
        };
        window.addEventListener("keydown", onDown);
        window.addEventListener("keyup", onUp);
        window.addEventListener("blur", onBlur);
        app.canvas.addEventListener("pointerdown", onPointer);
        this.cleanup.push(() => window.removeEventListener("keydown", onDown),
            () => window.removeEventListener("keyup", onUp),
            () => window.removeEventListener("blur", onBlur),
            () => app.canvas.removeEventListener("pointerdown", onPointer));
    }
    public update(deltaMs: number, canMove: boolean, onMoveKey: (key: string) => void, onMouseMove: () => void): void {
        // Game owns the movement/melee/stairs action clock.
        if (!canMove) return;
        const vector = movementVectorForHeldKeys(this.heldMovementKeys)
            ?? (this.pendingMovementKey ? movementVectorForKey(this.pendingMovementKey) : undefined);
        const key = vector ? movementKeyForVector(vector) : undefined;
        this.pendingMovementKey = null;
        if (key) onMoveKey(key);
        else if (this.mouseDestination || this.hasCombatTarget()) onMouseMove();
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
        return movementVectorForKey(key) !== undefined;
    }
}
