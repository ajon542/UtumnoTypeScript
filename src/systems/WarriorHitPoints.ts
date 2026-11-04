/** Human Warrior HP progression from AngbandPlus 6f7afcf, src/birth.cpp:get_extra.
 * Race hit die 10 + Warrior class hit die 9 = 19. The original pre-rolls
 * 49 gains and rejects sequences outside its level-50 total-HP bounds.
 * RNG is injected to preserve deterministic headless simulation runs.
 */
export const WARRIOR_HIT_DIE = 19;
export const WARRIOR_MAX_LEVEL = 50;
export function rollWarriorHitPoints(random: () => number = Math.random): readonly number[] {
    const min = Math.floor(WARRIOR_MAX_LEVEL * (WARRIOR_HIT_DIE - 1) * 3 / 8) + WARRIOR_MAX_LEVEL;
    const max = Math.floor(WARRIOR_MAX_LEVEL * (WARRIOR_HIT_DIE - 1) * 5 / 8) + WARRIOR_MAX_LEVEL;
    // Rejection sampling is unchanged for normal RNGs; fail explicitly rather than
    // hang forever if an injected/mock RNG can never satisfy the bounds.
    for (let attempt = 0; attempt < 10000; attempt++) {
        const hp = [WARRIOR_HIT_DIE];
        for (let i = 1; i < WARRIOR_MAX_LEVEL; i++) {
            hp.push(hp[i - 1] + 1 + Math.floor(random() * WARRIOR_HIT_DIE));
        }
        const final = hp[hp.length - 1];
        if (final >= min && final <= max) return hp;
    }
    throw new Error("Unable to generate a valid Human Warrior HP progression after 10000 attempts; check the RNG.");
}
