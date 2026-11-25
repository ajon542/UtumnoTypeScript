#!/usr/bin/env node
'use strict';
if (require.main === module) require('./validation/console-status.cjs').installValidationConsole(__filename);
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
require.extensions['.ts'] = (mod, filename) => mod._compile(ts.transpileModule(
    fs.readFileSync(filename, 'utf8'), { fileName: filename, compilerOptions: {
        module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020,
    } }).outputText, filename);
const { ORIGINAL_MONSTER_CATALOG: races, ORIGINAL_MONSTER_BY_ID: byId, ORIGINAL_MONSTER_SOURCE_SHA256 } = require('../src/data/OriginalMonsterCatalog.ts');
const { ORIGINAL_EARLY_RACES } = require('../src/data/OriginalEarlyMonsterCatalog.ts');
const { MONSTER_DEFINITIONS } = require('../src/data/MonsterConfig.ts');
const { assessOriginalMonsterRace, getOriginalMonsterCoverage, getOriginalMonsterReport, getMonsterCapability } = require('../src/data/OriginalMonsterCapabilities.ts');
const index = JSON.parse(fs.readFileSync(path.join(__dirname, '../docs/reference/Utumno-full-monster-audit-index.json'), 'utf8'));
const sorted = xs => [...new Set(xs)].sort();
const dice = str => str.split('d').map(Number);
assert.equal(races.length, 512);
assert.equal(byId.size, 512);
assert.equal(races.filter(r => r.nativeDepth === 0).length, 14);
assert.equal(races.filter(r => r.nativeDepth > 0).length, 498);
assert.equal(races.filter(r => r.nativeDepth > 0 && r.flags.includes('UNIQUE')).length, 96);
assert.equal(byId.has(0), false);
assert.equal(index.metadata.source_sha256, ORIGINAL_MONSTER_SOURCE_SHA256);
assert.equal(index.races.length, races.length);
assert.equal(new Set(index.races.map(r => r.source_id)).size, races.length);
for (const source of index.races) {
    const race = byId.get(source.source_id);
    assert(race, `Missing source ID ${source.source_id}`);
    for (const [local, original] of Object.entries({ name: 'name', nativeDepth: 'native_depth', rarity: 'rarity', experience: 'experience', speed: 'speed', awareness: 'awareness', armorClass: 'armor_class', sleep: 'sleep', spellFrequency: 'spell_frequency_denominator', sourceTypes: 'source_type' })) {
        assert.deepEqual(race[local], source[original], `Source ID ${race.id} ${local}`);
    }
    assert.deepEqual(race.hpDice, dice(source.hp_dice));
    assert.deepEqual(sorted(race.flags), sorted(source.flags));
    assert.deepEqual(sorted(race.spells), sorted(source.spells));
    assert.deepEqual(race.blows, source.blows.map(raw => {
        const [method, effect = null, damage = '0d0'] = raw.split(':');
        return { method, effect, dice: dice(damage) };
    }));
    assert.equal(race.spells.length > 0, race.spellFrequency > 0);
}
console.log('PASS all 512 source IDs and catalogue statistics match the retained audit index');
for (const old of Object.values(ORIGINAL_EARLY_RACES)) {
    const race = byId.get(old.id);
    for (const key of Object.keys(old)) assert.deepEqual(race[key], old[key], `Early source ID ${old.id} ${key}`);
}
const live = Object.values(MONSTER_DEFINITIONS).map(def => def.originalId);
assert.equal(live.length, 118);
assert.deepEqual([...live].sort((a,b) => a-b), races.filter(r => r.nativeDepth > 0 && r.nativeDepth <= 10).map(r => r.id).sort((a,b) => a-b));
console.log('PASS all 118 active races and early source definitions preserved');
for (const [id, depth] of [[473,50],[528,80],[542,99],[543,100]]) {
    assert.equal(byId.get(id).nativeDepth, depth);
    assert(byId.get(id).flags.includes('QUESTOR'));
    assert(byId.get(id).flags.includes('UNIQUE'));
    assert.equal(getOriginalMonsterReport(id).active, false);
    assert(getOriginalMonsterReport(id, 100).blockers.includes('flag:QUESTOR'));
}
assert.deepEqual(byId.get(543).hpDice, [200,100]);
assert(races.filter(r => r.name === 'novice warrior').length > 1);
console.log('PASS four quest bosses, original boss dice and duplicate-name source IDs');
const coverage = getOriginalMonsterCoverage();
assert.equal(coverage.activeCount, 118);
assert.equal(coverage.maxActiveNativeDepth, 10);
assert.equal(coverage.reviewCandidateCount, 0);
assert.equal(coverage.reports.filter(r => r.active && r.readyForActivationReview).length, 0);
for (const report of coverage.reports) {
    assert.equal(report.active, live.includes(report.sourceId));
    assert(!report.fidelityGaps.some(c => c.status === 'unknown'), `Unclassified token for ${report.sourceId}`);
    if (report.readyForActivationReview) assert.equal(report.blockers.length, 0);
}
assert(getOriginalMonsterReport(90).active);
assert.equal(getMonsterCapability('spell', 'ARROW_1').status, 'partial');
const brodda = races.find(r => r.name === 'Brodda, the Easterling');
assert(getOriginalMonsterReport(brodda.id).active);
assert.equal(getMonsterCapability('flag', 'DROP_GOOD').status, 'partial');
assert(!coverage.reports.some(r => r.nativeDepth > 0 && r.nativeDepth <= 10 && r.blockers.length));
console.log('PASS explicit capability classifications, review gates and existing fidelity gaps');
for (const kind of ['spell', 'effect', 'method', 'flag']) {
    assert.equal(getMonsterCapability(kind, 'FUTURE_UNKNOWN').status, 'unknown');
    assert.equal(getMonsterCapability(kind, 'FUTURE_UNKNOWN').blocksActivation, true);
}
const candidate = byId.get(84);
assert(assessOriginalMonsterRace(candidate).active);
assert.equal(assessOriginalMonsterRace(candidate).blockers.length, 0);
for (const patch of [
    { spells: ['FUTURE_UNKNOWN'] }, { flags: [...candidate.flags, 'FUTURE_UNKNOWN'] },
    { blows: [{ method: 'FUTURE_UNKNOWN', effect: null, dice: [0,0] }] },
    { blows: [{ method: 'HIT', effect: 'FUTURE_UNKNOWN', dice: [1,1] }] },
]) assert(assessOriginalMonsterRace({ ...candidate, ...patch }).blockers.length > 0);
assert(assessOriginalMonsterRace(candidate, 5).blockers.includes("scope:depth"));
assert(coverage.reports.filter(r => r.nativeDepth === 0).every(r => r.blockers.includes('scope:town')));
assert.throws(() => getOriginalMonsterReport(-1));
console.log('PASS fail-closed unknown tokens, town/depth boundaries and unknown source IDs');
