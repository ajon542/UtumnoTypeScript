export const TEST_STATUS_EFFECTS = [
    { id: "poison", label: "Poison" },
    { id: "fear", label: "Fear" },
    { id: "blindness", label: "Blindness" },
    { id: "confusion", label: "Confusion" },
    { id: "slowness", label: "Slowness" },
    { id: "paralysis", label: "Paralysis" }
] as const;

export type TestStatusEffect = typeof TEST_STATUS_EFFECTS[number]["id"];

export interface StatusTestingControls {
    apply(effect: TestStatusEffect, seconds: number): string;
    clear(): void;
    describe(): string;
}
