// Token Radar's page: the board, its filters, the model panel, and one detail view per protocol.
//
// Everything on this page comes from window.RADAR (data.js, written by main.ts from the sealed
// snapshot). No fetch, no network, no outside script. The farm plan below is generated from the
// same rule main.ts uses, so the plan the detail view shows is the plan board.json carries:
// capital from the protocol's TVL, the action from its category, the gas from its chains, the
// hold from its age. Nothing is written in by hand for any one protocol. The implied value is
// recomputed here from the fitted curve in window.RADAR, so the number the page shows is the
// number board.json carries, by the same arithmetic.

const D = window.RADAR;
const $ = (id) => document.getElementById(id);
const fmtInt = (n) => n.toLocaleString('en-US');
function fmtMoney(n) {
  if (n >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${Math.round(n)}`;
}
/** Exact dollars, for the farm verdict's small numbers: $18.25, -$11.76. */
function fmtUsd(n) {
  return `${n < 0 ? '-$' : '$'}${Math.abs(n).toFixed(2)}`;
}
function fmtPct(v) {
  if (v === null || v === undefined) return '—';
  return `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`;
}
function fmtAge(days) {
  if (days === null || days === undefined) return 'unknown';
  if (days < 30) return `${days}d`;
  if (days < 365) return `${(days / 30).toFixed(1)}mo`;
  return `${(days / 365).toFixed(1)}y`;
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------------------------------------------------------------- the farm plan (same rule as main.ts)

function capitalFor(row) {
  if (row.tvl_usd >= 5e9) return 250;
  if (row.tvl_usd >= 1e9) return 150;
  if (row.tvl_usd >= 1e8) return 100;
  return 50;
}
function holdDaysFor(age) {
  if (age === null || age === undefined) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}
const CHEAP_CHAINS = ['base', 'arbitrum', 'optimism', 'polygon', 'blast', 'mode', 'ink', 'zora', 'scroll', 'linea', 'mantle', 'world chain', 'solana', 'tron', 'binance', 'avalanche', 'sui', 'aptos', 'near', 'ton', 'algorand', 'starknet', 'zksync', 'plume', 'katana', 'monad', 'berachain', 'sonic', 'sei', 'celo', 'fantom', 'cronos', 'movement', 'hyperliquid', 'unichain', 'soneium'];
function gasFor(row) {
  const chain = ((row.chains && row.chains[0]) || '').toLowerCase();
  if (chain.includes('ethereum')) return { setup: 'about $8 to $25 of gas on Ethereum', weekly: 'about $3 of gas a week' };
  if (CHEAP_CHAINS.some((l) => chain.includes(l))) return { setup: 'about $1 of gas', weekly: 'under $1 of gas a week' };
  return { setup: 'a few dollars of gas', weekly: 'about $2 of gas a week' };
}
function article(name) {
  return /^[aeiou]/i.test(name) ? 'an' : 'a';
}
function actionFor(row, capital, chain) {
  const c = (row.category || '').toLowerCase();
  const name = row.name;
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
function weeklyFor(row) {
  const c = (row.category || '').toLowerCase();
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
function growthNote(row) {
  if (row.change_7d === null || row.change_7d === undefined) return 'Its 7-day TVL change is unreported, so keep the weekly action going while the position is open.';
  return `Its TVL moved ${fmtPct(row.change_7d)} in 7 days, so keep the weekly action going while the position is open.`;
}
function secondActionFor(row, capital, chain) {
  const c = (row.category || '').toLowerCase();
  const name = row.name;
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

function farmSteps(row) {
  const chain = (row.chains && row.chains[0]) || 'its main chain';
  const capital = capitalFor(row);
  const hold = holdDaysFor(row.age_days);
  const gas = gasFor(row);
  const action = actionFor(row, capital, chain);
  const second = secondActionFor(row, capital, chain);
  const agePart = row.age_days === null || row.age_days === undefined ? 'has no listing date on record' : `has run ${fmtAge(row.age_days)} with no token on record`;
  const steps = [
    { text: `Use a fresh wallet that holds only the funds you plan to farm on ${chain}, and keep its seed phrase offline.`, cost: gas.setup, time: '5 minutes' },
    { text: action, cost: `$${capital} of capital and ${gas.setup}`, time: '15 minutes to set up' },
    { text: `${second.replace(/\.$/, '')} so the wallet shows more than a single deposit.`, cost: gas.setup, time: '10 minutes' },
    { text: `${weeklyFor(row)} ${growthNote(row)}`, cost: gas.weekly, time: '10 minutes a week' },
    { text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`, cost: `the $${capital} stays in the position`, time: `${hold} days` },
    { text: `${row.name} ${agePart} — before you withdraw, open its own points or rewards page and claim only from the link it publishes.`, cost: 'no fee to check, and never pay to claim', time: '10 minutes' },
    { text: `Write the wallet, the $${capital} position on ${chain}, and every transaction in a farm log so you can repeat the position or unwind it.`, cost: 'nothing but the log', time: '5 minutes' },
  ];
  return steps.map((s) => `${s.text} Cost: ${s.cost}. Time: ${s.time}.`);
}

// ---------------------------------------------------------------- state and the board

const state = {
  tab: 'pre', q: '', category: '', chain: '', mintvl: 0,
  sort: 'rank', sortDir: 1,
};

/** The curve's implied value for a row, recomputed from the fitted curve: exp(a + b x ln TVL + c x ln chains). */
function impliedFor(row) {
  if (!(row.tvl_usd > 0)) return 1;
  const chains = Math.max(1, (row.chains || []).length);
  return Math.max(1, Math.round(Math.exp(D.curve.intercept + D.curve.slope * Math.log(row.tvl_usd) + (D.curve.chain_coef || 0) * Math.log(chains))));
}

function currentRows() {
  const base = state.tab === 'pre' ? D.rows : D.live;
  let rows = base.filter((r) => {
    if (state.tab === 'pre') {
      if (state.q && !(r.name.toLowerCase().includes(state.q) || r.slug.toLowerCase().includes(state.q))) return false;
      if (state.category && (r.category || 'Other') !== state.category) return false;
      if (state.chain && !(r.chains || []).includes(state.chain)) return false;
      if (r.tvl_usd < state.mintvl) return false;
    } else if (state.q && !(r.name.toLowerCase().includes(state.q) || r.slug.toLowerCase().includes(state.q))) return false;
    return true;
  });
  if (state.tab === 'pre') {
    rows.sort((a, b) => {
      const k = state.sort;
      const av = k === 'name' ? a.name : k === 'category' ? (a.category || '') : k === 'tvl' ? a.tvl_usd : k === 'growth' ? (a.change_7d ?? -1e9) : k === 'odds' ? a.launch_odds : k === 'expected' ? a.expected_value_usd : k === 'implied' ? a.implied_value_usd : a.rank;
      const bv = k === 'name' ? b.name : k === 'category' ? (b.category || '') : k === 'tvl' ? b.tvl_usd : k === 'growth' ? (b.change_7d ?? -1e9) : k === 'odds' ? b.launch_odds : k === 'expected' ? b.expected_value_usd : k === 'implied' ? b.implied_value_usd : b.rank;
      const c = typeof av === 'string' ? av.localeCompare(bv) : av - bv;
      return c * state.sortDir;
    });
  } else {
    rows.sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0));
  }
  return rows;
}

function renderSpotlight() {
  const top = [...D.rows].sort((a, b) => b.implied_value_usd - a.implied_value_usd).slice(0, 10);
  $('spotlight').innerHTML = top.map((r) => `
    <button class="spot-card" data-slug="${esc(r.slug)}" type="button">
      <span class="r">#${r.rank}</span>
      <span class="n">${esc(r.name)}</span>
      <span class="v">${fmtMoney(r.implied_value_usd)}</span>
      <span class="c">${esc(r.category || 'Other')} · TVL ${fmtMoney(r.tvl_usd)} · ${(r.launch_odds * 100).toFixed(0)}% launch odds</span>
    </button>`).join('');
}

function renderBoard() {
  const rows = currentRows();
  const live = state.tab === 'live';
  document.querySelector('#board thead tr').children[7].textContent = live ? 'Market cap' : 'Implied';
  $('rows').innerHTML = rows.map((r) => {
    const last = live ? fmtMoney(r.mcap_usd ?? 0) : fmtMoney(r.implied_value_usd);
    const cls = (r.change_7d ?? 0) >= 0 ? 'up' : 'down';
    return `<tr data-slug="${esc(r.slug)}" data-live="${live ? 1 : 0}">
      <td><span class="rank${live ? '' : r.rank <= 3 ? ' top' : ''}">${live ? '—' : r.rank}</span></td>
      <td><b>${esc(r.name)}</b><br><span class="sub">${esc((r.chains || []).slice(0, 3).join(', '))}</span></td>
      <td><span class="pill">${esc(r.category || 'Other')}</span></td>
      <td class="num">${fmtMoney(r.tvl_usd)}</td>
      <td class="num ${cls}">${fmtPct(r.change_7d)}</td>
      <td class="num">${live ? '—' : `${(r.launch_odds * 100).toFixed(0)}%`}</td>
      <td class="num">${live ? '—' : fmtMoney(r.expected_value_usd)}</td>
      <td class="num"><b>${last}</b></td>
    </tr>`;
  }).join('');
  $('count').textContent = live
    ? `${rows.length} live-token protocols with a market cap, by market cap — the market's own values, shown as comparables.`
    : `${rows.length} of ${D.rows.length} pre-token protocols · ranked by implied value · snapshot ${D.as_of}`;
  $('foot-note').textContent = live
    ? 'Live tokens already trade: they are the comparables the fitted curve is built from, not farm targets.'
    : `The watchlist (${D.watchlist_size} protocols at or above the $${fmtInt(D.floor_usd)} TVL floor) is the floor: every one of them is on the board, plus ${D.early_size} early rows below the floor that the same rule keeps.`;
}

// ---------------------------------------------------------------- the model panel

function renderModel() {
  const c = D.curve;
  const v = D.validation;
  const o = v.odds;
  const vt = (config) => v.value_tests.find((t) => t.config === config);
  const curve = vt('curve');
  const shipped = vt('curve+chain');
  const cat = vt('category');
  const flat = vt('flat');
  const top = D.rows[0];
  const fc = D.farm_counts;
  const cf = D.validation.conformal;
  $('model-list').innerHTML = `
    <li><b>Fitted curve</b> — log(market cap) = ${c.intercept.toFixed(2)} + ${c.slope.toFixed(2)} × log(TVL) ${c.chain_coef >= 0 ? '+' : '−'} ${Math.abs(c.chain_coef).toFixed(2)} × log(chains), least squares over ${c.comps} live-token comparables (clean comparables only). R² ${c.r2.toFixed(2)}: size is priced sub-linearly, and a protocol spread over more chains is priced lower at the same TVL.</li>
    <li><b>Launch odds</b> — a 75/25 blend of the age-bucket cohort rate (${D.odds.dated} dated; base rate ${(D.odds.base_rate * 100).toFixed(0)}%: 25% under 180 days, 82% over 1,100 days) and a logistic regression on the protocol's own log TVL, log age, 7-day growth and log chain count (L2 λ=1). The blend beats the table alone on all three out-of-sample splits: Brier ${o.blend_loo_brier.toFixed(3)} vs ${o.bucket_loo.toFixed(3)} leave-one-out, ${o.blend_split_brier.toFixed(3)} vs ${o.bucket_split.toFixed(3)} on the time split, ${o.blend_cv_brier.toFixed(3)} vs ${o.table_cv_brier.toFixed(3)} on 5-fold CV (log loss ${o.blend_loo_logloss.toFixed(3)} / ${o.blend_split_logloss.toFixed(3)} / ${o.blend_cv_logloss.toFixed(3)}).</li>
    <li><b>Expected value</b> — implied × launch odds. The board ranks by implied value; sort the Odds or Expected column to re-rank by either.</li>
    <li><b>Validation</b> — held out, median |log error| (lower is better): the curve + chain count ${shipped.loo.toFixed(2)} leave-one-out and ${shipped.walk_forward.toFixed(2)} walk-forward, against the curve alone ${curve.loo.toFixed(2)} / ${curve.walk_forward.toFixed(2)}, the flat median ${flat.loo.toFixed(2)} / ${flat.walk_forward.toFixed(2)} and the per-category median (radar-4) ${cat.loo.toFixed(2)} / ${cat.walk_forward.toFixed(2)}. The chain term is kept: it wins leave-one-out, walk-forward and a repeated 5-fold CV against the curve alone, and its coefficient is negative in every leave-one-out refit. Growth and age terms failed the same tests.</li>
    <li><b>Uncertainty</b> — the implied value is a point on a fitted curve, not a measurement: the 80% conformal interval (leave-one-out residuals, ${cf.n} comparables) covers ${(cf.coverage * 100).toFixed(1)}% of held-out market caps, and the bootstrap p10–p90 over ${cf.bootstrap_fits} refits of the curve is shown per row in the detail view — as is the row's rank p10–p90 over the same refits, how far its rank moves when the curve is refitted.</li>
    <li><b>Farm economics</b> — every row is costed: gas over the hold plus time at $10 an hour, against the expected gain of a 10% airdrop pool times an active farmer's share (25× a passive deposit, a stated assumption). ${fc.farm} of ${D.rows.length} rows clear their costs, ${fc.thin} are thin and ${fc.skip} are not worth farming; the best farm is ${esc(fc.best.name)} (${fc.best.net_usd >= 0 ? '+' : ''}${fmtUsd(fc.best.net_usd)} net). The top of the board is not always the best farm.
      <table class="v-table mini" style="margin-top: 8px;"><tr><th>Farmer points</th><th class="num">FARM</th><th class="num">THIN</th><th class="num">SKIP</th></tr>${D.farm_sensitivity.map((r) => `<tr><td class="num">${r.mult}×</td><td class="num">${r.farm}</td><td class="num">${r.thin}</td><td class="num">${r.skip}</td></tr>`).join('')}<tr><td colspan="4" class="sub">Verdicts at each points multiplier — the 25× is load-bearing: at 5× nothing clears its costs, at 100× most rows do. The farm ranking barely moves; only the verdict counts do.</td></tr></table>
      <table class="v-table mini" style="margin-top: 8px;"><tr><th>Budget</th><th class="num">Farms</th><th class="num">Capital</th><th class="num">Expected net</th></tr>${D.farm_portfolios.map((p) => `<tr><td class="num">$${p.budget_usd}</td><td class="num">${p.farms}</td><td class="num">$${p.capital_usd}</td><td class="num">${p.expected_net_usd >= 0 ? '+' : ''}${fmtUsd(p.expected_net_usd)}</td></tr>`).join('')}<tr><td colspan="4" class="sub">Best portfolio by budget — the exact set of farms that maximises total expected net for the capital, under the same 25× scenario. At $1,000: ${[...D.farm_portfolios[1].picks].sort((a, b) => b.net_usd - a.net_usd).slice(0, 5).map((p) => esc(p.name)).join(', ')} and ${D.farm_portfolios[1].farms - 5} more.</td></tr></table></li>
    <li><b>Top row</b> — ${esc(top.name)} at ${fmtMoney(top.implied_value_usd)} implied, ${fmtMoney(top.expected_value_usd)} expected; the board's implied values run from ${fmtMoney(D.rows[0].implied_value_usd)} down to ${fmtMoney(D.rows[D.rows.length - 1].implied_value_usd)}.</li>`;
  $('odds-table').innerHTML = `<tr><th>Age</th><th class="num">Launch odds</th><th class="num">Protocols</th></tr>` +
    D.odds.buckets.map((b) => `<tr><td>${esc(b.label)}</td><td class="num">${(b.rate * 100).toFixed(0)}%</td><td class="num">${b.n}</td></tr>`).join('') +
    `<tr><td>Base rate</td><td class="num">${(D.odds.base_rate * 100).toFixed(0)}%</td><td class="num">${D.odds.dated}</td></tr>`;
  const label = { flat: 'Flat global median', category: 'Per-category median (radar-4)', curve: 'Fitted curve (radar-5)', 'curve+growth': 'Curve + growth', 'curve+age': 'Curve + age', 'curve+chain': 'Curve + chain count' };
  $('validation-table').innerHTML = `<tr><th>Model</th><th class="num">Leave-one-out</th><th class="num">Walk-forward</th></tr>` +
    v.value_tests.map((t) => `<tr><td>${esc(label[t.config] || t.config)}</td><td class="num">${t.loo.toFixed(2)}</td><td class="num">${t.walk_forward.toFixed(2)}</td></tr>`).join('') +
    `<tr><td colspan="3" class="sub">Median |log error| on ${v.value_comps} live-token comparables; lower is better. Odds: Brier score, base rate ${v.odds.base_loo.toFixed(3)} vs age buckets ${v.odds.bucket_loo.toFixed(3)} leave-one-out, ${v.odds.base_split.toFixed(3)} vs ${v.odds.bucket_split.toFixed(3)} on the time split. The 75/25 blend with the logistic beats the table on all three splits — Brier ${v.odds.blend_loo_brier.toFixed(3)} / ${v.odds.blend_split_brier.toFixed(3)} / ${v.odds.blend_cv_brier.toFixed(3)} against the table's ${v.odds.bucket_loo.toFixed(3)} / ${v.odds.bucket_split.toFixed(3)} / ${v.odds.table_cv_brier.toFixed(3)} (log loss ${v.odds.blend_loo_logloss.toFixed(3)} / ${v.odds.blend_split_logloss.toFixed(3)} / ${v.odds.blend_cv_logloss.toFixed(3)}).</td></tr>`;
}

// ---------------------------------------------------------------- the coverage audit

function renderCoverage() {
  const c = D.coverage;
  const e = c.excluded;
  $('coverage-table').innerHTML = `
    <tr><th>Ranked on the board</th><td class="num">${c.ranked}</td></tr>
    <tr><th>Already trade (live token)</th><td class="num">${c.live_token}</td></tr>
    <tr><th>Excluded — exchange (CEX)</th><td class="num">${e.cex}</td></tr>
    <tr><th>Excluded — wrapped, staked or bridged category</th><td class="num">${e.wrapped_category}</td></tr>
    <tr><th>Excluded — versioned pool</th><td class="num">${e.versioned}</td></tr>
    <tr><th>Excluded — wrapped word in the name</th><td class="num">${e.wrapped_word}</td></tr>
    <tr><th>Excluded — exchange name prefix</th><td class="num">${e.exchange_prefix}</td></tr>
    <tr><th>Excluded — above the $${fmtInt(D.floor_usd)} floor, not on the watchlist</th><td class="num">${e.above_floor_not_watchlist.length}</td></tr>
    <tr><th>Total in the snapshot</th><td class="num"><b>${c.total}</b></td></tr>`;
  $('coverage-summary').textContent = `The ${e.above_floor_not_watchlist.length} above the floor, by TVL`;
  $('coverage-20').innerHTML = `<tr><th>Protocol</th><th class="num">TVL</th></tr>` +
    e.above_floor_not_watchlist.map((p) => `<tr><td>${esc(p.name)}</td><td class="num">${fmtMoney(p.tvl_usd)}</td></tr>`).join('');
  $('coverage-note').textContent = `The ${e.above_floor_not_watchlist.length} are rankable but not on the watchlist, and the snapshot carries no parentProtocol field to apply the rule any further — so they stay off the board, even though two of them would top it. Every protocol in the snapshot is accounted for: ${c.total} = ${c.ranked} ranked + ${c.live_token} live + ${e.cex + e.wrapped_category + e.versioned + e.wrapped_word + e.exchange_prefix + e.above_floor_not_watchlist.length} excluded.`;
}

// ---------------------------------------------------------------- the detail view

function openDetail(slug, live) {
  const row = live ? D.live.find((r) => r.slug === slug) : D.rows.find((r) => r.slug === slug);
  if (!row) return;
  const d = $('detail');
  $('d-name').textContent = row.name;
  $('d-sub').textContent = `${row.category || 'Other'} · ${(row.chains || []).join(', ') || 'no chain listed'} · listed ${row.listed_at || 'date unknown'}`;
  if (live) {
    $('d-grid').innerHTML = `
      <div class="d-cell"><span>Market cap</span><b>${fmtMoney(row.mcap_usd ?? 0)}</b></div>
      <div class="d-cell"><span>TVL</span><b>${fmtMoney(row.tvl_usd)}</b></div>
      <div class="d-cell"><span>Cap / TVL</span><b>${row.tvl_usd > 0 ? ((row.mcap_usd ?? 0) / row.tvl_usd).toFixed(3) : '—'}</b></div>
      <div class="d-cell"><span>7d TVL</span><b>${fmtPct(row.change_7d)}</b></div>`;
    $('d-why').textContent = `${row.name} already has a token trading, so it is not a farm target. It is shown here because its market cap is one of the comparables the fitted curve is built from.`;
    $('d-model').innerHTML = `<tr><th>Role</th><td>Live-token comparable for the ${esc(row.category || 'Other')} category</td></tr>`;
    $('d-comps').innerHTML = `<tr><td>This protocol already trades; there is no farm plan for it.</td></tr>`;
    $('d-farm').innerHTML = '';
    $('d-verdict').textContent = 'This protocol already trades; there is no farm verdict for it.';
  } else {
    const implied = impliedFor(row);
    const bucket = row.age_days === null || row.age_days === undefined ? null
      : row.age_days < 180 ? 0 : row.age_days < 365 ? 1 : row.age_days < 730 ? 2 : row.age_days < 1100 ? 3 : 4;
    const bucketInfo = bucket === null ? null : D.odds.buckets[bucket];
    $('d-grid').innerHTML = `
      <div class="d-cell"><span>Rank</span><b>#${row.rank} of ${D.rows.length}</b></div>
      <div class="d-cell"><span>TVL</span><b>${fmtMoney(row.tvl_usd)}</b></div>
      <div class="d-cell"><span>Launch odds</span><b>${(row.launch_odds * 100).toFixed(0)}%</b></div>
      <div class="d-cell"><span>Expected value</span><b>${fmtMoney(row.expected_value_usd)}</b></div>`;
    const tvlRank = [...D.rows].sort((a, b) => b.tvl_usd - a.tvl_usd).findIndex((r) => r.slug === row.slug) + 1;
    const catRank = D.rows.filter((r) => r.category === row.category).sort((a, b) => b.implied_value_usd - a.implied_value_usd).findIndex((r) => r.slug === row.slug) + 1;
    $('d-why').textContent = `${row.name} is the #${tvlRank} pre-token protocol by TVL and #${catRank} in ${row.category || 'its category'} by implied value. The fitted curve prices its ${fmtMoney(row.tvl_usd)} of TVL at ${fmtMoney(implied)} (log(market cap) = ${D.curve.intercept.toFixed(2)} + ${D.curve.slope.toFixed(2)} × log(TVL) ${D.curve.chain_coef >= 0 ? '+' : '−'} ${Math.abs(D.curve.chain_coef).toFixed(2)} × log(chains), fitted on ${D.curve.comps} live-token comparables; it runs on ${(row.chains || []).length} chain${(row.chains || []).length === 1 ? '' : 's'}, so the chain term prices it lower than a single-chain protocol at the same TVL). It has run ${fmtAge(row.age_days)} with no token on record, and protocols of that age launch ${(row.odds_table * 100).toFixed(0)}% of the time${bucketInfo ? ` (${bucketInfo.label} bucket, ${bucketInfo.n} protocols)` : ' (base rate — no listing date on record)'}; blended 75/25 with a logistic on its size, age, growth and chains (${(row.odds_logistic * 100).toFixed(0)}%), the launch odds are ${(row.launch_odds * 100).toFixed(0)}%, so the expected launch value is ${fmtMoney(row.expected_value_usd)}. Its TVL moved ${fmtPct(row.change_7d)} over 7 days — shown, not a pricing input: the 7-day growth term failed the blind tests.`;
    $('d-model').innerHTML = `
      <tr><th>TVL</th><td class="num">${fmtMoney(row.tvl_usd)}</td></tr>
      <tr><th>Curve: exp(${D.curve.intercept.toFixed(2)} + ${D.curve.slope.toFixed(2)} × ln TVL ${D.curve.chain_coef >= 0 ? '+' : '−'} ${Math.abs(D.curve.chain_coef).toFixed(2)} × ln chains)</th><td class="num">${fmtMoney(implied)}</td></tr>
      <tr><th>= implied value</th><td class="num"><b>${fmtMoney(implied)}</b></td></tr>
      <tr><th>× launch odds — 75% bucket ${row.odds_table.toFixed(2)}${bucketInfo ? ` (${esc(bucketInfo.label)}, ${bucketInfo.n} protocols)` : ' (base rate)'} + 25% logistic ${row.odds_logistic.toFixed(2)}</th><td class="num">${row.launch_odds.toFixed(2)}</td></tr>
      <tr><th>= expected value</th><td class="num"><b>${fmtMoney(row.expected_value_usd)}</b></td></tr>
      <tr><th>80% range — bootstrap p10–p90</th><td class="num">${fmtMoney(row.uncertainty.bootstrap_p10_usd)} – ${fmtMoney(row.uncertainty.bootstrap_p90_usd)}</td></tr>
      <tr><th>80% range — conformal</th><td class="num">${fmtMoney(row.uncertainty.conformal_lo_usd)} – ${fmtMoney(row.uncertainty.conformal_hi_usd)}</td></tr>
      <tr><th>80% range — rank p10–p90</th><td class="num">#${row.uncertainty.rank_p10} – #${row.uncertainty.rank_p90}</td></tr>`;
    const neighbours = [...D.comps]
      .map((c) => ({ ...c, d: Math.abs(Math.log(c.tvl_usd) - Math.log(row.tvl_usd)) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 5);
    $('d-comps').innerHTML = neighbours.length === 0
      ? `<tr><td>No live-token comparable is on record.</td></tr>`
      : `<tr><th>Live token</th><th class="num">Market cap</th><th class="num">TVL</th><th class="num">Cap / TVL</th></tr>` +
        neighbours.map((c) => `<tr><td>${esc(c.name)}</td><td class="num">${fmtMoney(c.mcap_usd)}</td><td class="num">${fmtMoney(c.tvl_usd)}</td><td class="num">${c.tvl_usd > 0 ? (c.mcap_usd / c.tvl_usd).toFixed(3) : '—'}</td></tr>`).join('');
    $('d-farm').innerHTML = farmSteps(row).map((s) => {
      const [text, rest] = s.split(' Cost: ');
      return `<li>${esc(text)}<br><span class="cost">Cost: ${esc(rest)}</span></li>`;
    }).join('');
    const f = row.farm;
    $('d-verdict').innerHTML = `<b>${f.verdict}</b> — farming costs ${fmtUsd(f.net_cost_usd)} (${fmtUsd(f.gas_usd)} of gas over the hold plus ${f.time_hours} hours at $10 an hour) against a ${fmtUsd(f.capital_usd)} position, and the expected gain is ${fmtUsd(f.expected_gain_usd)} — ${fmtUsd(f.value_per_dollar)} back per $1 of cost, ${fmtUsd(f.value_per_hour)} per hour — a net of ${fmtUsd(f.net_usd)}. The scenario: the airdrop pool is 10% of the expected value and an active farmer's points are worth 25× a passive deposit of the same size; the verdict changes if either assumption does.`;
  }
  d.hidden = false;
  document.body.style.overflow = 'hidden';
  location.hash = `#p=${slug}`;
}
function closeDetail() {
  $('detail').hidden = true;
  document.body.style.overflow = '';
  if (location.hash.startsWith('#p=')) history.replaceState(null, '', location.pathname + location.search);
}

// ---------------------------------------------------------------- header, filters, hash routing

// The integrity strip: the page recomputes its own headline numbers from the same data it renders,
// so a reader can see the board and the numbers agree without trusting the build.
function renderIntegrity() {
  const n = D.rows.length;
  const total = D.rows.reduce((s, r) => s + r.implied_value_usd, 0);
  const top = D.rows[0];
  const sorted = D.rows.every((r, i) => i === 0 || r.implied_value_usd <= D.rows[i - 1].implied_value_usd);
  const agree = D.rows.filter((r) => impliedFor(r) === r.implied_value_usd).length;
  const ok = sorted && agree === n;
  $('integrity').textContent = `${ok ? '✓' : '✗'} Integrity — recomputed in this page from the same data: ${n} rows · implied total ${fmtMoney(total)} · top ${top.name} ${fmtMoney(top.implied_value_usd)} · rows sorted by implied value${sorted ? '' : ' (NOT SORTED)'} · the fitted curve recomputes ${agree}/${n} implied values exactly.`;
}

// The biggest 7-day TVL moves on the board, so the week's action is visible at a glance.
function renderMovers() {
  const movers = [...D.rows].filter((r) => r.change_7d !== null && r.change_7d !== undefined)
    .sort((a, b) => Math.abs(b.change_7d) - Math.abs(a.change_7d)).slice(0, 5);
  $('movers').textContent = 'Biggest 7-day moves: ' + movers.map((r) => `${r.name} ${fmtPct(r.change_7d)}`).join(' · ');
}

function renderHeader() {
  const total = D.rows.reduce((n, r) => n + r.implied_value_usd, 0);
  $('headstats').innerHTML = `
    <div class="stat"><span>Board rows</span><b>${D.rows.length}</b></div>
    <div class="stat"><span>Watchlist</span><b>${D.watchlist_size}</b></div>
    <div class="stat"><span>Implied total</span><b>${fmtMoney(total)}</b></div>
    <div class="stat"><span>Snapshot</span><b>${D.as_of}</b></div>`;
  $('subtitle').textContent = `Pre-token protocols, ranked by what a token launch would be worth. Model ${D.model_version} · snapshot ${D.as_of} · floor $${fmtInt(D.floor_usd)}.`;
}

function fillFilters() {
  const cats = [...new Set(D.rows.map((r) => r.category || 'Other'))].sort();
  $('category').innerHTML = '<option value="">Category: all</option>' + cats.map((c) => `<option>${esc(c)}</option>`).join('');
  const chains = [...new Set(D.rows.flatMap((r) => r.chains || []))].sort();
  $('chain').innerHTML = '<option value="">Chain: all</option>' + chains.map((c) => `<option>${esc(c)}</option>`).join('');
}

function setTab(tab) {
  state.tab = tab;
  $('tab-pre').setAttribute('aria-selected', tab === 'pre' ? 'true' : 'false');
  $('tab-live').setAttribute('aria-selected', tab === 'live' ? 'true' : 'false');
  renderBoard();
}

function applyHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('q')) { state.q = h.get('q').toLowerCase(); $('q').value = h.get('q'); }
  if (h.get('category')) { state.category = h.get('category'); $('category').value = h.get('category'); }
  if (h.get('chain')) { state.chain = h.get('chain'); $('chain').value = h.get('chain'); }
  if (h.get('tab') === 'live') setTab('live');
  renderBoard();
  if (h.get('p')) {
    const live = D.live.some((r) => r.slug === h.get('p'));
    openDetail(h.get('p'), live);
  }
}

$('q').addEventListener('input', (e) => { state.q = e.target.value.trim().toLowerCase(); renderBoard(); });
$('category').addEventListener('change', (e) => { state.category = e.target.value; renderBoard(); });
$('chain').addEventListener('change', (e) => { state.chain = e.target.value; renderBoard(); });
$('mintvl').addEventListener('change', (e) => { state.mintvl = parseInt(e.target.value, 10); renderBoard(); });
$('tab-pre').addEventListener('click', () => setTab('pre'));
$('tab-live').addEventListener('click', () => setTab('live'));
document.querySelector('#board thead').addEventListener('click', (e) => {
  const th = e.target.closest('th');
  if (!th || !th.dataset.sort) return;
  const k = th.dataset.sort;
  if (state.sort === k) state.sortDir *= -1;
  else { state.sort = k; state.sortDir = k === 'name' || k === 'category' ? 1 : -1; }
  renderBoard();
});
$('rows').addEventListener('click', (e) => {
  const tr = e.target.closest('tr');
  if (tr) openDetail(tr.dataset.slug, tr.dataset.live === '1');
});
$('spotlight').addEventListener('click', (e) => {
  const card = e.target.closest('.spot-card');
  if (card) openDetail(card.dataset.slug, false);
});
$('d-close').addEventListener('click', closeDetail);
$('detail').addEventListener('click', (e) => { if (e.target === $('detail')) closeDetail(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('detail').hidden) closeDetail(); });

renderHeader();
renderIntegrity();
renderMovers();
fillFilters();
renderSpotlight();
renderModel();
renderCoverage();
renderBoard();
applyHash();
