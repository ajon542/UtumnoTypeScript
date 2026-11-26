import { originalEncumbrance, ORIGINAL_STR_WEIGHT } from "../src/systems/OriginalEncumbrance";
import { PlayerActionClock } from "../src/systems/PlayerActionClock";
import { createStartingPlayer } from "../src/systems/PlayerCreationSystem";
import { createBaseOriginalArmor, ORIGINAL_ARMOR_KINDS } from "../src/data/OriginalEquipment";
import { characterSummary } from "../src/rendering/CharacterSummary";

describe("M2.39.50k2 original weight encumbrance", () => {
    test("exact source table and integer boundaries for every Strength index", () => {
        expect(ORIGINAL_STR_WEIGHT).toEqual(Array.from({length:38}, (_, i) => Math.min(30, i+5)));
        ORIGINAL_STR_WEIGHT.forEach((v, i) => {
            for (let n=1; n<=10; n++) {
                const threshold = v*50+n*v*10;
                expect(originalEncumbrance(threshold-1,i).penalty).toBe(n-1);
                expect(originalEncumbrance(threshold,i).penalty).toBe(n);
            }
        });
    });
    test("weight changes and strength changes affect actual nominal action rates", () => {
        const p=createStartingPlayer(0,0);
        expect(p.encumbrance).toMatchObject({weight:635,reference:2300,firstPenaltyWeight:1380,penalty:0,speed:110});
        const items=[116,117,118].map(id=>createBaseOriginalArmor(ORIGINAL_ARMOR_KINDS.find(k=>k.sourceId===id)!));
        items.forEach(i=>expect(p.addItem(i)).toBeTruthy());
        expect(p.encumbrance).toMatchObject({weight:1815,penalty:2,speed:108});
        const clock=new PlayerActionClock(p.encumbrance.speed);
        expect(clock.tryMove()).toBe(true);
        expect(clock.waitMs).toBe(375);
        expect(characterSummary(p).movementRate).toBeCloseTo(1000/375);
        expect(p.removeItem(items[1])).toBe(true);
        expect(p.encumbrance).toMatchObject({weight:1435,penalty:1,speed:109});
        expect(p.removeItem(items[2])).toBe(true);
        expect(p.encumbrance).toMatchObject({weight:1015,penalty:0,speed:110});
        clock.setSpeed(p.encumbrance.speed);
        // An in-flight paid movement retains its original interpolation/debt.
        expect(clock.waitMs).toBe(375);
        clock.update(375);
        expect(clock.tryMove()).toBe(true);
        expect(clock.waitMs).toBe(300);
        p.strengthIndex=7;
        expect(p.encumbrance.penalty).toBeGreaterThan(0);
    });
    test("temporary speed modifiers compose without changing weight penalty", () => {
        expect(originalEncumbrance(1610,18,true,false)).toMatchObject({penalty:2,speed:118});
        expect(originalEncumbrance(1610,18,false,true)).toMatchObject({penalty:2,speed:98});
        expect(originalEncumbrance(1610,18,true,true)).toMatchObject({penalty:2,speed:108});
    });
});
