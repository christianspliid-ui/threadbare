/**
 * Sweep — try several values of one named constant and compare what a census reads.
 *
 *   node scripts/sweep.mjs --script scripts/census-loss-wear.ts \
 *     --set LOSS_WEAR_PER_LOSS=0.03,0.06,0.10,0.15 --seeds 42,99,7 -- --ticks 300 --bound 2
 *
 * For each value it bundles the census with that one `export const NAME = <number>`
 * rewritten at build time (the source files are never touched, and constants derived
 * from it follow), then runs one process per value and seed, `--jobs` at a time.
 * Everything after `--` goes to the census. Each run's output is kept under
 * `.cache/sweep/`, and the census's last line is printed per value and seed.
 *
 * The constant must be declared exactly once as `export const NAME = <number literal>`.
 */
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

const argv = process.argv.slice(2);
const split = argv.indexOf('--');
const own = split >= 0 ? argv.slice(0, split) : argv;
const passThrough = split >= 0 ? argv.slice(split + 1) : [];
const arg = (n) => { const i = own.indexOf(n); return i >= 0 ? own[i + 1] : undefined; };

const script = arg('--script');
const setArg = arg('--set');
const seeds = (arg('--seeds') ?? '42,99,7').split(',');
const jobs = Number(arg('--jobs') ?? Math.max(1, os.cpus().length));
if (!script || !setArg || !setArg.includes('=')) {
  console.error('usage: node scripts/sweep.mjs --script <census.ts> --set NAME=v1,v2,... [--seeds a,b] [--jobs n] -- <census args>');
  process.exit(2);
}
const [name, valueList] = setArg.split('=');
const values = valueList.split(',');
const outDir = path.join('.cache', 'sweep', `${name}-${Date.now()}`);
fs.mkdirSync(outDir, { recursive: true });

const DECL = new RegExp(`(export const ${name}(?:\\s*:\\s*number)?\\s*=\\s*)-?[0-9][0-9_.eE+-]*`);

async function bundle(value) {
  let hits = 0;
  const outfile = path.join(outDir, `bundle-${value}.mjs`);
  await build({
    entryPoints: [script], bundle: true, platform: 'node', format: 'esm', outfile, logLevel: 'error',
    external: ['fs', 'path'],
    plugins: [{
      name: 'override-constant',
      setup(b) {
        b.onLoad({ filter: /src[\\/].*\.tsx?$/ }, async (args) => {
          const text = await fs.promises.readFile(args.path, 'utf8');
          if (!DECL.test(text)) return undefined;
          hits++;
          return { contents: text.replace(DECL, `$1${value}`), loader: args.path.endsWith('x') ? 'tsx' : 'ts' };
        });
      },
    }],
  });
  if (hits !== 1) throw new Error(`${name} is declared as a number in ${hits} files; a sweep needs exactly one`);
  return outfile;
}

function run(bundlePath, value, seed) {
  return new Promise((resolve) => {
    const log = path.join(outDir, `${value}-seed${seed}.log`);
    const child = spawn(process.execPath, [bundlePath, '--seeds', seed, ...passThrough], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('close', (code) => {
      fs.writeFileSync(log, out);
      const last = out.trim().split('\n').pop() ?? '';
      resolve({ value, seed, code, last, log });
    });
  });
}

const started = Date.now();
const bundles = {};
for (const v of values) bundles[v] = await bundle(v);
const queue = values.flatMap((v) => seeds.map((s) => [v, s]));
const results = [];
await Promise.all(Array.from({ length: jobs }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const r = await run(bundles[next[0]], next[0], next[1]);
    results.push(r);
    console.error(`done ${name}=${r.value} seed ${r.seed} (${Math.round((Date.now() - started) / 1000)}s)`);
  }
}));
for (const v of values) {
  console.log(`\n${name} = ${v}`);
  for (const r of results.filter((x) => x.value === v).sort((a, b) => Number(a.seed) - Number(b.seed))) {
    console.log(`  seed ${r.seed}: ${r.code === 0 ? r.last : `FAILED (${r.log})`}`);
  }
}
fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify({ name, values, seeds, passThrough, results }, null, 2));
console.log(`\n${results.length} runs in ${Math.round((Date.now() - started) / 1000)}s. Logs: ${outDir}`);
