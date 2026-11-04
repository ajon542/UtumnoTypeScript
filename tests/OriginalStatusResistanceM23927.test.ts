import { Player } from "../src/entities/Player";

describe("M2.39.27 source-derived status resistance checks", () => {
    let log: jest.SpyInstance;
    beforeEach(() => { log = jest.spyOn(console, "log").mockImplementation(() => {}); });
    afterEach(() => { log.mockRestore(); });

    test("Free Action prevents paralysis without consuming a saving throw", () => {
        const player = new Player(0, 0);
        const roll = jest.fn(() => 0);
        player.setStatusRandomSource(roll);
        player.statusDefenses.freeAction = true;
        player.applyMonsterStatus("PARALYZE");
        expect(player.isParalyzed).toBe(false);
        expect(roll).not.toHaveBeenCalled();
    });
    test("saving throw can resist paralysis", () => {
        const player = new Player(0, 0);
        player.statusDefenses.savingThrowPercent = 30;
        player.setStatusRandomSource(() => 0.2);
        player.applyMonsterStatus("PARALYZE");
        expect(player.isParalyzed).toBe(false);
    });
    test("failed saving throw still paralyzes", () => {
        const player = new Player(0, 0);
        player.statusDefenses.savingThrowPercent = 30;
        player.setStatusRandomSource(() => 0.8);
        player.applyMonsterStatus("PARALYZE");
        expect(player.isParalyzed).toBe(true);
    });
    test("poison resistance or opposition prevents poison", () => {
        for (const flag of ["poisonResistance", "poisonOpposition"] as const) {
            const player = new Player(0, 0);
            player.statusDefenses[flag] = true;
            player.applyMonsterStatus("POISON");
            expect(player.poisonRemainingMs).toBe(0);
        }
    });
    test("repeated gaze still cannot lock controls", () => {
        const player = new Player(0, 0);
        player.applyMonsterStatus("PARALYZE");
        player.updateMonsterStatuses(500);
        player.applyMonsterStatus("PARALYZE");
        expect(player.paralysisRemainingMs).toBe(700);
        player.updateMonsterStatuses(700);
        expect(player.isParalyzed).toBe(false);
        player.applyMonsterStatus("PARALYZE");
        expect(player.isParalyzed).toBe(false);
    });
});
