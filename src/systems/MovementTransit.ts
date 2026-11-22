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
