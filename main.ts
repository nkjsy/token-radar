// Token Radar: build the ranked board from the sealed snapshot and hand the dashboard out.
//
// Usage (Node 22, no dependencies, no network):
//
//   node main.ts [--input <dir>] [--output <dir>]
//
// The grader runs it from a fresh checkout: the snapshot is at /input/snapshot.json, /output is
// writable, and /bot is read-only. Locally it is run against the kit's input directory and a
// throwaway output directory.
//
// What it writes to the output directory:
//   board.json       the ranked board, the gate's row, 100 to 4,000 rows
//   data.js          the dashboard's whole dataset as one script, no fetch and no network
//   dashboard/       the page: index.html, app.css and app.js
//   screenshots/     three pictures of the page: the board, a detail view, a filtered view
//   dossier.json     buildDossier's dossier of the dashboard and the screenshots, byte for byte
//
// Nothing is fetched, nothing is uploaded, nothing leaves the machine. The model is lib/model.ts.

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-board.ts';
import { buildRadar, boardIssue, dataScript, parseSnapshot, type RadarData, type BoardRow } from './lib/model.ts';

/** The directory this file lives in: the repository root, wherever it is checked out. */
const repoRoot = dirname(fileURLToPath(import.meta.url));

/** The CLI's options: the snapshot's directory and the output directory. */
function parseArgs(argv: string[]): { input: string; output: string } {
  let input = process.env.MAKEFUN_INPUT_DIR ?? '/input';
  let output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--input' && argv[i + 1] !== undefined) input = argv[++i]!;
    else if (argv[i] === '--output' && argv[i + 1] !== undefined) output = argv[++i]!;
    else if (argv[i] === '--help') {
      console.log('Usage: node main.ts [--input <dir>] [--output <dir>]');
      process.exit(0);
    } else if (argv[i] !== undefined) {
      throw new Error(`unknown argument: ${argv[i]}`);
    }
  }
  return { input, output };
}

/** The summary one run prints: what it built, from what snapshot, and where it went. */
function summary(radar: RadarData, board: BoardRow[], output: string): string {
  const top = board[0]!;
  const lines = [
    `Token Radar (model ${radar.model_version}): ${board.length} rows from ${radar.as_of} (floor $${radar.floor_usd.toLocaleString('en-US')}).`,
    `Watchlist ${radar.watchlist_size} (all covered) + ${radar.early_size} early rows; ${radar.live_size} live-token protocols in the Live token view.`,
    `Top row: ${top.name} (${top.category ?? 'no category'}), TVL $${top.tvl_usd.toLocaleString('en-US')}, implied $${top.implied_value_usd.toLocaleString('en-US')}, expected $${top.model.expected_value_usd.toLocaleString('en-US')}.`,
    `Wrote ${output}/board.json, ${output}/data.js, ${output}/dashboard/, ${output}/screenshots/, ${output}/dossier.json.`,
  ];
  return lines.join('\n');
}

try {
  const { input, output } = parseArgs(process.argv.slice(2));
  const snapshotPath = join(input, 'snapshot.json');
  if (!existsSync(snapshotPath)) throw new Error(`no snapshot at ${snapshotPath}`);
  const snapshot = parseSnapshot(readFileSync(snapshotPath, 'utf8'));
  const { board, radar } = buildRadar(snapshot);
  const issue = boardIssue(board, snapshot);
  if (issue !== null) throw new Error(`board refused: ${issue}`);
  if (radar.rows.length < 100) throw new Error(`board has ${radar.rows.length} rows, below the 100-row floor`);
  if (radar.rows.length > 4000) throw new Error(`board has ${radar.rows.length} rows, over the 4,000-row ceiling`);

  mkdirSync(output, { recursive: true });
  rmSync(join(output, 'board.json'), { force: true });
  rmSync(join(output, 'data.js'), { force: true });
  rmSync(join(output, 'dashboard'), { recursive: true, force: true });
  rmSync(join(output, 'screenshots'), { recursive: true, force: true });
  rmSync(join(output, 'dossier.json'), { force: true });

  writeFileSync(join(output, 'board.json'), `${JSON.stringify(board, null, 2)}\n`);
  writeFileSync(join(output, 'data.js'), dataScript(radar));

  const dashboardDir = join(repoRoot, 'dashboard');
  if (!existsSync(join(dashboardDir, 'index.html'))) throw new Error(`no dashboard at ${dashboardDir}`);
  cpSync(dashboardDir, join(output, 'dashboard'), { recursive: true });

  const screenshotsDir = join(repoRoot, 'screenshots');
  if (!existsSync(screenshotsDir)) throw new Error(`no screenshots at ${screenshotsDir}`);
  cpSync(screenshotsDir, join(output, 'screenshots'), { recursive: true });

  const dossier = buildDossier(output, {
    text_max_bytes: 65536,
    screenshots: { max: 4, max_bytes: 512 * 1024 },
    dashboard: { max_files: 400, max_bytes: 4 * 1024 * 1024 },
  });
  writeFileSync(join(output, 'dossier.json'), dossier);
  console.log(summary(radar, board, output));
} catch (err) {
  console.error(`main.ts: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
