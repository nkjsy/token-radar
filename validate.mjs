// Local gate check for the Token Radar entry: mirrors the seven gate checks from the bounty
// requirements, plus the agreement checks the judge cares about (the page's own farm plans and
// implied values must equal board.json's). Run after main.ts:
//
//   node validate.mjs --output /tmp/radar-out --input <kit>/input
//
// Exits 0 only when every check passes.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-board.ts';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const OUT = opt('--output', '/tmp/radar-out');
const IN = opt('--input', '/tmp/radar-out');
const fails = [];
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) fails.push(name);
};

const snapshot = JSON.parse(readFileSync(join(IN, 'snapshot.json'), 'utf8'));
const snapSlugs = new Set(snapshot.protocols.map((p) => p.slug));
const boardRaw = JSON.parse(readFileSync(join(OUT, 'board.json'), 'utf8'));
const board = { rows: Array.isArray(boardRaw) ? boardRaw : boardRaw.rows };
const dossier = readFileSync(join(OUT, 'dossier.json'));

// 1. dashboard_files
const dashFiles = [];
(function walk(dir, rel) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) walk(join(dir, e.name), p);
    else dashFiles.push(p);
  }
})(join(OUT, 'dashboard'), '');
const dashBytes = dashFiles.reduce((n, f) => n + statSync(join(OUT, 'dashboard', f)).size, 0);
check('dashboard_files: index.html + css + js present', dashFiles.includes('index.html') && dashFiles.some((f) => f.endsWith('.css')) && dashFiles.some((f) => f.endsWith('.js')), `${dashFiles.length} files`);
check('dashboard_files: <=400 files, <=4MiB', dashFiles.length <= 400 && dashBytes <= 4 * 1024 * 1024, `${dashFiles.length} files, ${dashBytes} bytes`);
let badUrl = null;
for (const f of dashFiles) {
  const text = readFileSync(join(OUT, 'dashboard', f), 'utf8');
  if (f.endsWith('.html') && /https?:\/\/[^"'\s>]+/.test(text)) badUrl = `${f} has an http(s) URL`;
  if (f.endsWith('.css') && /https?:\/\//.test(text)) badUrl = `${f} has an http(s) URL`;
  if (f.endsWith('.js') && /(import|export\s+[^;]*from|require\(|import\()\s*['"]https?:\/\//.test(text)) badUrl = `${f} imports an http(s) URL`;
}
check('dashboard_files: no http(s) in attributes, CSS or JS imports', badUrl === null, badUrl ?? '');
check('dashboard source fits the 64KiB dossier text', dashBytes <= 60000, `${dashBytes} bytes`);

// 2. board_file
const boardBytes = statSync(join(OUT, 'board.json')).size;
check('board_file: rows array, 100-4000 rows, <=8MiB', Array.isArray(board.rows) && board.rows.length >= 100 && board.rows.length <= 4000 && boardBytes <= 8 * 1024 * 1024, `${board.rows.length} rows, ${boardBytes} bytes`);
let rowBad = null;
const seenSlugs = new Set();
for (const r of board.rows) {
  if (!snapSlugs.has(r.slug)) { rowBad = `${r.slug} is not in the snapshot`; break; }
  if (seenSlugs.has(r.slug)) { rowBad = `${r.slug} appears twice`; break; }
  seenSlugs.add(r.slug);
  if (typeof r.slug !== 'string' || r.slug.length < 1 || r.slug.length > 128 || /\s/.test(r.slug)) { rowBad = `${r.slug} is not a valid slug`; break; }
  if (typeof r.name !== 'string' || r.name.length === 0) { rowBad = `${r.slug} has an empty name`; break; }
  if (!Number.isSafeInteger(r.rank) || r.rank <= 0) { rowBad = `${r.slug} has rank ${r.rank}`; break; }
  if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0 || r.implied_value_usd > 1e14) { rowBad = `${r.slug} has implied ${r.implied_value_usd}`; break; }
  if (!Array.isArray(r.farm_steps) || r.farm_steps.length < 3 || r.farm_steps.length > 12) { rowBad = `${r.slug} has ${r.farm_steps?.length} farm steps`; break; }
  for (const s of r.farm_steps) if (typeof s !== 'string' || s.trim().length < 20 || s.trim().length > 600) { rowBad = `${r.slug} has a farm step of ${s?.trim().length} chars once trimmed`; break; }
  if (rowBad) break;
}
check('board_file: every row valid (slug, name, rank, implied, farm steps)', rowBad === null, rowBad ?? '');

// 3. sorted_by_value
const byRank = [...board.rows].sort((a, b) => a.rank - b.rank);
const ranks = byRank.map((r) => r.rank);
let sortedBad = null;
for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) { sortedBad = `rank ${i + 1} is ${ranks[i]}`; break; }
if (!sortedBad) for (let i = 1; i < byRank.length; i++) if (byRank[i].implied_value_usd > byRank[i - 1].implied_value_usd) { sortedBad = `rank ${i + 1} outranks rank ${i}`; break; }
if (!sortedBad && byRank[0].implied_value_usd === byRank[byRank.length - 1].implied_value_usd) sortedBad = 'all rows share one implied value';
check('sorted_by_value: ranks 1..N, implied non-increasing, not all equal', sortedBad === null, sortedBad ?? `${byRank[0].implied_value_usd} down to ${byRank[byRank.length - 1].implied_value_usd}`);

// 4. coverage
const have = new Set(board.rows.map((r) => r.slug));
const missing = snapshot.watchlist.filter((s) => !have.has(s));
check('coverage: every watchlist slug present', missing.length === 0, missing.length ? `missing ${missing.slice(0, 3).join(', ')}` : `${snapshot.watchlist.length}/${snapshot.watchlist.length}`);

// 5. screenshots
const shots = readdirSync(join(OUT, 'screenshots')).filter((f) => !f.startsWith('.')).sort();
let shotBad = null;
for (const f of shots) {
  const b = readFileSync(join(OUT, 'screenshots', f));
  if (b.length > 512 * 1024) { shotBad = `${f} is ${b.length} bytes`; break; }
  const isPng = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const isJpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (!isPng && !isJpeg) { shotBad = `${f} is neither PNG nor JPEG`; break; }
  if (isPng) {
    const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
    const long = Math.max(w, h), short = Math.min(w, h);
    if (long > 1440 || short < 800) { shotBad = `${f} is ${w}x${h}`; break; }
  }
}
check('screenshots: 3-4 images, whole PNG/JPEG, <=512KiB, long<=1440, short>=800', shots.length >= 3 && shots.length <= 4 && shotBad === null, shotBad ?? shots.join(', '));

// 6. dossier_matches
const rebuilt = buildDossier(OUT, {
  text_max_bytes: 65536,
  screenshots: { max: 4, max_bytes: 512 * 1024 },
  dashboard: { max_files: 400, max_bytes: 4 * 1024 * 1024 },
});
check('dossier_matches: dossier.json is byte-for-byte the rebuild', Buffer.compare(dossier, Buffer.from(rebuilt)) === 0, `${dossier.length} bytes`);
check('dossier: <=1.5MiB', dossier.length <= 1.5 * 1024 * 1024, `${dossier.length} bytes`);
const dossierText = JSON.parse(dossier.toString('utf8')).text;
check('dossier text: whole dashboard source shown (no cut)', !dossierText.includes('[Cut at'), '');

// 7. page agreement: the dashboard's own farm plans and implied values must equal board.json's.
// The page's farm generator and implied formula are read from dashboard/app.js and run in a
// sandbox with a fake document/window, so the check exercises the shipped code, not a copy.
const appJs = readFileSync(join(OUT, 'dashboard', 'app.js'), 'utf8');
const dataJs = readFileSync(join(OUT, 'data.js'), 'utf8');
const sandbox = { URLSearchParams, window: {}, document: { getElementById: () => ({ addEventListener: () => {}, setAttribute: () => {}, style: {} }), querySelector: () => ({ addEventListener: () => {}, children: [{}, {}, {}, {}, {}, {}], textContent: '' }), querySelectorAll: () => [], addEventListener: () => {}, body: { style: {} } }, location: { hash: '' }, history: { replaceState: () => {} } };
sandbox.window = sandbox;
const vm = await import('node:vm');
const ctx = vm.createContext(sandbox);
try {
  vm.runInContext(dataJs, ctx);
  // app.js calls render functions at the end; the stub document absorbs them.
  vm.runInContext(appJs, ctx);
  const pageRows = ctx.window.RADAR.rows;
  let agreeBad = null;
  for (const br of board.rows) {
    const pr = pageRows.find((r) => r.slug === br.slug);
    if (!pr) { agreeBad = `${br.slug} missing from data.js`; break; }
    const steps = ctx.farmSteps(pr);
    if (JSON.stringify(steps) !== JSON.stringify(br.farm_steps)) { agreeBad = `${br.slug} farm steps differ between app.js and board.json`; break; }
    const implied = ctx.impliedFor(pr, ctx.window.RADAR.model.growth_weight, ctx.window.RADAR.model.maturity_floor);
    if (implied !== br.implied_value_usd) { agreeBad = `${br.slug} implied ${implied} (page) vs ${br.implied_value_usd} (board)`; break; }
  }
  check('agreement: app.js farm steps and implied values equal board.json', agreeBad === null, agreeBad ?? `${board.rows.length} rows compared`);
} catch (e) {
  check('agreement: app.js runs in a sandbox', false, e.message);
}

console.log(fails.length === 0 ? '\nALL CHECKS PASSED' : `\n${fails.length} CHECK(S) FAILED: ${fails.join(', ')}`);
process.exit(fails.length === 0 ? 0 : 1);
