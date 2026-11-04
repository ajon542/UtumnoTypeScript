/** Eight-direction grid adjacency: the attacker must be on a distinct neighbouring tile. */
export function chebyshevDistance(a: { x: number; y: number }, b: { x: number; y: number }): number {
    return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

export function isMeleeAdjacent(a: { x: number; y: number }, b: { x: number; y: number }): boolean {
    return chebyshevDistance(a, b) === 1;
}
