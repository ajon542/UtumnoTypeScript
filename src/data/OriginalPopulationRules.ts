/** AngbandPlus src/generate.cpp: MIN_M_ALLOC_LEVEL=14, randint(8), depth/3 clamped 2..10. */
export function originalMonsterAttempts(depth: number, rng: () => number = Math.random): number {
    const k = Math.max(2, Math.min(10, Math.floor(depth / 3)));
    return 14 + 1 + Math.floor(rng() * 8) + k;
}
/** AngbandPlus randnor(mean,3), approximated by Box-Muller normal for portable JS. */
export function originalObjectAttempts(mean: number, rng: () => number = Math.random): number {
    const u = Math.max(Number.MIN_VALUE, rng());
    const v = rng();
    return Math.max(0, Math.round(mean + 3 * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)));
}
