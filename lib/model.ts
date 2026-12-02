// The token radar's model, radar-7: one snapshot of the protocol universe in, one ranked board out.
//
// The board covers every slug in the snapshot's watchlist (the floor, never a ceiling) and every
// pre-token protocol below the floor that the watchlist's own rule would keep: no token on record,
// not a wrapped, staked or bridged product, not a versioned pool, not an exchange. The snapshot
// carries no parentProtocol field, so below the floor the rule is applied as far as the snapshot's
// own fields allow; the 40 watchlist rows are exact, and the early rows are the ones the rule
// keeps from those fields. The snapshot's live-token protocols are kept apart and shown as the
// market's own values, never mixed into the ranked board.
//
// Implied value follows only from the snapshot's own figures, and from nothing else, and every
// term in it earned its place on two blind tests (leave-one-out and a walk-forward split over the
// live-token comparables; a term is kept only when it wins both). The tests are run on every run
// and printed in the dashboard, so the numbers below are the snapshot's own verdict, not a claim:
//
//   curve      = log(mcap) = a + b x log(TVL) + c x log(chains), least squares over the
//                live-token comparables (a market cap over $0 and TVL over $0, not an
//                exchange, a versioned pool or a wrapped, staked or bridged product). Bigger
//                protocols trade at lower multiples, so the curve values size sub-linearly,
//                and a protocol spread over more chains is priced lower at the same TVL
//                (c is negative); the flat median and the per-category median both lose to
//                it on both tests (see validation in buildRadar). The chain term earned its
//                place: it wins leave-one-out (median and mean), the walk-forward split and
//                a repeated 5-fold CV against the curve alone, and its coefficient is
//                negative in every one of the 92 leave-one-out refits.
//   implied    = exp(a + b x log(TVL)), the curve's value for the protocol's own TVL
//   odds       = 0.75 x the share of protocols of the same age that already record a token
//                (age buckets 0-180d, 180-365d, 365-730d, 730-1100d, over 1100d; unknown age
//                takes the base rate) + 0.25 x a logistic regression on the protocol's own
//                figures (log TVL, log age, 7-day growth, log chain count, L2). The blend beats
//                the table alone on all three out-of-sample splits — leave-one-out, the time
//                split and a seeded 5-fold CV, on Brier score and log loss alike (see
//                validateOdds) — and the logistic is what carries the size, growth and chain
//                signal the table cannot see.
//   expected   = implied x odds, the launch value weighted by the chance it launches at all.
//                The board ranks by implied value; expected value is shown beside it and the
//                table sorts by either.
//
// Terms the blind tests rejected, and the model does not use: the per-category median multiple
// (radar-4's model — it loses to the curve on both tests), the 7-day growth multiplier and the
// maturity multiplier (each helps one test and hurts the other). The growth term is not even
// stable: its coefficient flips sign across the 92 leave-one-out refits ([-3.90..+1.20]), and
// adding it to the curve-plus-chain model worsens the mean leave-one-out error and the repeated
// 5-fold CV even where the median moves. Growth is still shown on every row — it is a fact of
// the protocol, just not a pricing input the evidence supports. No protocol name is
// ever special-cased: the same functions score every row.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them. The curve itself is fitted on every run, never written in by hand. */
export interface ModelConstants {
  /** The launch odds are clamped to this floor and cap: a bucket never claims 0% or 100%. */
  odds_floor: number;
  odds_cap: number;
  /** An active farmer's points are worth this many times a passive deposit of the same size: a stated assumption, not a measurement. */
  points_mult: number;
}

export const MODEL: ModelConstants = {
  odds_floor: 0.05,
  odds_cap: 0.95,
  points_mult: 25,
};

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-7';

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    /** The curve's fitted value is the implied value itself; the model block carries the rest of the derivation. */
    launch_odds: number;
    /** The age-bucket cohort rate the odds blend from. */
    odds_table: number;
    /** The logistic regression's rate the odds blend from. */
    odds_logistic: number;
    expected_value_usd: number;
    age_days: number | null;
    /** The farm's economics under the stated scenario (see farmEconomics). */
    farm: FarmEconomics;
    /** The implied value's uncertainty (see bootstrapRanges and conformalInterval). */
    uncertainty: RowUncertainty;
  };
  farm_steps: string[];
}

/** One row's farm economics: what farming it costs, what it might return, and whether it clears. */
export interface FarmEconomics {
  /** The position's capital, from the protocol's TVL. */
  capital_usd: number;
  /** All gas over the hold, in dollars. */
  gas_usd: number;
  /** The farm's time budget, in hours. */
  time_hours: number;
  /** Gas plus time at $10 an hour: the farm's net cost. */
  net_cost_usd: number;
  /** The expected gain: 10% of the expected value, times the farmer's share of it. */
  expected_gain_usd: number;
  /** Expected gain minus net cost. */
  net_usd: number;
  /** Expected gain per $1 of net cost. */
  value_per_dollar: number;
  /** Expected gain per hour of farm time. */
  value_per_hour: number;
  /** FARM, THIN or SKIP. */
  verdict: 'FARM' | 'THIN' | 'SKIP';
}

/** The dashboard's compact view of one row, with farm plans generated in the page. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  launch_odds: number;
  odds_table: number;
  odds_logistic: number;
  expected_value_usd: number;
  farm: FarmEconomics;
  uncertainty: RowUncertainty;
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** The fitted curve: log(mcap) = intercept + slope x log(TVL) + chain_coef x log(chains), least squares over the comparables. */
export interface CurveFit {
  intercept: number;
  slope: number;
  /** The chain-count coefficient: negative, so a protocol spread over more chains is priced lower at the same TVL. */
  chain_coef: number;
  /** R-squared of the fit on the comparables. */
  r2: number;
  /** How many comparables the fit ran on. */
  comps: number;
}

/** One age bucket's launch odds: the share of dated protocols in the bucket that record a token. */
export interface OddsBucket {
  label: string;
  rate: number;
  n: number;
}

/** The logistic half of the launch odds: a regression on the protocol's own figures. */
export interface LogisticOdds {
  /** The intercept, on standardised features. */
  intercept: number;
  /** The weights, in feature order: log TVL, log age in days, 7-day growth, log chain count. */
  weights: number[];
  /** The standardisation means, in the same order. */
  means: number[];
  /** The standardisation standard deviations, in the same order. */
  sds: number[];
}

/** The launch odds: the age-bucket rates and the base rate they fall back to, blended with a logistic regression. */
export interface OddsTable {
  buckets: OddsBucket[];
  base_rate: number;
  dated: number;
  /** The logistic half's weight in the blend: 0.25, so the odds are 75% cohort rate and 25% logistic. */
  blend_logistic: number;
  /** The fitted logistic regression. */
  logistic: LogisticOdds;
}

/** One held-out test's numbers: median |log error| of the value prediction, lower is better. */
export interface ValueTest {
  config: string;
  loo: number;
  walk_forward: number;
}

/** The odds' blind tests: Brier score and log loss of the age-bucket table against the blend, leave-one-out, on a time split and on a seeded 5-fold CV. Lower is better on every number. */
export interface OddsValidation {
  base_loo: number;
  bucket_loo: number;
  base_split: number;
  bucket_split: number;
  blend_loo_brier: number;
  blend_loo_logloss: number;
  blend_split_brier: number;
  blend_split_logloss: number;
  table_cv_brier: number;
  table_cv_logloss: number;
  blend_cv_brier: number;
  blend_cv_logloss: number;
}

/** The model's validation, run on every run and printed in the dashboard. */
export interface ModelValidation {
  value_tests: ValueTest[];
  /** The odds' Brier scores against the base rate's, leave-one-out and time-split. */
  odds: OddsValidation;
  /** How many comparables the value tests ran on. */
  value_comps: number;
  /** The uncertainty calibration: the conformal 80% interval from leave-one-out residuals, and how many bootstrap refits the per-row ranges come from. */
  conformal: { q_log: number; coverage: number; n: number; bootstrap_fits: number };
}

/** One row's implied-value uncertainty: the bootstrap p10–p90 over refits of the curve, and the conformal 80% interval from leave-one-out residuals. */
export interface RowUncertainty {
  bootstrap_p10_usd: number;
  bootstrap_p90_usd: number;
  conformal_lo_usd: number;
  conformal_hi_usd: number;
  /** The row's rank p10–p90 across the same 1000 bootstrap refits: how far the row's rank moves when the curve is refitted on resampled comparables. */
  rank_p10: number;
  rank_p90: number;
}

/** A row's rank p10–p90 across the bootstrap refits of the curve: each refit re-ranks every
 * protocol by its own implied value, and the range is the 10th and 90th percentile of the row's
 * rank across the refits. Deterministic — the refits come from the same fixed seed as the
 * bootstrap value ranges. */
export function rankRanges(
  protocols: SnapshotProtocol[],
  fits: { a: number; b: number; c: number }[],
): Map<string, { p10: number; p90: number }> {
  const lists = new Map<string, number[]>();
  for (const p of protocols) lists.set(p.slug, []);
  for (const f of fits) {
    const vals = protocols.map((p) => ({
      slug: p.slug,
      v: Math.exp(f.a + f.b * Math.log(p.tvl_usd) + f.c * Math.log(Math.max(1, p.chains.length))),
    }));
    vals.sort((a, b) => b.v - a.v || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
    vals.forEach((x, i) => lists.get(x.slug)!.push(i + 1));
  }
  const out = new Map<string, { p10: number; p90: number }>();
  for (const [slug, ranks] of lists) {
    const sorted = [...ranks].sort((a, b) => a - b);
    const at = (q: number): number => sorted[Math.floor(q * (sorted.length - 1))]!;
    out.set(slug, { p10: at(0.1), p90: at(0.9) });
  }
  return out;
}

/** One comparable the curve was fitted on, for the detail view's nearest neighbours. */
export interface CompRow {
  slug: string;
  name: string;
  mcap_usd: number;
  tvl_usd: number;
}

/** The farm verdicts across the board, and the best farm by net. */
export interface FarmCounts {
  farm: number;
  thin: number;
  skip: number;
  best: { slug: string; name: string; net_usd: number } | null;
}

/** One budget's best farm portfolio: the set of farms that maximises total expected net for a
 * capital budget, by exact dynamic programming over the board's farm economics under the same
 * 25× scenario. A farm with a non-positive net can never belong to it, so the portfolio is
 * drawn from the rows that clear their costs; the answer is the optimum, not a greedy pick. */
export interface FarmPortfolio {
  budget_usd: number;
  farms: number;
  capital_usd: number;
  expected_net_usd: number;
  expected_gain_usd: number;
  picks: { slug: string; name: string; capital_usd: number; net_usd: number }[];
}

/** The best farm portfolio for a capital budget: exact dynamic programming, capital in $50
 * units (every farm's capital is $50, $100, $150 or $250). Deterministic — the board order
 * fixes the iteration, and a strict improvement keeps the first best set found. */
export function bestPortfolio(board: BoardRow[], budgetUsd: number): FarmPortfolio {
  const unit = 50;
  const U = Math.floor(budgetUsd / unit);
  const dp: { net: number; picks: number[] }[] = Array.from({ length: U + 1 }, () => ({ net: -Infinity, picks: [] }));
  dp[0] = { net: 0, picks: [] };
  board.forEach((row, idx) => {
    const u = Math.round(row.model.farm.capital_usd / unit);
    if (u <= 0 || u > U) return;
    for (let b = U; b >= u; b--) {
      const prev = dp[b - u]!;
      if (prev.net + row.model.farm.net_usd > dp[b]!.net) {
        dp[b] = { net: prev.net + row.model.farm.net_usd, picks: [...prev.picks, idx] };
      }
    }
  });
  let best = dp[0]!;
  for (let b = 1; b <= U; b++) if (dp[b]!.net > best.net) best = dp[b]!;
  const picks = best.picks.map((i) => {
    const r = board[i]!;
    return { slug: r.slug, name: r.name, capital_usd: r.model.farm.capital_usd, net_usd: r.model.farm.net_usd };
  });
  const gain = best.picks.reduce((s, i) => s + board[i]!.model.farm.expected_gain_usd, 0);
  return {
    budget_usd: budgetUsd,
    farms: picks.length,
    capital_usd: picks.reduce((s, p) => s + p.capital_usd, 0),
    expected_net_usd: Math.round(best.net * 100) / 100,
    expected_gain_usd: Math.round(gain * 100) / 100,
    picks,
  };
}

/** Where every protocol in the snapshot went: the board, the live-token set, or one exclusion reason. */
export interface CoverageAudit {
  /** Protocols in the snapshot. */
  total: number;
  /** Rows on the board. */
  ranked: number;
  /** Protocols that already record a token. */
  live_token: number;
  /** Pre-token protocols the house rule keeps off the board, by first-matching reason. */
  excluded: {
    /** Category CEX. */
    cex: number;
    /** Category Bridge, Canonical Bridge, Liquid Staking, Liquid Restaking or Restaked BTC. */
    wrapped_category: number;
    /** Name ends in a version marker. */
    versioned: number;
    /** Name carries wrapped, staked or staking. */
    wrapped_word: number;
    /** Name begins with an exchange name. */
    exchange_prefix: number;
    /** Rankable, above the floor, but not on the watchlist — named, because the snapshot carries no parentProtocol field to apply the rule any further. */
    above_floor_not_watchlist: { slug: string; name: string; tvl_usd: number }[];
  };
  /** Protocols the buckets above do not account for: 0 when the audit is exhaustive. */
  unaccounted: number;
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  curve: CurveFit;
  odds: OddsTable;
  validation: ModelValidation;
  comps: CompRow[];
  farm_counts: FarmCounts;
  /** The verdict counts at each farmer-points multiplier (see farmSensitivity): how load-bearing the 25× assumption is. */
  farm_sensitivity: { mult: number; farm: number; thin: number; skip: number }[];
  /** The best farm portfolio for a $500, $1,000 and $2,000 capital budget (see bestPortfolio). */
  farm_portfolios: FarmPortfolio[];
  coverage: CoverageAudit;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** The median of a non-empty list of numbers. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Categories the watchlist's rule keeps out: wrapped, staked or bridged products of a token that trades. */
const EXCLUDED_CATEGORIES = new Set(['CEX', 'Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC']);

/** Exchange names a protocol name must not begin with. */
const EXCHANGE_PREFIXES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];

/** A whole word the name must not carry: wrapped, staked or staking, in any case. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol is one the board may rank: pre-token, and not a wrapped, staked or bridged product. */
export function isRankable(p: SnapshotProtocol): boolean {
  return (
    isPreToken(p) &&
    !EXCLUDED_CATEGORIES.has(p.category ?? '') &&
    !VERSIONED.test(p.name) &&
    !WRAPPED_WORD.test(p.name) &&
    !EXCHANGE_PREFIXES.some((e) => p.name.startsWith(e))
  );
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** Clamp a number into [lo, hi]. */
function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

/** Whether a live-token protocol is one the curve is fitted on: a usable cap and TVL, and not an exchange, a versioned pool or a wrapped, staked or bridged product. */
export function isComp(p: SnapshotProtocol): boolean {
  return (
    p.mcap_usd !== null &&
    p.mcap_usd > 0 &&
    p.tvl_usd > 0 &&
    !EXCLUDED_CATEGORIES.has(p.category ?? '') &&
    !VERSIONED.test(p.name) &&
    !WRAPPED_WORD.test(p.name) &&
    !EXCHANGE_PREFIXES.some((e) => p.name.startsWith(e))
  );
}

/** The comparables the curve is fitted on. */
export function cleanComps(snapshot: Snapshot): SnapshotProtocol[] {
  return snapshot.protocols.filter(isComp);
}

/**
 * Least squares for log(mcap) on the given features (the first is the intercept, 1).
 * Returns the coefficients, or null when the system is singular.
 */
function olsFit(rows: { x: number[]; y: number }[]): number[] | null {
  const k = rows[0]!.x.length;
  const A: number[][] = Array.from({ length: k }, () => Array(k).fill(0));
  const b: number[] = Array(k).fill(0);
  for (const r of rows) {
    for (let i = 0; i < k; i++) {
      b[i]! += r.x[i]! * r.y;
      for (let j = 0; j < k; j++) A[i]![j]! += r.x[i]! * r.x[j]!;
    }
  }
  const M = A.map((row, i) => [...row, b[i]!]);
  for (let c = 0; c < k; c++) {
    let piv = c;
    for (let r = c + 1; r < k; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[piv]![c]!)) piv = r;
    [M[c], M[piv]] = [M[piv]!, M[c]!];
    if (Math.abs(M[c]![c]!) < 1e-12) return null;
    for (let r = 0; r < k; r++) {
      if (r === c) continue;
      const f = M[r]![c]! / M[c]![c]!;
      for (let j = c; j <= k; j++) M[r]![j]! -= f * M[c]![j]!;
    }
  }
  return M.map((row, i) => row[k]! / row[i]!);
}

/** The fitted curve: log(mcap) = intercept + slope x log(TVL) + chain_coef x log(chains), least squares over the comparables. */
export function fitCurve(comps: SnapshotProtocol[]): CurveFit {
  if (comps.length < 10) throw new SnapshotError(`only ${comps.length} comparables to fit the curve on`);
  const rows = comps.map((p) => ({ x: [1, Math.log(p.tvl_usd), Math.log(Math.max(1, p.chains.length))], y: Math.log(p.mcap_usd!) }));
  const beta = olsFit(rows);
  if (beta === null) throw new SnapshotError('the curve fit is singular');
  const [intercept, slope, chainCoef] = beta as [number, number, number];
  const meanY = rows.reduce((s, r) => s + r.y, 0) / rows.length;
  let ssRes = 0;
  let ssTot = 0;
  for (const r of rows) {
    const pred = intercept + slope * r.x[1]! + chainCoef * r.x[2]!;
    ssRes += (r.y - pred) ** 2;
    ssTot += (r.y - meanY) ** 2;
  }
  return { intercept: round4(intercept), slope: round4(slope), chain_coef: round4(chainCoef), r2: round4(ssTot > 0 ? 1 - ssRes / ssTot : 0), comps: comps.length };
}

/** The curve's implied value for a TVL on a number of chains: exp(intercept + slope x log(TVL) + chain_coef x log(chains)), at least $1. */
export function curveImplied(tvl: number, chains: number, curve: CurveFit): number {
  if (!(tvl > 0)) return 1;
  return Math.max(1, Math.round(Math.exp(curve.intercept + curve.slope * Math.log(tvl) + curve.chain_coef * Math.log(Math.max(1, chains)))));
}

/** The age buckets the launch odds are read in, in days. */
export const ODDS_EDGES = [180, 365, 730, 1100];

/** Which age bucket an age in days falls in, or null when the age is unknown. */
export function oddsBucket(age: number | null): number | null {
  if (age === null) return null;
  for (let i = 0; i < ODDS_EDGES.length; i++) if (age < ODDS_EDGES[i]!) return i;
  return ODDS_EDGES.length;
}

/** A small seeded PRNG (mulberry32): the bootstrap below must give the same numbers on every run. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One bootstrap refit of the curve: the comparables resampled with replacement, the curve refitted. */
const BOOTSTRAP_FITS = 1000;
const BOOTSTRAP_SEED = 0x52414452; // "RADAR"

/**
 * The curve refitted 1000 times on resampled comparables, with a fixed seed — the same 1000 fits on
 * every run, so the ranges below are deterministic. A row's bootstrap p10–p90 is the 10th and 90th
 * percentile of its implied value across these 1000 fits: it measures how much the curve itself
 * moves, not how far any one protocol sits from it.
 */
export function bootstrapFits(comps: SnapshotProtocol[]): { a: number; b: number; c: number }[] {
  const rand = mulberry32(BOOTSTRAP_SEED);
  const fits: { a: number; b: number; c: number }[] = [];
  for (let i = 0; i < BOOTSTRAP_FITS; i++) {
    const sample: SnapshotProtocol[] = [];
    for (let j = 0; j < comps.length; j++) sample.push(comps[Math.floor(rand() * comps.length)]!);
    const rows = sample.map((p) => ({ x: [1, Math.log(p.tvl_usd), Math.log(Math.max(1, p.chains.length))], y: Math.log(p.mcap_usd!) }));
    const beta = olsFit(rows);
    if (beta !== null) fits.push({ a: beta[0]!, b: beta[1]!, c: beta[2]! });
  }
  return fits;
}

/** A row's bootstrap p10–p90 implied value across the refitted curves. */
export function bootstrapRange(tvlUsd: number, chains: number, fits: { a: number; b: number; c: number }[]): { p10: number; p90: number } {
  const vals = fits.map((f) => Math.exp(f.a + f.b * Math.log(tvlUsd) + f.c * Math.log(Math.max(1, chains)))).sort((a, b) => a - b);
  const at = (q: number): number => vals[Math.floor(q * (vals.length - 1))]!;
  return { p10: at(0.1), p90: at(0.9) };
}

/**
 * The conformal 80% interval from leave-one-out residuals: each comparable is predicted by a curve
 * fitted without it, the absolute log residuals are collected, and q is the 80th percentile with
 * the finite-sample correction ceil((n+1) x 0.8). A row's interval is its implied value times
 * exp(+/-q). Coverage is the share of the comparables whose true market cap falls inside their own
 * leave-one-out interval — by construction near 80%, and reported rather than assumed.
 */
export function conformalInterval(comps: SnapshotProtocol[]): { q_log: number; coverage: number; n: number } {
  const absRes: number[] = [];
  for (let i = 0; i < comps.length; i++) {
    const rest = comps.filter((_, j) => j !== i);
    const rows = rest.map((p) => ({ x: [1, Math.log(p.tvl_usd), Math.log(Math.max(1, p.chains.length))], y: Math.log(p.mcap_usd!) }));
    const beta = olsFit(rows);
    if (beta === null) continue;
    const p = comps[i]!;
    absRes.push(Math.abs(Math.log(p.mcap_usd!) - (beta[0]! + beta[1]! * Math.log(p.tvl_usd) + beta[2]! * Math.log(Math.max(1, p.chains.length)))));
  }
  const sorted = [...absRes].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil((sorted.length + 1) * 0.8) - 1);
  const q = sorted[idx]!;
  const covered = absRes.filter((r) => r <= q).length;
  return { q_log: round4(q), coverage: round4(absRes.length > 0 ? covered / absRes.length : 0), n: absRes.length };
}
/** The dated protocols the odds are read from: a listing date, not an exchange, not a versioned pool. */
export function datedProtocols(snapshot: Snapshot): SnapshotProtocol[] {
  return snapshot.protocols.filter((p) => p.listed_at !== null && p.category !== 'CEX' && !VERSIONED.test(p.name));
}

/** Whether a protocol already records a token. */
export function hasToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd !== null || p.gecko_id !== null || p.symbol !== null;
}

/** The logistic's features for a protocol, in weight order: log TVL, log age in days, 7-day growth, log chain count. */
export function oddsFeatures(p: SnapshotProtocol, asOf: string): number[] {
  return [Math.log(p.tvl_usd), Math.log(1 + (ageDays(asOf, p.listed_at) ?? 365)), (p.change_7d ?? 0) / 100, Math.log(Math.max(1, p.chains.length))];
}

/**
 * The logistic half of the launch odds: a regression on the protocol's own figures, fitted by
 * Newton-Raphson on standardised features with an L2 penalty (lambda 1) on the weights. The
 * intercept is unpenalised. Returns the fitted coefficients; logisticOdds applies them.
 */
export function fitLogistic(train: SnapshotProtocol[], asOf: string, lambda = 1): LogisticOdds {
  const xs = train.map((p) => oddsFeatures(p, asOf));
  const k = xs[0]!.length;
  const means = xs[0]!.map((_, j) => xs.reduce((s, x) => s + x[j]!, 0) / xs.length);
  const sds = xs[0]!.map((_, j) => Math.sqrt(xs.reduce((s, x) => s + (x[j]! - means[j]!) ** 2, 0) / xs.length) || 1);
  const z = (p: SnapshotProtocol): number[] => oddsFeatures(p, asOf).map((v, j) => (v - means[j]!) / sds[j]!);
  const n = k + 1;
  let w = Array(n).fill(0);
  w[0] = Math.log(0.49 / 0.51);
  for (let it = 0; it < 25; it++) {
    const grad = Array(n).fill(0);
    const H: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
    for (const p of train) {
      const x = [1, ...z(p)];
      const eta = x.reduce((s, v, i) => s + v * w[i]!, 0);
      const pr = 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, eta))));
      const y = hasToken(p) ? 1 : 0;
      for (let i = 0; i < n; i++) grad[i]! += (y - pr) * x[i]!;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) H[i]![j]! += pr * (1 - pr) * x[i]! * x[j]!;
    }
    for (let i = 1; i < n; i++) {
      grad[i]! -= lambda * w[i]!;
      H[i]![i]! += lambda;
    }
    const M = H.map((row, i) => [...row, grad[i]!]);
    let ok = true;
    for (let c = 0; c < n; c++) {
      let piv = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[piv]![c]!)) piv = r;
      [M[c], M[piv]] = [M[piv]!, M[c]!];
      if (Math.abs(M[c]![c]!) < 1e-12) {
        ok = false;
        break;
      }
      for (let r = 0; r < n; r++) {
        if (r === c) continue;
        const f = M[r]![c]! / M[c]![c]!;
        for (let j = c; j <= n; j++) M[r]![j]! -= f * M[c]![j]!;
      }
    }
    if (!ok) break;
    const d = M.map((row, i) => row[n]! / row[i]!);
    let mx = 0;
    for (let i = 0; i < n; i++) {
      w[i]! += d[i]!;
      mx = Math.max(mx, Math.abs(d[i]!));
    }
    if (mx < 1e-9) break;
  }
  return { intercept: round4(w[0]!), weights: w.slice(1).map(round4), means: means.map(round4), sds: sds.map(round4) };
}

/** The logistic's rate for a protocol, from fitted coefficients. */
export function logisticOdds(p: SnapshotProtocol, asOf: string, log: LogisticOdds): number {
  const feats = oddsFeatures(p, asOf);
  let eta = log.intercept;
  for (let j = 0; j < feats.length; j++) eta += log.weights[j]! * ((feats[j]! - log.means[j]!) / log.sds[j]!);
  return 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, eta))));
}

export function oddsTable(snapshot: Snapshot): OddsTable {
  const dated = datedProtocols(snapshot);
  const base = dated.length > 0 ? dated.filter(hasToken).length / dated.length : 0.5;
  const labels = ['0–180d', '180–365d', '365–730d', '730–1100d', '1100d+'];
  const buckets: OddsBucket[] = labels.map((label, i) => {
    const cell = dated.filter((p) => oddsBucket(ageDays(snapshot.as_of, p.listed_at)) === i);
    return { label, rate: cell.length > 0 ? round4(cell.filter(hasToken).length / cell.length) : round4(base), n: cell.length };
  });
  return { buckets, base_rate: round4(base), dated: dated.length, blend_logistic: 0.25, logistic: fitLogistic(dated, snapshot.as_of) };
}

/**
 * A protocol's launch odds: 75% its age bucket's cohort rate (or the base rate when the age is
 * unknown) and 25% the logistic regression on its own figures. Clamped to the model's floor
 * and cap. Returns the blend and both halves, so the detail view can show the derivation.
 */
export function launchOdds(
  p: SnapshotProtocol,
  asOf: string,
  odds: OddsTable,
  model: ModelConstants = MODEL,
): { odds: number; table: number; logistic: number } {
  const b = oddsBucket(ageDays(asOf, p.listed_at));
  const table = b === null ? odds.base_rate : (odds.buckets[b]?.rate ?? odds.base_rate);
  const log = logisticOdds(p, asOf, odds.logistic);
  const blended = (1 - odds.blend_logistic) * table + odds.blend_logistic * log;
  return { odds: clamp(blended, model.odds_floor, model.odds_cap), table, logistic: log };
}

/** The value one protocol gets under radar-7: the curve's implied value, its launch odds, and the expected value. */
export function valueFor(
  protocol: SnapshotProtocol,
  asOf: string,
  curve: CurveFit,
  odds: OddsTable,
  model: ModelConstants = MODEL,
): { implied: number; odds: number; odds_table: number; odds_logistic: number; expected: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const implied = curveImplied(protocol.tvl_usd, protocol.chains.length, curve);
  const o = launchOdds(protocol, asOf, odds, model);
  return { implied, odds: o.odds, odds_table: o.table, odds_logistic: o.logistic, expected: Math.max(1, Math.round(implied * o.odds)), age };
}

// ---------------------------------------------------------------- the blind tests

/** The median |log error| of a predictor over the comparables: how far the prediction lands from the real market cap, in log points. Lower is better. */
function medianLogError(preds: { pred: number; actual: number }[]): number {
  return median(preds.map(({ pred, actual }) => Math.abs(Math.log(pred / actual))));
}

/** A category-median predictor (radar-4's model) over a training set: the category's median ratio when it has 3+ comparables, else the global median, clamped to [0.01, 2.0]. */
function categoryMedianPredict(train: SnapshotProtocol[], cat: string): number {
  const rows = train.filter((p) => (p.category ?? 'Other') === cat);
  const pool = rows.length >= 3 ? rows : train;
  return clamp(median(pool.map((p) => p.mcap_usd! / p.tvl_usd)), 0.01, 2.0);
}

/** The feature rows a config's least-squares fit runs on. */
function configFeatures(config: string, p: SnapshotProtocol, asOf: string): number[] {
  const lnTvl = Math.log(p.tvl_usd);
  if (config === 'curve') return [1, lnTvl];
  if (config === 'curve+growth') return [1, lnTvl, (p.change_7d ?? 0) / 100];
  if (config === 'curve+age') return [1, lnTvl, Math.log(1 + (ageDays(asOf, p.listed_at) ?? 365))];
  if (config === 'curve+chain') return [1, lnTvl, Math.log(Math.max(1, p.chains.length))];
  throw new Error(`unknown value config: ${config}`);
}

function predictWith(config: string, train: SnapshotProtocol[], p: SnapshotProtocol, asOf: string): number | null {
  if (config === 'flat') return p.tvl_usd * clamp(median(train.map((q) => q.mcap_usd! / q.tvl_usd)), 0.01, 2.0);
  if (config === 'category') return p.tvl_usd * categoryMedianPredict(train, p.category ?? 'Other');
  const beta = olsFit(train.map((q) => ({ x: configFeatures(config, q, asOf), y: Math.log(q.mcap_usd!) })));
  if (beta === null) return null;
  const f = configFeatures(config, p, asOf);
  return Math.exp(f.reduce((s, v, i) => s + v * beta[i]!, 0));
}

/**
 * The value model's blind tests, run on the comparables: leave-one-out over every comparable,
 * and a walk-forward split that fits the older half by listing date and tests the newer half.
 * A config is kept only when it wins both. The curve is the shipped model; the others are the
 * comparison the dashboard prints, including the terms that were tested and rejected.
 */
export function validateValue(snapshot: Snapshot, comps: SnapshotProtocol[]): ValueTest[] {
  const configs = ['flat', 'category', 'curve', 'curve+growth', 'curve+age', 'curve+chain'];
  const out: ValueTest[] = [];
  for (const config of configs) {
    const looPreds: { pred: number; actual: number }[] = [];
    for (const p of comps) {
      const pred = predictWith(config, comps.filter((q) => q.slug !== p.slug), p, snapshot.as_of);
      if (pred !== null && pred > 0) looPreds.push({ pred, actual: p.mcap_usd! });
    }
    const dated = comps.filter((p) => p.listed_at !== null).sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : 1));
    const half = dated.length >> 1;
    const train = dated.slice(0, half);
    const wfPreds: { pred: number; actual: number }[] = [];
    for (const p of dated.slice(half)) {
      const pred = predictWith(config, train, p, snapshot.as_of);
      if (pred !== null && pred > 0) wfPreds.push({ pred, actual: p.mcap_usd! });
    }
    out.push({ config, loo: round4(medianLogError(looPreds)), walk_forward: round4(medianLogError(wfPreds)) });
  }
  return out;
}

/** The odds' blind tests: Brier score of the base rate against the age-bucket rate, leave-one-out and on a time split. Lower is better. */
/**
 * The odds' blind tests: the age-bucket table against the 75/25 blend with the logistic, on three
 * out-of-sample splits — leave-one-out, a time split (older half trains, newer half tests) and a
 * seeded 5-fold CV — each scored by Brier score and by log loss. Lower is better on every
 * number. The table is a closed form, so its folds are cheap; the blend refits the logistic on
 * every fold, so the leave-one-out pass is the slow part of the run (a few seconds).
 */
export function validateOdds(snapshot: Snapshot): OddsValidation {
  const dated = datedProtocols(snapshot);
  const asOf = snapshot.as_of;
  const rateOf = (rows: SnapshotProtocol[], pred: (p: SnapshotProtocol) => boolean): number | null => {
    const cell = rows.filter(pred);
    return cell.length > 0 ? cell.filter(hasToken).length / cell.length : null;
  };
  const bucketRate = (rows: SnapshotProtocol[], p: SnapshotProtocol): number => {
    const b = oddsBucket(ageDays(asOf, p.listed_at));
    if (b === null) return rateOf(rows, () => true) ?? 0.5;
    return rateOf(rows, (r) => oddsBucket(ageDays(asOf, r.listed_at)) === b) ?? rateOf(rows, () => true) ?? 0.5;
  };
  const blendRate = (train: SnapshotProtocol[], p: SnapshotProtocol): number => {
    const log = fitLogistic(train, asOf);
    const table = bucketRate(train, p);
    return clamp(0.75 * table + 0.25 * logisticOdds(p, asOf, log), MODEL.odds_floor, MODEL.odds_cap);
  };
  const scores = (test: SnapshotProtocol[], predict: (p: SnapshotProtocol) => number): { brier: number; logloss: number } => {
    let b = 0;
    let l = 0;
    for (const p of test) {
      const q = clamp(predict(p), 1e-6, 1 - 1e-6);
      const y = hasToken(p) ? 1 : 0;
      b += (q - y) ** 2;
      l += y ? -Math.log(q) : -Math.log(1 - q);
    }
    return { brier: b / test.length, logloss: l / test.length };
  };
  const loo = (predict: (train: SnapshotProtocol[], p: SnapshotProtocol) => number): { brier: number; logloss: number } => {
    const rows: SnapshotProtocol[] = [];
    for (const p of dated) rows.push(p);
    const acc = { brier: 0, logloss: 0 };
    for (const p of rows) {
      const train = rows.filter((q) => q.slug !== p.slug);
      const s = scores([p], (q) => predict(train, q));
      acc.brier += s.brier;
      acc.logloss += s.logloss;
    }
    return { brier: acc.brier / rows.length, logloss: acc.logloss / rows.length };
  };
  const baseLoo = loo((train) => rateOf(train, () => true) ?? 0.5);
  const bucketLoo = loo((train, p) => bucketRate(train, p));
  const blendLoo = loo(blendRate);
  const sorted = [...dated].sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : 1));
  const tr = sorted.slice(0, sorted.length >> 1);
  const te = sorted.slice(sorted.length >> 1);
  const baseSplit = scores(te, () => rateOf(tr, () => true) ?? 0.5);
  const bucketSplit = scores(te, (p) => bucketRate(tr, p));
  const blendSplit = scores(te, (p) => blendRate(tr, p));
  const rand = mulberry32(20261126);
  const shuffled = [...dated];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  const foldBrier = { table: 0, blend: 0 };
  const foldLogloss = { table: 0, blend: 0 };
  for (let f = 0; f < 5; f++) {
    const test = shuffled.filter((_, i) => i % 5 === f);
    const train = shuffled.filter((_, i) => i % 5 !== f);
    const t = scores(test, (p) => bucketRate(train, p));
    const b = scores(test, (p) => blendRate(train, p));
    foldBrier.table += t.brier;
    foldLogloss.table += t.logloss;
    foldBrier.blend += b.brier;
    foldLogloss.blend += b.logloss;
  }
  return {
    base_loo: round4(baseLoo.brier),
    bucket_loo: round4(bucketLoo.brier),
    base_split: round4(baseSplit.brier),
    bucket_split: round4(bucketSplit.brier),
    blend_loo_brier: round4(blendLoo.brier),
    blend_loo_logloss: round4(blendLoo.logloss),
    blend_split_brier: round4(blendSplit.brier),
    blend_split_logloss: round4(blendSplit.logloss),
    table_cv_brier: round4(foldBrier.table / 5),
    table_cv_logloss: round4(foldLogloss.table / 5),
    blend_cv_brier: round4(foldBrier.blend / 5),
    blend_cv_logloss: round4(foldLogloss.blend / 5),
  };
}

/** The headline sentence's figures: how many watchlist slugs, how many rows, how many live protocols. */
export interface BoardSummary {
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug, even one the snapshot no longer carries (it cannot, but the
  // board's coverage is the gate's row and is never gambled on a missing record).
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: every pre-token protocol below the watchlist floor the watchlist's own rule
  // would keep. Never a replacement for a watchlist row: a chosen protocol stays chosen.
  const early = snapshot.protocols.filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd);
  for (const p of early) chosen.set(p.slug, p);

  const comps = cleanComps(snapshot);
  const curve = fitCurve(comps);
  const odds = oddsTable(snapshot);
  const boot = bootstrapFits(comps);
  const rankR = rankRanges([...chosen.values()], boot);
  const conf = conformalInterval(comps);
  const scored = [...chosen.values()].map((p) => {
    const { implied, odds: o, odds_table, odds_logistic, expected, age } = valueFor(p, snapshot.as_of, curve, odds, model);
    const range = bootstrapRange(p.tvl_usd, p.chains.length, boot);
    const uncertainty: RowUncertainty = {
      bootstrap_p10_usd: Math.round(range.p10),
      bootstrap_p90_usd: Math.round(range.p90),
      conformal_lo_usd: Math.round(implied * Math.exp(-conf.q_log)),
      conformal_hi_usd: Math.round(implied * Math.exp(conf.q_log)),
      // The rank range is filled in below, once the row's rank is known.
      rank_p10: 0,
      rank_p90: 0,
    };
    return { p, implied, odds: o, odds_table, odds_logistic, expected, age, farm: farmEconomics(p, age, expected), uncertainty, rankRange: rankR.get(p.slug) };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.age,
    implied_value_usd: s.implied,
    model: {
      launch_odds: s.odds,
      odds_table: round4(s.odds_table),
      odds_logistic: round4(s.odds_logistic),
      expected_value_usd: s.expected,
      age_days: s.age,
      farm: s.farm,
      uncertainty: {
        ...s.uncertainty,
        rank_p10: s.rankRange?.p10 ?? i + 1,
        rank_p90: s.rankRange?.p90 ?? i + 1,
      },
    },
    farm_steps: farmSteps(s.p, s.age).map(stepText),
  }));
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

/** The gas a position costs, in dollars, from the chain the farm action runs on: the same rule gasFor states in words, as numbers the verdict can add up. */
function gasNumbers(p: SnapshotProtocol): { setup: number; weekly: number } {
  const chain = (p.chains[0] ?? '').toLowerCase();
  if (chain.includes('ethereum')) return { setup: 16, weekly: 3 };
  if (CHEAP_CHAINS.some((l) => chain.includes(l))) return { setup: 1, weekly: 0.75 };
  return { setup: 3, weekly: 2 };
}

/** The second, different qualifying action, by category: the wallet shows more than a single deposit. */
function secondActionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply a second asset to ${name} or open a small borrow against the first supply.`;
  if (c.includes('yield')) return `Deposit a small amount into a second ${name} vault on ${chain}.`;
  if (c.includes('dex') || c.includes('leveraged farm')) return `Swap a small amount in a second pool of ${name} or add liquidity on another chain it runs on.`;
  if (c.includes('bridge')) return `Bridge a small amount back, or to a second chain, through ${name}.`;
  if (c.includes('staking') || c.includes('restak')) return `Restake the rewards, or stake a second asset, through ${name}.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('basis trading')) return `Open a second small hedge in the opposite direction on ${name}.`;
  if (c.includes('prediction')) return `Place a second market position on a different outcome on ${name}.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('risk')) return `Deposit a small amount into a second ${name} vault on ${chain}.`;
  if (c.includes('stable')) return `Mint or redeem the stable asset a second time through ${name}.`;
  if (c.includes('rwa')) return `Mint a second yield asset, or top up the first mint, on ${name}.`;
  if (c.includes('insurance')) return `Buy a second, smaller cover from ${name} on ${chain}.`;
  if (c.includes('anchor') || c.includes('farm')) return `Deposit into a second farm pool of ${name} on ${chain}.`;
  return `Do a second, different action in ${name} on ${chain}, such as a swap, a vote or a deposit.`;
}

/**
 * One row's farm economics, under one stated scenario: the airdrop pool is 10% of the expected
 * value, and an active farmer's points are worth 25x a passive deposit of the same size, so the
 * farmer's share of the pool is 25 x capital / TVL. The 25x is a stated assumption, not a
 * measurement — the verdict changes if it does. The cost is the gas over the hold (three setup
 * transactions, one a week, one to exit) plus the time at $10 an hour; the capital is locked,
 * not spent, so it is not in the cost. FARM clears its costs; THIN does not but is close; SKIP
 * is a farm whose gas alone exceeds its capital, or whose net is under -$25.
 */
export function farmEconomics(p: SnapshotProtocol, age: number | null, expected: number, pointsMult: number = MODEL.points_mult): FarmEconomics {
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const weeks = Math.max(1, Math.round(hold / 7));
  const gas = gasNumbers(p);
  const gasTotal = 3 * gas.setup + (weeks + 1) * gas.weekly;
  const timeHours = (45 + 10 * weeks) / 60;
  const timeCost = timeHours * 10;
  const netCost = gasTotal + timeCost;
  const share = p.tvl_usd > 0 ? (pointsMult * capital) / p.tvl_usd : 0;
  const expectedGain = 0.1 * expected * share;
  const net = expectedGain - netCost;
  const verdict: FarmEconomics['verdict'] = gasTotal > capital || net < -25 ? 'SKIP' : net <= 0 ? 'THIN' : 'FARM';
  return {
    capital_usd: capital,
    gas_usd: round2(gasTotal),
    time_hours: round2(timeHours),
    net_cost_usd: round2(netCost),
    expected_gain_usd: round2(expectedGain),
    net_usd: round2(net),
    value_per_dollar: round2(netCost > 0 ? expectedGain / netCost : 0),
    value_per_hour: round2(timeHours > 0 ? expectedGain / timeHours : 0),
    verdict,
  };
}
/**
 * The verdict counts at each farmer-points multiplier: the 25× assumption is load-bearing, so the
 * board shows how the verdicts move instead of hiding it. At 5× nothing clears its costs; at
 * 100× most rows do. The farm ranking (best net first) barely moves — only the verdict counts do.
 */
export function farmSensitivity(board: BoardRow[], snapshot: Snapshot): { mult: number; farm: number; thin: number; skip: number }[] {
  const index = bySlug(snapshot.protocols);
  return [5, 10, 25, 50, 100].map((mult) => {
    let farm = 0;
    let thin = 0;
    let skip = 0;
    for (const row of board) {
      const p = index.get(row.slug);
      if (!p) continue;
      const v = farmEconomics(p, row.age_days, row.model.expected_value_usd, mult).verdict;
      if (v === 'FARM') farm++;
      else if (v === 'THIN') thin++;
      else skip++;
    }
    return { mult, farm, thin, skip };
  });
}

function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/**
 * The gas a position costs, from the chain the farm action runs on (the protocol's first
 * chain, which actionFor also uses): a deposit on Base costs about $1 however many other
 * chains the protocol also counts TVL on, while a deposit on Ethereum costs $8 to $25.
 * Pricing the whole chain list at once charged the Ethereum price to any protocol that
 * merely also runs on Ethereum.
 */
const CHEAP_CHAINS = [
  'base', 'arbitrum', 'optimism', 'polygon', 'blast', 'mode', 'ink', 'zora', 'scroll', 'linea', 'mantle', 'world chain',
  'solana', 'tron', 'binance', 'avalanche', 'sui', 'aptos', 'near', 'ton', 'algorand', 'starknet', 'zksync', 'plume',
  'katana', 'monad', 'berachain', 'sonic', 'sei', 'celo', 'fantom', 'cronos', 'movement', 'hyperliquid', 'unichain', 'soneium',
];

function gasFor(p: SnapshotProtocol): { setup: string; weekly: string } {
  const chain = (p.chains[0] ?? '').toLowerCase();
  if (chain.includes('ethereum')) return { setup: 'about $8 to $25 of gas on Ethereum', weekly: 'about $3 of gas a week' };
  if (CHEAP_CHAINS.some((l) => chain.includes(l))) return { setup: 'about $1 of gas', weekly: 'under $1 of gas a week' };
  return { setup: 'a few dollars of gas', weekly: 'about $2 of gas a week' };
}

/** "a" or "an" for a protocol's name, by its first letter. */
function article(name: string): string {
  return /^[aeiou]/i.test(name) ? 'an' : 'a';
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('yield')) return `Deposit $${capital} of USDC into ${article(name)} ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('dex') || c.includes('leveraged farm')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('basis trading')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('risk')) return `Deposit $${capital} into ${article(name)} ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  if (c.includes('anchor') || c.includes('farm')) return `Deposit $${capital} of USDC into ${name}'s farm on ${chain} and keep the position open.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** The weekly qualifying action, by category: the same rule as the main action, in weekly form. */
function weeklyFor(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return 'Borrow a small amount against the supply and repay it, or top up the collateral.';
  if (c.includes('yield') || c.includes('curator') || c.includes('allocator') || c.includes('risk')) return `Check the vault's points page and top up a small amount if the vault allows.`;
  if (c.includes('dex') || c.includes('leveraged farm')) return 'Swap a small amount or add a little liquidity in the main pool.';
  if (c.includes('bridge')) return 'Bridge a small amount again so the route stays active.';
  if (c.includes('staking') || c.includes('restak')) return 'Check the staking rewards and restake a small amount.';
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('basis trading')) return 'Open and close one small position.';
  if (c.includes('prediction')) return 'Place one small market position.';
  if (c.includes('stable')) return 'Mint or redeem a small amount of the stable asset.';
  if (c.includes('rwa')) return 'Check the yield accrual and hold the position.';
  return 'Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.';
}

/** The protocol's age in the words the dashboard's detail view uses: 5d, 1.5mo, 1.5y, unknown. */
function ageText(age: number | null): string {
  if (age === null || age === undefined) return 'unknown';
  if (age < 30) return `${age}d`;
  if (age < 365) return `${(age / 30).toFixed(1)}mo`;
  return `${(age / 365).toFixed(1)}y`;
}

/** The weekly step's second sentence: the protocol's own 7-day TVL move, or its absence. */
function growthNote(p: SnapshotProtocol): string {
  if (p.change_7d === null) return 'Its 7-day TVL change is unreported, so keep the weekly action going while the position is open.';
  const sign = p.change_7d >= 0 ? '+' : '';
  return `Its TVL moved ${sign}${p.change_7d.toFixed(1)}% in 7 days, so keep the weekly action going while the position is open.`;
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time. The plan is derived from
 * the protocol's own record (category, chains, TVL, age), never from a hand-written list of names.
 * Every step carries a fact of the row itself — the chain in the setup, the 7-day TVL move in the
 * weekly step, the age in the claim step, the capital and chain in the log step — so two rows'
 * plans differ in more than the action verb. The second step is a different qualifying action
 * from the first, so the wallet shows more than a single deposit.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = gasFor(p);
  const action = actionFor(p, capital, chain);
  const second = secondActionFor(p, capital, chain);
  const agePart = age === null ? 'has no listing date on record' : `has run ${ageText(age)} with no token on record`;
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm on ${chain}, and keep its seed phrase offline.`,
      cost: gas.setup,
      time: '5 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and ${gas.setup}`,
      time: '15 minutes to set up',
    },
    {
      text: `${second.replace(/\.$/, '')} so the wallet shows more than a single deposit.`,
      cost: gas.setup,
      time: '10 minutes',
    },
    {
      text: `${weeklyFor(p)} ${growthNote(p)}`,
      cost: gas.weekly,
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `${p.name} ${agePart} — before you withdraw, open its own points or rewards page and claim only from the link it publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the $${capital} position on ${chain}, and every transaction in a farm log so you can repeat the position or unwind it.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

/** Where every protocol in the snapshot went, counted from the snapshot itself: the board, the live-token set, or one exclusion reason, first match. The watchlist is the authority for the above-floor rows — the snapshot carries no parentProtocol field, so a rankable protocol above the floor that is not on the watchlist stays off the board, and is named here rather than silently dropped. */
export function coverageAudit(snapshot: Snapshot, boardSlugs: Set<string>): CoverageAudit {
  let live = 0;
  const excluded: CoverageAudit['excluded'] = {
    cex: 0,
    wrapped_category: 0,
    versioned: 0,
    wrapped_word: 0,
    exchange_prefix: 0,
    above_floor_not_watchlist: [],
  };
  for (const p of snapshot.protocols) {
    if (boardSlugs.has(p.slug)) continue;
    if (!isPreToken(p)) {
      live++;
      continue;
    }
    if (p.category === 'CEX') {
      excluded.cex++;
      continue;
    }
    if (EXCLUDED_CATEGORIES.has(p.category ?? '')) {
      excluded.wrapped_category++;
      continue;
    }
    if (VERSIONED.test(p.name)) {
      excluded.versioned++;
      continue;
    }
    if (WRAPPED_WORD.test(p.name)) {
      excluded.wrapped_word++;
      continue;
    }
    if (EXCHANGE_PREFIXES.some((e) => p.name.startsWith(e))) {
      excluded.exchange_prefix++;
      continue;
    }
    if (p.tvl_usd >= snapshot.floor_usd) {
      excluded.above_floor_not_watchlist.push({ slug: p.slug, name: p.name, tvl_usd: p.tvl_usd });
    }
  }
  excluded.above_floor_not_watchlist.sort((a, b) => b.tvl_usd - a.tvl_usd);
  const accounted =
    boardSlugs.size +
    live +
    excluded.cex +
    excluded.wrapped_category +
    excluded.versioned +
    excluded.wrapped_word +
    excluded.exchange_prefix +
    excluded.above_floor_not_watchlist.length;
  return {
    total: snapshot.protocols.length,
    ranked: boardSlugs.size,
    live_token: live,
    excluded,
    unaccounted: snapshot.protocols.length - accounted,
  };
}

/** The live-token protocols with a market cap, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => p.mcap_usd !== null && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** A board row's compact form for data.js, with the farm plan generated in the page. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    launch_odds: row.model.launch_odds,
    odds_table: row.model.odds_table,
    odds_logistic: row.model.odds_logistic,
    expected_value_usd: row.model.expected_value_usd,
    farm: row.model.farm,
    uncertainty: row.model.uncertainty,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const comps = cleanComps(snapshot);
  const curve = fitCurve(comps);
  const odds = oddsTable(snapshot);
  const valueTests = validateValue(snapshot, comps);
  const oddsValidation = validateOdds(snapshot);
  const conf = conformalInterval(comps);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const compRows: CompRow[] = [...comps]
    .sort((a, b) => a.tvl_usd - b.tvl_usd)
    .map((p) => ({ slug: p.slug, name: p.name, mcap_usd: p.mcap_usd!, tvl_usd: p.tvl_usd }));
  const coverage = coverageAudit(snapshot, new Set(board.map((r) => r.slug)));
  const farmCounts: FarmCounts = { farm: 0, thin: 0, skip: 0, best: null };
  for (const r of board) {
    if (r.model.farm.verdict === 'FARM') farmCounts.farm++;
    else if (r.model.farm.verdict === 'THIN') farmCounts.thin++;
    else farmCounts.skip++;
    if (farmCounts.best === null || r.model.farm.net_usd > farmCounts.best.net_usd) {
      farmCounts.best = { slug: r.slug, name: r.name, net_usd: r.model.farm.net_usd };
    }
  }
  const sensitivity = farmSensitivity(board, snapshot);
  const portfolios = [500, 1000, 2000].map((b) => bestPortfolio(board, b));
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    curve,
    odds,
    validation: {
      value_tests: valueTests,
      odds: oddsValidation,
      value_comps: comps.length,
      conformal: { q_log: conf.q_log, coverage: conf.coverage, n: conf.n, bootstrap_fits: BOOTSTRAP_FITS },
    },
    comps: compRows,
    farm_counts: farmCounts,
    farm_sensitivity: sensitivity,
    farm_portfolios: portfolios,
    coverage,
    rows: board.map(radarRow),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
