# Token Radar

A token-launch radar for the make.fun bounty of the same name: read the sealed DefiLlama
snapshot of every protocol, find the ones that still record no token and are not a wrapped,
staked or bridged product of one that trades, rank them by what a launch would be worth, and
hand in a dashboard showing the board, a detail view per protocol, and the steps to farm it.

## Model (radar-4)

Implied value follows only from the snapshot's own figures:

```
implied = TVL x category multiple x growth x maturity
```

- **Category multiple** — the median market-cap-per-TVL of the live-token protocols in the
  same category (at least 3 comparables), else the global median; clamped to 0.01–2.00.
  The floor is 0.01, not 0.05: it keeps a thinly-traded category from scoring near zero
  without inflating it — the Onchain Capital Allocator median is 0.006, and a 0.05 floor
  priced its protocols 8× above their own comparables.
- **Growth** — 7-day TVL change, clamped to −60%…+120%, weighted 0.5.
- **Maturity** — 0.60 + age/1095 × 0.40; age unknown counts as 365 days.
- **Farm plans** — the action follows the protocol's category (a vault deposit for a yield
  protocol, liquidity for a DEX, a supply for a lender), the gas is priced on the chain the
  action runs on, and the weekly step is the same rule in weekly form. Every step carries a
  fact of the row itself — the chain in the setup, the 7-day TVL move in the weekly step, the
  age in the claim step, the capital and chain in the log step — so two rows' plans differ in
  more than the action verb.

The board covers the snapshot's whole watchlist (40 protocols at or above the $50M TVL floor)
plus the 138 pre-token protocols below the floor that the watchlist's own rule keeps — 178 rows.
The snapshot carries no parentProtocol field, so below the floor the rule is applied as far as
the snapshot's own fields allow. Live-token protocols are shown apart, as the market's own values
and the comparables the multiples come from, never mixed into the ranked board.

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
