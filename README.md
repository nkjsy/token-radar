# Token Radar

A token-launch radar for the make.fun bounty of the same name: read the sealed DefiLlama
snapshot of every protocol, find the ones that still record no token and are not a wrapped,
staked or bridged product of one that trades, rank them by what a launch would be worth, and
hand in a dashboard showing the board, a detail view per protocol, and the steps to farm it.

## Model (radar-5)

Implied value follows only from the snapshot's own figures, and every term in it earned its
place on two blind tests — leave-one-out and a walk-forward split over the live-token
comparables. The tests run on every run and their numbers are printed in the dashboard, so
what follows is the snapshot's own verdict, not a claim:

```
implied  = exp(a + b x ln TVL)          (a, b fitted on every run, never written in by hand)
expected = implied x launch odds
```

- **Fitted curve** — log(market cap) = 9.11 + 0.39 × log(TVL), least squares over the 92
  live-token comparables (a market cap over $0 and TVL over $0, not an exchange, a versioned
  pool or a wrapped, staked or bridged product). R² 0.10: bigger protocols trade at lower
  multiples, so the curve values size sub-linearly. Held out it beats the flat global median
  (1.18 vs 1.54 leave-one-out, 0.74 vs 1.51 walk-forward, median |log error|) and the
  per-category median that radar-4 used (1.71 / 1.62).
- **Launch odds** — the share of dated protocols of the same age that already record a token
  (532 dated protocols, base rate 49%): 25% under 180 days, 36% at 180–730 days, 56% at
  730–1,100 days, 82% over 1,100 days; unknown age takes the base rate. The age bucket beats
  the base rate on both blind tests (Brier 0.213 vs 0.251 leave-one-out, 0.287 vs 0.326 on the
  time split).
- **Expected value** — implied × launch odds. The board ranks by implied value; the Odds and
  Expected columns sort either way.
- **Terms tested and not kept** — the per-category median multiple, the 7-day growth
  multiplier, the maturity multiplier and the chain-count term. Growth and age each gain at
  most 0.02 on one test and lose the other; chain count gains 0.02 and 0.01, inside the noise
  margin, and loses leave-one-out outright on the full comparable set. Growth is still shown
  on every row — a fact of the protocol, just not a pricing input the evidence supports.
- **Farm plans** — seven steps: the action follows the protocol's category (a vault deposit for a yield
  protocol, liquidity for a DEX, a supply for a lender), then a second, different qualifying action
  so the wallet shows more than a single deposit, then the weekly step, the hold, the claim and the
  log. The gas is priced on the chain the action runs on, and the weekly step is the same rule in
  weekly form. Every step carries a fact of the row itself — the chain in the setup, the 7-day TVL
  move in the weekly step, the age in the claim step, the capital and chain in the log step — so
  two rows' plans differ in more than the action verb.
- **Uncertainty** — the implied value is a point on a fitted curve, not a measurement, so every row
  carries two 80% ranges: a bootstrap p10–p90 over 200 refits of the curve on resampled comparables
  (fixed seed, so the ranges are the same on every run), and a conformal interval from leave-one-out
  residuals. The conformal interval covers 81.5% of the held-out comparables' true market caps (75 of
  92) — measured, not assumed — and the bootstrap range is the narrower of the two, because it
  measures only how much the curve itself moves.
  expected value, and an active farmer's points are worth 25× a passive deposit of the same size,
  so the farmer's share of the pool is 25 × capital / TVL. The cost is the gas over the hold (three
  setup transactions, one a week, one to exit, priced by chain) plus the time at $10 an hour; the
  capital is locked, not spent. FARM clears its costs, THIN does not but is close, SKIP is a farm
  whose gas alone exceeds its capital or whose net is under −$25. 33 of 178 rows clear their costs;
  the best farm is MetalX Swap (+$44.11 net, rank 157) — the top of the board is not always the best
  farm. The 25× is a stated assumption, not a measurement; the verdict changes if it does.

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
- `dashboard/` — the page: `index.html`, `app.css`, `app.js`.
- `vendor/makefun-board.ts` — make.fun's dashboard-dossier library, copied from the kit.
- `screenshots/` — three pictures of the page: the board, a detail view, a filtered view.
