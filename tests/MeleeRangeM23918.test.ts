import { chebyshevDistance, isMeleeAdjacent } from "../src/systems/MeleeRange";

describe("M2.39.18 eight-direction melee boundaries", () => {
    const player = { x: 10, y: 10 };
    test("cardinal and diagonal neighbours are in melee range", () => {
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
            if (dx === 0 && dy === 0) continue;
            expect(isMeleeAdjacent({ x: 10 + dx, y: 10 + dy }, player)).toBe(true);
        }
    });
    test("same tile and every tile two or more steps away cannot melee", () => {
        expect(isMeleeAdjacent(player, player)).toBe(false);
        for (const pos of [{ x: 12, y: 10 }, { x: 12, y: 12 }, { x: 9, y: 12 }, { x: 15, y: 10 }]) {
            expect(isMeleeAdjacent(pos, player)).toBe(false);
        }
        expect(chebyshevDistance({ x: 12, y: 12 }, player)).toBe(2);
    });
});
