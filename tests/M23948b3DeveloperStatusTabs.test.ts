import { DeveloperToolkit } from "../src/debug/DeveloperToolkit";
import { GameAdapter } from "../src/debug/GameAdapter";
import { TEST_STATUS_EFFECTS } from "../src/debug/StatusTesting";
import { Player } from "../src/entities/Player";
import { ItemIdentification } from "../src/systems/ItemIdentification";

function setup() {
    const player = new Player(1, 1);
    const updateHud = jest.fn();
    const updateVisibility = jest.fn();
    const updateMonsterVisibility = jest.fn();
    const adapter = new GameAdapter({ player, updateHud, visibilitySystem: { update: updateVisibility },
        updateMonsterVisibility, itemIdentification: new ItemIdentification(() => 0.35) } as never);
    return { player, adapter, updateHud, updateVisibility, updateMonsterVisibility };
}

describe("M2.39.48b3 developer status testing", () => {
    test("all six status buttons apply real conditions and share the gameplay clock", () => {
        const { player, adapter, updateHud } = setup();
        for (const effect of TEST_STATUS_EFFECTS) expect(adapter.applyTestStatus(effect.id, 30)).toContain("Applied");
        expect([player.poisonRemainingMs, player.fearRemainingMs, player.blindnessRemainingMs,
            player.confusionRemainingMs, player.slowRemainingMs, player.paralysisRemainingMs]).toEqual(Array(6).fill(30000));
        const health = player.health;
        player.updateMonsterStatuses(1000);
        expect(player.poisonRemainingMs).toBe(29000);
        expect(player.health).toBe(health - 1);
        expect(adapter.getStatusTestingState()).toContain("Fear: 29s");
        expect(updateHud).toHaveBeenCalled();
    });
    test("repeat applications stack, invalid durations and resisted effects do not", () => {
        const { player, adapter } = setup();
        adapter.applyTestStatus("fear", 30);
        adapter.applyTestStatus("fear", 30);
        expect(player.fearRemainingMs).toBe(60000);
        expect(adapter.applyTestStatus("fear", -1)).toContain("1–60");
        expect(adapter.applyTestStatus("fear", 61)).toContain("1–60");
        expect(player.fearRemainingMs).toBe(60000);
        player.statusDefenses.poisonResistance = true;
        expect(adapter.applyTestStatus("poison", 30)).toContain("resisted");
        expect(player.poisonRemainingMs).toBe(0);
    });
    test("clearing effects resets damage ticks without healing or restoring stats", () => {
        const { player, adapter } = setup();
        for (const effect of TEST_STATUS_EFFECTS) adapter.applyTestStatus(effect.id, 30);
        player.hasteRemainingMs = 1000;
        player.fireOppositionRemainingMs = 1000;
        player.coldOppositionRemainingMs = 1000;
        player.applyOriginalCut(1);
        player.applyOriginalStatDrain("STR", () => 0);
        player.updateMonsterStatuses(500);
        const health = player.health, strength = player.currentStats.str;
        adapter.clearTestStatuses();
        expect(adapter.getStatusTestingState()).toBe("No active status effects.");
        expect(player.health).toBe(health);
        expect(player.currentStats.str).toBe(strength);
        adapter.applyTestStatus("poison", 30);
        player.updateMonsterStatuses(500);
        expect(player.health).toBe(health);
    });
    test("blindness transitions immediately refresh actual visibility", () => {
        const { adapter, updateVisibility, updateMonsterVisibility } = setup();
        adapter.applyTestStatus("blindness", 30);
        expect(updateVisibility.mock.calls.length).toBe(1);
        expect(updateMonsterVisibility.mock.calls.length).toBe(1);
        adapter.clearTestStatuses();
        expect(updateVisibility.mock.calls.length).toBe(2);
        expect(updateMonsterVisibility.mock.calls.length).toBe(2);
    });
});

// A small DOM double for the node-based Jest environment: exercise the actual
// toolkit's event handlers and hidden panel state without needing a browser.
class ElementDouble {
    children: ElementDouble[] = [];
    style = { cssText: "", display: "", opacity: "" };
    hidden = false;
    disabled = false;
    textContent = "";
    attributes: Record<string, string> = {};
    handlers: Record<string, () => void> = {};
    private storedValue = "";
    constructor(public readonly tag: string) {}
    get value(): string { return this.storedValue || (this.tag === "select" ? this.children[0]?.value ?? "" : ""); }
    set value(value: string) { this.storedValue = value; }
    get options(): ElementDouble[] { return this.children; }
    append(...children: ElementDouble[]): void { this.children.push(...children); }
    insertBefore(child: ElementDouble, before: ElementDouble): void { this.children.splice(this.children.indexOf(before), 0, child); }
    setAttribute(key: string, value: string): void { this.attributes[key] = value; }
    addEventListener(event: string, handler: () => void): void { this.handlers[event] = handler; }
    click(): void { if (!this.disabled) this.handlers.click?.(); }
    focus(): void {}
    remove(): void {}
    all(): ElementDouble[] { return [this, ...this.children.flatMap(child => child.all())]; }
}

test("tabs preserve the last selection and status controls use the real adapter", () => {
    const oldDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
    const body = new ElementDouble("body");
    Object.defineProperty(globalThis, "document", { configurable: true, value: {
        body, createElement: (tag: string) => new ElementDouble(tag), createTextNode: (text: string) => Object.assign(new ElementDouble("text"), { textContent: text })
    }});
    try {
        const { player, adapter } = setup();
        const toolkit = new DeveloperToolkit(() => 100, () => {}, () => {}, () => false, () => {}, () => 10, () => {},
            () => 1, () => {}, () => {}, () => {}, () => adapter.getTestableItems(), id => adapter.getItemTestingState(id),
            () => true, () => {}, () => 12345, () => {}, () => ({ x: 12, y: 34 }), {
                apply: (effect, seconds) => adapter.applyTestStatus(effect, seconds),
                clear: () => adapter.clearTestStatuses(), describe: () => adapter.getStatusTestingState()
            });
        const find = (text: string) => body.all().find(node => node.textContent === text)!;
        const panels = body.all().filter(node => node.attributes.role === "tabpanel");
        toolkit.toggle();
        expect(panels.map(panel => panel.hidden)).toEqual([false, true, true, true, true]);
        find("Status Effects").click();
        expect(panels.map(panel => panel.hidden)).toEqual([true, true, true, false, true]);
        find("Apply Poison").click();
        expect(player.poisonRemainingMs).toBe(30000);
        expect(find("Poison: 30s")).toBeDefined();
        toolkit.toggle(); toolkit.toggle();
        expect(find("Status Effects").attributes["aria-selected"]).toBe("true");
        expect(panels[3].hidden).toBe(false);
        expect(find("Player position: X: 12, Y: 34")).toBeDefined();
        find("Clear all status effects").click();
        expect(player.poisonRemainingMs).toBe(0);
        expect(find("No active status effects.")).toBeDefined();
        find("Items").click();
        expect(panels.map(panel => panel.hidden)).toEqual([true, true, false, true, true]);
        toolkit.destroy();
    } finally {
        if (oldDocument) Object.defineProperty(globalThis, "document", oldDocument);
        else Reflect.deleteProperty(globalThis, "document");
    }
});
