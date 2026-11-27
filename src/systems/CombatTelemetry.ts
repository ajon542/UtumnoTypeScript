/** Optional structured observation only; no RNG calls or gameplay decisions. */
export type CombatEvent = { kind: string; [key: string]: unknown };
export type CombatObserver = (event: CombatEvent) => void;
export class CombatTelemetry {
    private time = 0;
    private events: Array<CombatEvent & { timeMs: number; sequence: number }> = [];
    private sequence = 0;
    private counts: Record<string, number> = {};
    private spells: Record<string, number> = {};
    private dealt = 0;
    private received = 0;
    private calculatedReceived = 0;
    private prevented = 0;
    public advance(ms: number): void { this.time += ms; }
    public readonly record: CombatObserver = event => {
        const key = event.kind;
        this.counts[key] = (this.counts[key] ?? 0) + 1;
        if (key === 'player-hit' || key === 'artifact-hit' || key === 'ranged-hit' || key === 'device-hit') this.dealt += Number(event.hpLost ?? 0);
        if (key === 'player-damage') {
            this.received += Number(event.hpLost ?? 0);
            this.calculatedReceived += Number(event.calculatedDamage ?? event.incoming ?? event.hpLost ?? 0);
            this.prevented += Number(event.damagePrevented ?? 0);
        }
        if (key === 'spell') { const spell = String(event.spell); this.spells[spell] = (this.spells[spell] ?? 0) + 1; }
        this.events.push({ ...event, timeMs: Math.round(this.time * 1000)/1000, sequence: ++this.sequence });
        // Keep aggregate totals exact while bounding memory for long test runs.
        if (this.events.length > 20000) this.events.splice(0, 1000);
    };
    public reset(): void { this.time = this.sequence = this.dealt = this.received = this.calculatedReceived = this.prevented = 0; this.events = []; this.counts = {}; this.spells = {}; }
    public summary() {
        const hits = this.counts['player-hit'] ?? 0, misses = this.counts['player-miss'] ?? 0;
        const enemyHits = this.counts['monster-hit'] ?? 0, enemyMisses = this.counts['monster-miss'] ?? 0;
        return { elapsedMs: Math.round(this.time*1000)/1000, events: this.sequence, omittedEvents: this.sequence-this.events.length,
            damageDealt: this.dealt, damageReceived: this.received, calculatedDamageReceived: this.calculatedReceived, damagePrevented: this.prevented, dealtPerSecond: this.time ? this.dealt*1000/this.time : 0,
            receivedPerSecond: this.time ? this.received*1000/this.time : 0,
            playerHits: hits, playerMisses: misses, playerHitRate: hits+misses ? hits/(hits+misses) : null,
            monsterHits: enemyHits, monsterMisses: enemyMisses, monsterHitRate: enemyHits+enemyMisses ? enemyHits/(enemyHits+enemyMisses) : null,
            counts: {...this.counts}, spells: {...this.spells} };
    }
    public export() { return { summary: this.summary(), events: this.events.slice() }; }
}
