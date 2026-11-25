import { ORIGINAL_MONSTER_CATALOG, ORIGINAL_MONSTER_BY_ID, OriginalMonsterRace } from './OriginalMonsterCatalog';
import { MONSTER_DEFINITIONS } from './MonsterConfig';

/** Adapter presence is not a claim of exact source fidelity. Metadata may be
 * consumed by future rendering, detection, slays and summoning systems. */
export type CapabilityStatus = 'adapter' | 'partial' | 'missing' | 'metadata' | 'unknown';
export type CapabilityKind = 'spell' | 'effect' | 'method' | 'flag';
export interface Capability {
    readonly kind: CapabilityKind;
    readonly token: string;
    readonly status: CapabilityStatus;
    readonly blocksActivation: boolean;
}
type Registry = ReadonlyMap<string, Capability>;

function registry(kind: CapabilityKind, groups: readonly (readonly [CapabilityStatus, boolean, string])[]): Registry {
    const result = new Map<string, Capability>();
    for (const [status, blocksActivation, tokens] of groups) {
        for (const token of tokens.split(/\s+/).filter(Boolean)) {
            if (result.has(token)) throw new Error(`Duplicate ${kind} capability: ${token}`);
            result.set(token, { kind, token, status, blocksActivation });
        }
    }
    return result;
}

/** Explicit baseline M2.39.48e5. Keep these tables in sync with real handlers.
 * Hard blockers prevent new activation review. Non-blocking gaps are known
 * limitations of the current game (e.g. no door or player magic system).
 * They remain visible and must not be mistaken for implemented features. */
export const ORIGINAL_MONSTER_CAPABILITIES: Readonly<Record<CapabilityKind, Registry>> = {
    spell: registry('spell', [
        ['adapter', false, 'ARROW_2 MISSILE CAUSE_1 SCARE BLIND CONF HEAL BLINK SHRIEK DRAIN_MANA'],
        ['partial', false, 'ARROW_1 BO_COLD BA_POIS BR_ACID BR_ELEC BR_FIRE BR_COLD BR_POIS BR_LITE BR_DARK TPORT TELE_TO SLOW TRAPS DARKNESS'],
        ['missing', true, 'ARROW_3 ARROW_4 BA_ACID BA_COLD BA_DARK BA_ELEC BA_FIRE BA_MANA BA_NETH BA_WATE BO_ACID BO_ELEC BO_FIRE BO_ICEE BO_MANA BO_NETH BO_PLAS BO_WATE BRAIN_SMASH BR_CHAO BR_CONF BR_DISE BR_GRAV BR_INER BR_NETH BR_NEXU BR_PLAS BR_SHAR BR_SOUN BR_TIME BR_WALL CAUSE_2 CAUSE_3 CAUSE_4 FORGET HASTE HOLD MIND_BLAST S_ANGEL S_ANT S_DEMON S_DRAGON S_HI_DRAGON S_HI_UNDEAD S_HOUND S_HYDRA S_MONSTER S_MONSTERS S_SPIDER S_UNDEAD S_UNIQUE S_WRAITH TELE_AWAY TELE_LEVEL '],
    ]),
    effect: registry('effect', [
        ['adapter', false, 'HURT BLIND CONFUSE TERRIFY LOSE_STR LOSE_DEX LOSE_CON LOSE_INT LOSE_WIS LOSE_CHR'],
        ['partial', false, 'ACID ELEC FIRE COLD POISON PARALYZE EAT_GOLD EAT_FOOD EAT_ITEM UN_BONUS'],
        ['missing', true, 'EXP_10 EXP_20 EXP_40 EXP_80 UN_POWER SHATTER LOSE_ALL'],
    ]),
    method: registry('method', [
        ['partial', false, 'BITE BUTT CLAW CRAWL CRUSH ENGULF GAZE HIT KICK SPIT SPORE STING TOUCH WAIL'],
        ['missing', true, 'BEG DROOL MOAN'],
    ]),
    flag: registry('flag', [
        ['adapter', false, 'UNIQUE FORCE_MAXHP NEVER_MOVE RAND_25 RAND_50 DROP_1D2 DROP_2D2 DROP_3D2 DROP_4D2 DROP_60 DROP_90 ONLY_GOLD ONLY_ITEM FRIENDS'],
        ['partial', false, 'FORCE_SLEEP NEVER_BLOW INVISIBLE PASS_WALL'],
        ['missing', true, 'ESCORT ESCORTS MULTIPLY KILL_WALL FORCE_DEPTH QUESTOR DROP_GOOD DROP_GREAT DROP_CHOSEN REGENERATE POWERFUL SMART'],
        ['missing', false, 'OPEN_DOOR BASH_DOOR MOVE_BODY KILL_BODY TAKE_ITEM KILL_ITEM IM_ACID IM_COLD IM_ELEC IM_FIRE IM_POIS RES_MAGIC RES_PLASMA RES_WATER HURT_COLD HURT_FIRE HURT_LITE HURT_ROCK NO_CONF NO_FEAR NO_SLEEP STUPID COLD_BLOOD EMPTY_MIND WEIRD_MIND'],
        ['metadata', false, 'ANIMAL DEMON DRAGON EVIL GIANT ORC TROLL UNDEAD MALE FEMALE ATTR_CLEAR ATTR_MULTI CHAR_CLEAR'],
    ]),
};

/** Unrecognized tokens always fail closed, including future additions. */
export function getMonsterCapability(kind: CapabilityKind, token: string): Capability {
    return ORIGINAL_MONSTER_CAPABILITIES[kind].get(token) ?? { kind, token, status: 'unknown', blocksActivation: true };
}

export interface MonsterCapabilityReport {
    readonly sourceId: number;
    readonly name: string;
    readonly nativeDepth: number;
    readonly active: boolean;
    /** A review candidate, never automatic permission to spawn. */
    readonly readyForActivationReview: boolean;
    readonly blockers: readonly string[];
    readonly fidelityGaps: readonly Capability[];
}

// Derive actual activation from the existing roster, not source ID or native depth.
const activeIds = new Set(Object.values(MONSTER_DEFINITIONS).map(def => def.originalId));

export function assessOriginalMonsterRace(race: OriginalMonsterRace, maxReviewDepth = 10): MonsterCapabilityReport {
    const requirements = new Map<string, Capability>();
    const add = (kind: CapabilityKind, token: string) => {
        requirements.set(`${kind}:${token}`, getMonsterCapability(kind, token));
    };
    for (const spell of race.spells) add('spell', spell);
    for (const blow of race.blows) {
        add('method', blow.method);
        if (blow.effect !== null) add('effect', blow.effect);
    }
    for (const flag of race.flags) add('flag', flag);
    const capabilities = [...requirements.values()];
    const blockers = capabilities.filter(c => c.blocksActivation).map(c => `${c.kind}:${c.token}`);
    if (race.nativeDepth === 0) blockers.push('scope:town');
    if (race.nativeDepth > maxReviewDepth) blockers.push('scope:depth');
    const active = activeIds.has(race.id);
    return {
        sourceId: race.id, name: race.name, nativeDepth: race.nativeDepth, active,
        readyForActivationReview: !active && blockers.length === 0,
        blockers,
        fidelityGaps: capabilities.filter(c => c.status !== 'adapter' && c.status !== 'metadata'),
    };
}

export function getOriginalMonsterReport(sourceId: number, maxReviewDepth = 10): MonsterCapabilityReport {
    const race = ORIGINAL_MONSTER_BY_ID.get(sourceId);
    if (!race) throw new Error(`Unknown original monster source ID: ${sourceId}`);
    return assessOriginalMonsterRace(race, maxReviewDepth);
}

export function getOriginalMonsterCoverage(maxReviewDepth = 10) {
    const reports = ORIGINAL_MONSTER_CATALOG.map(race => assessOriginalMonsterRace(race, maxReviewDepth));
    const active = reports.filter(r => r.active);
    return {
        catalogueCount: reports.length,
        dungeonCount: reports.filter(r => r.nativeDepth > 0).length,
        townCount: reports.filter(r => r.nativeDepth === 0).length,
        activeCount: active.length,
        maxActiveNativeDepth: Math.max(0, ...active.map(r => r.nativeDepth)),
        reviewDepth: maxReviewDepth,
        reviewCandidateCount: reports.filter(r => r.readyForActivationReview).length,
        reports,
    };
}
