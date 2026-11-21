#!/usr/bin/env node
/** Read-only comparison: existing M2.39.36 selection vs M2.39.37's
 * source-derived get_mon_num rerolls, restricted to the currently imported roster.
 */
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../src/data/MonsterConfig.ts'), 'utf8');
const rows = [...source.matchAll(/name:\s*'([^']+)',\s*originalId:\s*(\d+),\s*originalDepth:\s*(\d+),[^\n]*?originalRarity:\s*(\d+),\s*originalArmorClass:\s*(\d+)/g)]
  .map(m => ({ name: m[1], id: +m[2], depth: +m[3], rarity: +m[4], ac: +m[5] }));
if (rows.length < 12) throw new Error('Imported original monster definitions have changed; update this report parser');

// For original rarity 1, a depth-prioritizing best-of-N draw's CDF is F(level)^N.
// Source picks best of 1 (40%), 2 (50%) or 3 (10%), after possible deeper boosts.
function probabilityAtDepth(rows, nativeLevel, eligibleLevel) {
  const eligible = rows.filter(r => r.depth <= eligibleLevel && r.depth > 0);
  const less = eligible.filter(r => r.depth < nativeLevel).length / eligible.length;
  const upto = eligible.filter(r => r.depth <= nativeLevel).length / eligible.length;
  return 0.4 * (upto-less) + 0.5 * (upto**2-less**2) + 0.1 * (upto**3-less**3);
}
function print(depth) {
  const eligible = rows.filter(r=>r.depth<=depth);
  const totalOld=eligible.reduce((s,r)=>s+1/(r.rarity*(1+(depth-r.depth)**2/16)),0);
  console.log(`\nDEPTH ${depth} — ${eligible.length} imported races; not the full original roster`);
  console.log('  Race                    Original data                 M2.39.36    M2.39.37*');
  for (const r of eligible) {
    const old=1/(r.rarity*(1+(depth-r.depth)**2/16))/totalOld;
    const current=probabilityAtDepth(rows,r.depth,depth)/eligible.filter(x=>x.depth===r.depth).length;
    console.log(`  ${r.name.padEnd(23)} origID=${String(r.id).padStart(2)} AC=${String(r.ac).padStart(2)} rarity=${r.rarity}    ${(old*100).toFixed(2).padStart(6)}%      ${(current*100).toFixed(2).padStart(6)}%`);
  }
}
console.log('All 10 imported native depth-1 races have original rarity=1; Large Brown Snake is not a rare-weighted race in this original source.');
console.log('M2.39.37 uses original 40% one / 50% best-of-two / 10% best-of-three allocation rerolls.');
console.log('*M2.39.37 columns assume no 1-in-50 nasty-level boost; boost can introduce depth-2 races on depth 1.');
console.log('Original monster population can also differ due to other generation paths; this is per-race selection, not encounter frequency.');
print(1); print(2);
