const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const MAX_SEED = 4294967295;
const MAX_DEPTH = 1000;
const MAX_LEVELS = 1000000;
const USAGE = `Usage: npm run simulate:levels -- --seeds <list> --depths <list> [--out <file>] [--pretty]

  --seeds   comma-separated unsigned 32-bit integers or ranges, e.g. 12345,99999 or 1-500
  --depths  comma-separated dungeon depths (>= 1) or ranges, e.g. 1,10,11 or 1-50
  --out     output JSON file (default: simulation-results/levels.json)
  --pretty  indent the JSON output`;

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) throw new Error(`Unexpected argument: ${token}`);
    const eq = token.indexOf('=');
    if (eq >= 0) { args[token.slice(2, eq)] = token.slice(eq + 1); continue; }
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) args[key] = true;
    else { args[key] = next; i++; }
  }
  return args;
}

function parseIntegerList(name, value, min, max) {
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`Missing --${name}: comma-separated integers required`);
  const result = [];
  for (const part of value.split(',').map(entry => entry.trim())) {
    const range = /^(\d+)-(\d+)$/.exec(part);
    if (range) {
      const start = Number(range[1]), end = Number(range[2]);
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start < min || end > max)
        throw new Error(`Invalid --${name} range: ${part} (allowed ${min}..${max})`);
      if (result.length + end - start + 1 > MAX_LEVELS) throw new Error(`--${name} is too large`);
      for (let n = start; n <= end; n++) result.push(n);
      continue;
    }
    if (!/^\d+$/.test(part)) throw new Error(`Invalid --${name} value: "${part}"`);
    const n = Number(part);
    if (!Number.isSafeInteger(n) || n < min || n > max) throw new Error(`Invalid --${name} value: ${part} (allowed ${min}..${max})`);
    result.push(n);
  }
  if (new Set(result).size !== result.length) throw new Error(`Duplicate values in --${name}`);
  return result;
}

function main() {
  const root = path.resolve(__dirname, '..');
  const args = parseArgs(process.argv.slice(2));
  if (args.help) { console.log(USAGE); return; }
  const known = new Set(['seeds', 'depths', 'out', 'pretty', 'help']);
  for (const key of Object.keys(args)) if (!known.has(key)) throw new Error(`Unknown option: --${key}`);
  const seeds = parseIntegerList('seeds', args.seeds, 0, MAX_SEED);
  const depths = parseIntegerList('depths', args.depths, 1, MAX_DEPTH);
  if (seeds.length * depths.length > MAX_LEVELS) throw new Error(`Too many levels requested (max ${MAX_LEVELS})`);
  if (args.out === true) throw new Error('Missing value for --out');
  const out = path.resolve(process.cwd(), args.out || path.join(root, 'simulation-results', 'levels.json'));

  const priorTs = require.extensions['.ts'];
  require.extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText, file);
  const originalLog = console.log;
  const total = seeds.length * depths.length;
  const started = Date.now();
  const levels = [];
  try {
    const { generateLevelExport } = require(path.join(root, 'src', 'debug', 'LevelExport.ts'));
    console.log = () => {};
    let completed = 0, lastPct = -1;
    for (const seed of seeds) {
      for (const depth of depths) {
        levels.push(generateLevelExport(depth, seed));
        completed++;
        const pct = Math.floor(completed / total * 100);
        if (pct !== lastPct && process.stderr.isTTY) {
          lastPct = pct;
          process.stderr.write(`\rGenerating levels ${String(pct).padStart(3)}% (${completed}/${total})`);
        }
      }
    }
    if (process.stderr.isTTY) process.stderr.write('\n');
  } finally {
    console.log = originalLog;
    require.extensions['.ts'] = priorTs;
  }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ levels }, null, args.pretty ? 2 : undefined) + '\n');
  console.log(`Exported ${levels.length} level(s) [original monsters, seeds=${seeds.length}, depths=${depths.length}] to ${out} in ${Date.now() - started}ms`);
}

try {
  main();
} catch (error) {
  console.error(`simulate:levels failed: ${error.message}\n\n${USAGE}`);
  process.exitCode = 1;
}
