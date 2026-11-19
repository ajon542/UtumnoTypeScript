/** Static town weathering textures. Keep these in the shared Pixi Assets cache:
 * DungeonRenderer creates sprites with Assets.get(path), which requires preload.
 * Unlike per-level lighting textures, these assets are NOT owned by a level.
 */
export const TOWN_PATH_WEAR_TEXTURES: readonly string[] = Object.freeze(
    Array.from({ length: 64 }, (_, i) => `assets/town/path-wear-${i}.png`)
);
