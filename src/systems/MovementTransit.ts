/** An in-flight tile step retains a visible swept segment even after the
 * logical grid position is committed. Grid entities may not trade positions
 * or visually cross diagonal segments while both movement tweens run. */
export interface GridPosition { readonly x: number; readonly y: number; }
export interface GridTransit { readonly from: GridPosition; readonly to: GridPosition; }
const same = (a: GridPosition,b: GridPosition): boolean => a.x===b.x && a.y===b.y;

/** Only *proper interior* segment intersections matter here; shared
 * destinations / vacated sources are handled by ordinary tile occupancy.
 * For 8-neighbor single-cell steps, these are opposing diagonals across
 * the same unit square. */
export function crossesInTransit(a: GridTransit,b: GridTransit): boolean {
    const adx=a.to.x-a.from.x, ady=a.to.y-a.from.y;
    const bdx=b.to.x-b.from.x, bdy=b.to.y-b.from.y;
    const det=adx*bdy-ady*bdx;
    if (!det) return false;
    const ox=b.from.x-a.from.x, oy=b.from.y-a.from.y;
    const ta=(ox*bdy-oy*bdx)/det;
    const tb=(ox*ady-oy*adx)/det;
    return ta>0 && ta<1 && tb>0 && tb<1;
}

export function entersMovingOrigin(moving: GridTransit,destination: GridPosition): boolean {
    return same(moving.from,destination);
}


/** Minimum squared separation of two swept centre paths in tile coordinates.
 * Unlike a simple segment intersection this also catches the near-miss when
 * a diagonal move passes through the corner of an occupied neighbouring tile.
 * Gameplay coordinates are tile centres; no Pixi renderer dependency here.
 */
export function sweptDistanceSquared(a: GridTransit, b: GridTransit): number {
    const ax = a.to.x - a.from.x, ay = a.to.y - a.from.y;
    const bx = b.to.x - b.from.x, by = b.to.y - b.from.y;
    const ox = a.from.x - b.from.x, oy = a.from.y - b.from.y;
    const aa = ax * ax + ay * ay, bb = bx * bx + by * by;
    const ab = ax * bx + ay * by;
    const ao = ax * ox + ay * oy, bo = bx * ox + by * oy;
    const denom = aa * bb - ab * ab;
    let ta = denom > 1e-9 ? Math.max(0, Math.min(1, (ab * bo - bb * ao) / denom)) : 0;
    let tb = bb > 1e-9 ? Math.max(0, Math.min(1, (ab * ta + bo) / bb)) : 0;
    if (aa > 1e-9) ta = Math.max(0, Math.min(1, (ab * tb - ao) / aa));
    if (bb > 1e-9) tb = Math.max(0, Math.min(1, (ab * ta + bo) / bb));
    // Resolve a final segment-clamped closest pair (including parallel paths).
    if (aa > 1e-9) ta = Math.max(0, Math.min(1, (ab * tb - ao) / aa));
    const dx = ox + ax * ta - bx * tb;
    const dy = oy + ay * ta - by * tb;
    return dx * dx + dy * dy;
}

/** Character sprites can overlap as diagonals graze adjacent occupied tiles.
 * Tile-centre distance to a diagonal flank is sqrt(1/2) ~= .707, so .75
 * blocks that swept corner while still allowing ordinary 1-tile adjacency.
 * This is a movement-presentation clearance, not a change to melee range. */
export const MOVEMENT_VISUAL_CLEARANCE = 0.75;
export function visuallyCrosses(a: GridTransit, b: GridTransit): boolean {
    return sweptDistanceSquared(a, b) < MOVEMENT_VISUAL_CLEARANCE ** 2 - 1e-8;
}
