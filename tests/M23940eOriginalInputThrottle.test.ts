import { InputSystem } from "../src/systems/InputSystem";
import { setOriginalMonsterMode } from "../src/data/OriginalMonsterMode";

type InputHarness = {
    movementTimer: number;
    movementInterval: number;
    pendingMovementKey: string | null;
    heldMovementKeys: Set<string>;
    mouseDestination: { x: number; y: number } | null;
    hasCombatTarget: () => boolean;
    update: (ms: number, canMove: boolean, key: (value: string) => void, follow: () => void) => void;
};

function makeInputHarness(): InputHarness {
    const input = Object.create(InputSystem.prototype) as InputHarness;
    input.movementTimer = 0;
    input.movementInterval = 150;
    input.pendingMovementKey = "w";
    input.heldMovementKeys = new Set(["w"]);
    input.mouseDestination = null;
    input.hasCombatTarget = () => false;
    return input;
}

describe("M2.39.40e input gate follows shared player action budget", () => {
    afterEach(() => setOriginalMonsterMode(false));

    test("original mode has no second 150ms input lock; Game owns the action budget", () => {
        setOriginalMonsterMode(true);
        const input = makeInputHarness();
        const move = jest.fn();
        input.update(16, true, move, jest.fn());
        input.update(16, false, move, jest.fn()); // Game blocks during action debt.
        expect(move).toHaveBeenCalledTimes(1);
        input.update(16, true, move, jest.fn());
        expect(move).toHaveBeenCalledTimes(2);
        expect(input.movementTimer).toBe(0);
    });

    test("legacy mode keeps the existing 150ms repeat timer", () => {
        setOriginalMonsterMode(false);
        const input = makeInputHarness();
        const move = jest.fn();
        input.update(16, true, move, jest.fn());
        input.update(16, true, move, jest.fn());
        expect(move).toHaveBeenCalledTimes(1);
        input.update(134, true, move, jest.fn());
        expect(move).toHaveBeenCalledTimes(2);
    });
});
