/** Explicit opt-in keeps the established baseline and regression suite unchanged. */
let enabled = false;
export function setOriginalMonsterMode(value: boolean): void { enabled = value; }
export function isOriginalMonsterMode(): boolean { return enabled; }
