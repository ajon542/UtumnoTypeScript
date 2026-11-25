import { MonsterType, MONSTER_DEFINITIONS } from "./MonsterConfig";
import { Monster } from "../entities/Monster";

/** One instance per dungeon run (owned by MonsterSpawner), never process-global.
 * Unslain uniques may return on a subsequently generated level; slain ones cannot.
 * Source monster.cpp tracks cur_num/max_num and permanently reduces max_num on death.
 */
export class OriginalUniqueRegistry {
    private readonly slain = new Set<number>();
    private readonly present = new Set<number>();

    /** A new run clears previous unique deaths and present-instance tracking. */
    public reset(): void { this.slain.clear(); this.present.clear(); }

    /** Invoked when a new level replaces the previous level, NOT on every spawn roll. */
    public beginLevel(): void { this.present.clear(); }

    public canSpawn(type: MonsterType, ignoreSlain = false): boolean {
        const def = MONSTER_DEFINITIONS[type];
        const id = def.originalId;
        if (id === undefined || !def.originalFlags?.includes("UNIQUE")) return true;
        return (ignoreSlain || !this.slain.has(id)) && !this.present.has(id);
    }

    /** Attach the death notification to the monster itself, so browser and
     * simulation kills use the same lifecycle without a global singleton. */
    public track(monster: Monster, ignoreSlain = false): void {
        const def = MONSTER_DEFINITIONS[monster.type];
        const id = def.originalId;
        if (id === undefined || !def.originalFlags?.includes("UNIQUE")) return;
        if (!this.canSpawn(monster.type, ignoreSlain)) throw new Error(`Duplicate unique: ${def.name}`);
        this.present.add(id);
        monster.onOriginalDeath = () => { this.slain.add(id); this.present.delete(id); };
    }

    public isSlain(originalId: number): boolean { return this.slain.has(originalId); }
}
