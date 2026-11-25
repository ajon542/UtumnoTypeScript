#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (mod, filename) => mod._compile(ts.transpileModule(
    fs.readFileSync(filename, 'utf8'), { fileName: filename, compilerOptions: {
        module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020,
    } }).outputText, filename);
const { getOriginalMonsterCoverage } = require('../src/data/OriginalMonsterCapabilities.ts');
const args = process.argv.slice(2);
const options = { depth: undefined, id: undefined, json: false };
for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--json') { options.json = true; continue; }
    if (arg === '--depth' || arg === '--id') {
        const raw = args[++i];
        if (!/^\d+$/.test(raw ?? '') || !Number.isSafeInteger(Number(raw))) throw new Error(`Invalid ${arg}: ${raw}`);
        options[arg.slice(2)] = Number(raw);
        continue;
    }
    throw new Error(`Unknown option ${arg}; use --depth N, --id N, or --json`);
}
const coverage = getOriginalMonsterCoverage();
const reports = coverage.reports.filter(r => (options.depth === undefined || r.nativeDepth === options.depth) && (options.id === undefined || r.sourceId === options.id));
if (options.id !== undefined && reports.length === 0) throw new Error(`No matching source race ${options.id}`);
if (options.json) {
    console.log(JSON.stringify({ ...coverage, reports }, null, 2));
} else {
    console.log(`Original catalogue: ${coverage.catalogueCount} (${coverage.dungeonCount} dungeon, ${coverage.townCount} town)`);
    console.log(`Active: ${coverage.activeCount}; maximum active native depth: ${coverage.maxActiveNativeDepth}`);
    console.log(`New review candidates through native depth ${coverage.reviewDepth}: ${coverage.reviewCandidateCount} (not automatically activated)`);
    const depths = [...new Set(reports.map(r => r.nativeDepth))].sort((a, b) => a - b);
    console.table(depths.map(depth => {
        const group = reports.filter(r => r.nativeDepth === depth);
        return { depth, imported: group.length, active: group.filter(r => r.active).length,
            reviewCandidates: group.filter(r => r.readyForActivationReview).length,
            inactiveBlocked: group.filter(r => !r.active && !r.readyForActivationReview).length };
    }));
    if (options.depth !== undefined || options.id !== undefined) {
        console.table(reports.map(r => ({ id: r.sourceId, name: r.name,
            status: r.active ? 'active' : r.readyForActivationReview ? 'review candidate' : 'blocked',
            blockers: r.blockers.join(', '), gaps: r.fidelityGaps.map(c => `${c.kind}:${c.token} (${c.status})`).join(', ') })));
    }
}
