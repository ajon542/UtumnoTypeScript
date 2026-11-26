export {};

declare const require: (name: string) => any;
declare const __dirname: string;
const fs = require("fs");
const path = require("path");

// The debug bridge must not leak into production Game or modify the existing depth schedule.
describe("M2.39.38b developer shop restock", () => {
    const read = (name: string) => fs.readFileSync(path.resolve(__dirname, "../src", name), "utf8");

    test("F9 developer toolkit exposes an explicit Restock All Shops action", () => {
        const toolkit = read("debug/DeveloperToolkit.ts");
        const attach = read("debug/attachDeveloperToolkit.ts");
        expect(toolkit).toContain('makeButton("Restock All Shops", () => this.restockShops())');
        expect(attach).toContain("() => adapter.restockShops()");
    });

    test("debug adapter delegates to existing ShopSystem restock and invalidates an open listing", () => {
        const adapter = read("debug/GameAdapter.ts");
        expect(adapter).toContain("this.internals.shopSystem.restockAll()");
        expect(adapter).toContain("if (this.internals.shopSystem.isOpen) this.internals.shopSystem.close()");
    });

    test("normal restocking follows active dungeon time, not depth progression", () => {
        const game = read("core/Game.ts");
        expect(game).not.toContain("if (depth % 3 === 0)");
        expect(game).toContain("this.shopSystem.advanceDungeonTime?.(deltaMs)");
        expect(game).toContain("this.shopSystem.resetForNewCharacter()");
        expect(game).not.toContain("DeveloperToolkit");
    });
});
