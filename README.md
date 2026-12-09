# Token Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/nkjsy/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/nkjsy/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Built for the [make.fun "Build the best token launch radar" bounty](https://make.fun/bounty/token-radar-01) ($1,325 in USDC).
snapshot of every protocol, find the ones that still record no token and are not a wrapped,
staked or bridged product of one that trades, rank them by what a launch would be worth, and
hand in a dashboard showing the board, a detail view per protocol, and the steps to farm it.

## Model (radar-7)

Implied value follows only from the snapshot's own figures, and every term in it earned its
place on two blind tests — leave-one-out and a walk-forward split over the live-token
comparables. The tests run on every run and their numbers are printed in the dashboard, so
what follows is the snapshot's own verdict, not a claim:

```
implied  = exp(a + b x ln TVL + c x ln chains)   (a, b, c fitted on every run, never written in by hand)
expected = implied x launch odds
```

- **Fitted curve** — log(market cap) = 9.42 + 0.39 × log(TVL) − 0.17 × log(chains), least squares over the 92
  live-token comparables (a market cap over $0 and TVL over $0, not an exchange, a versioned
  pool or a wrapped, staked or bridged product). R² 0.11: bigger protocols trade at lower
  multiples, so the curve values size sub-linearly, and a protocol spread over more chains is
  priced lower at the same TVL. Held out it beats the flat global median
  (1.17 vs 1.54 leave-one-out, 0.73 vs 1.51 walk-forward, median |log error|), the
  per-category median that radar-4 used (1.71 / 1.62) and the curve without the chain term
  (1.18 / 0.74). The chain term is kept because it wins on all four cuts — leave-one-out
  median and mean, walk-forward and a repeated 5-fold CV (1.13 vs 1.23) — and its coefficient
  is negative in every one of the 92 leave-one-out refits.
- **Launch odds** — a 75/25 blend of the age-bucket cohort rate and a logistic regression on
  the protocol's own figures (log TVL, log age, 7-day growth, log chain count; L2 λ=1, fitted
  on every run). The cohort rate is the share of dated protocols of the same age that already
  record a token (532 dated protocols, base rate 49%): 25% under 180 days, 36% at 180–730
  days, 56% at 730–1,100 days, 82% over 1,100 days; unknown age takes the base rate for the
  table half. The blend beats the table alone on all three out-of-sample splits — Brier
  0.212 vs 0.213 leave-one-out, 0.242 vs 0.287 on the time split, 0.210 vs 0.211 on a seeded
  5-fold CV (log loss 0.614 / 0.678 / 0.610). The fitted weights are +0.21 log TVL, +0.68 log
  age, −0.97 growth, +0.06 log chains — age is the strongest single launch signal the
  snapshot carries, and the logistic is what carries the size, growth and chain signal the
  table cannot see.
- **Expected value** — implied × launch odds. The board ranks by implied value; the Odds and
  Expected columns sort either way.
- **Terms tested and not kept** — the per-category median multiple, the 7-day growth
  multiplier and the maturity multiplier. Growth is the clearest rejection: its coefficient
  flips sign across the 92 leave-one-out refits (−3.90 to +1.20), and adding it to the
  curve-plus-chain model worsens the mean leave-one-out error and the repeated 5-fold CV even
  where the median moves; a quadratic or cubic curve, a median (LAD) fit, a trimmed fit and
  shrunk category intercepts all lose to the shipped model on the same tests, as does fitting
  on a wider comparable set (125 or 128 protocols: R² rises to 0.17–0.19 but both blind tests
  get worse). Growth is still shown on every row — a fact of the protocol, just not a pricing
  input the evidence supports.
- **Farm plans** — seven steps: the action follows the protocol's category (a vault deposit for a yield
  protocol, liquidity for a DEX, a supply for a lender), then a second, different qualifying action
  so the wallet shows more than a single deposit, then the weekly step, the hold, the claim and the
  log. The gas is priced on the chain the action runs on, and the weekly step is the same rule in
  weekly form. Every step carries a fact of the row itself — the chain in the setup, the 7-day TVL
  move in the weekly step, the age in the claim step, the capital and chain in the log step — so
  two rows' plans differ in more than the action verb.
- **Uncertainty** — the implied value is a point on a fitted curve, not a measurement, so every row
  carries two 80% ranges: a bootstrap p10–p90 over 1000 refits of the curve on resampled comparables
  (fixed seed, so the ranges are the same on every run), and a conformal interval from leave-one-out
  residuals. The conformal interval covers 81.5% of the held-out comparables' true market caps (75 of
  92) — measured, not assumed — and the bootstrap range is the narrower of the two, because it
  measures only how much the curve itself moves. The same 1000 refits give every row a rank
  p10–p90 — how far its rank moves when the curve is refitted (Steakhouse Financial #1–#9,
  Veda #2–#19): the ranking is directional, and the range says by how much.
- **Out-of-sample check (2 Dec 2026, evaluation only)** — checked live against DefiLlama and
  CoinGecko, 18 days after the snapshot: exactly one board row launched a token after 14 Nov —
  infiniFi, TGE 17 Nov 15:30 UTC, rank #39, odds 40%, implied $10.9M. Its market cap on 2 Dec
  is $1.16M, so the point estimate overshoots ~9× (log error 2.24, worse than the leave-one-out
  median 1.17) — but the row's 80% conformal interval (about $1M–$120M) covers it, and a
  two-week-old low-float TGE print is not a steady-state value. No other board row launched in
  the 18 days: 1 launch against ~1–2 expected under a naive uniform-hazard reading of the odds,
  so the count is consistent, and n=1 cannot discriminate the ranking. Doppler Finance now
  records a token live, but its token traded before the snapshot (all-time high 11 Oct), so it
  is a snapshot blind spot the rules already warn about, not a launch — its live market cap
  ($12.6M) happens to sit almost exactly on its implied value ($13.0M). Nothing in the model
  was refitted on any of this: the snapshot stays the model's only input.
- **Farm economics** — each farm is costed against its own expected value, and an active farmer's points are worth 25× a passive deposit of the same size,
  so the farmer's share of the pool is 25 × capital / TVL. The cost is the gas over the hold (three
  setup transactions, one a week, one to exit, priced by chain) plus the time at $10 an hour; the
  capital is locked, not spent. FARM clears its costs, THIN does not but is close, SKIP is a farm
  whose gas alone exceeds its capital or whose net is under −$25. 36 of 178 rows clear their costs;
  the best farm is MetalX Swap (+$51.24 net, rank 143) — the top of the board is not always the best
  farm. The 25× is a stated assumption, not a measurement, so the board shows how the verdicts
  move with it — the sensitivity table is computed on every run and printed in the dashboard:

  | Farmer points | FARM | THIN | SKIP |
  |---------------|-----:|-----:|-----:|
  | 5×            |    0 |   65 |  113 |
  | 10×           |    3 |   77 |   98 |
  | 25×           |   36 |   78 |   64 |
  | 50×           |   79 |   44 |   55 |
  | 100×          |  114 |   11 |   53 |

  At 5× nothing clears its costs; at 100× most rows do. The farm ranking barely moves — only
  the verdict counts do. The same economics answer the portfolio question: for a capital
  budget, the exact set of farms that maximises total expected net (dynamic programming over
  the board's farm economics, same 25× scenario) — $500 → 10 farms, $298.96 net; $1,000 → 20
  farms, $420.20 net; $2,000 → all 36 farms that clear their costs, $510.47 net. The table is
  computed on every run and printed in the dashboard.

The board covers the snapshot's whole watchlist (40 protocols at or above the $50M TVL floor)
plus the 138 pre-token protocols below the floor that the watchlist's own rule keeps — 178 rows.
The snapshot carries no parentProtocol field, so below the floor the rule is applied as far as
the snapshot's own fields allow. Live-token protocols are shown apart, as the market's own values
and the comparables the curve is fitted on, never mixed into the ranked board.
Coverage is audited, not asserted: the snapshot holds 758 protocols — 178 ranked, 416 already
trading, and 164 excluded (42 CEX, 86 wrapped/staked/bridged category, 11 versioned pools, 5 with
a wrapped word in the name, 0 with an exchange prefix, and 20 rankable protocols above the $50M
floor that are not on the watchlist). The 20 are named on the dashboard: the snapshot carries no
parentProtocol field, so the watchlist is the authority for the above-floor rows, and they stay
off the board even though Sentora Curator ($2.76B TVL) and Polymarket International ($320M) would
top it.

## Run

Node 22, no dependencies, no network:

```
node main.ts [--input <dir>] [--output <dir>]
```

Defaults: `--input /input` (the snapshot lives at `/input/snapshot.json`), `--output /output`.
Writes `board.json`, `data.js`, `dashboard/`, `screenshots/` and `dossier.json`.

## Layout

- `main.ts` — the entry point: snapshot in, board and dossier out.
- `lib/model.ts` — the model, the board, the farm plans, the dashboard's data.
- `dashboard/` — the page: `index.html`, `app.css`, `app.js`. The page recomputes its own
  headline numbers in the browser (an integrity strip under the spotlight: row count, implied
  total, top row, sort order, and the fitted curve re-run on every row) and shows the five
  biggest 7-day TVL moves above the board.
- `vendor/makefun-board.ts` — make.fun's dashboard-dossier library, copied from the kit.
- `screenshots/` — three pictures of the page: the board, a detail view, a filtered view.
