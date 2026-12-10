import { usd, pct, mgal, monthLong } from './format'
import { SCEN, totals } from './riskModel'

// Suggested questions, with prepared answers built from this notebook run's payload.
// With an API key the assistant answers them live (it can use the page's filters); without one,
// these prepared answers are shown instead, so the dashboard still explains itself.
//
// PAGE: the page's own questions (shown when no view is clicked).
// VIEW: questions about one view (chart), shown after clicking it. Only views with genuinely
// different questions have an entry; the others keep the page's questions.

const median = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]
const steadyShare = (d) => median((d.explore.purchases || []).filter((b) => b.fuel_months >= 10).map((b) => b.avg_share)) || 0.041
const explore = (d) => {
  const ms = d.explore.months
  const gaps = ms.map((m) => m.spot - m.hedge)
  const best = ms[gaps.indexOf(Math.max(...gaps))]
  const peak = ms.reduce((a, b) => (b.spot > a.spot ? b : a))
  return { ms, best, peak, maxHelp: Math.max(...gaps), maxCost: Math.max(0, ...gaps.map((g) => -g)), k: d.explore.kpis }
}
const hind = (d) => {
  const ms = d.hindsight.months
  const dollars = (k) => ms.reduce((s, m) => s + m.gallons * m[k], 0)
  return { ms, avg: d.hindsight.averages, dollars, saved: (k) => dollars('unhedged') - dollars(k) }
}
const musd = (v) => `${v < 0 ? '−' : ''}$${Math.abs(v / 1e6).toFixed(1)}M`
const openGal = (d) => d.risk_model.months.reduce((s, m) => s + m.expected - m.hedged, 0)
const noNew = (d) => d.risk_model.today.benchmarks['No new hedges']

export const PAGE = {
  explore: ['What does “coverage” mean?', 'When did hedging save the most?', 'How does MTA buy its hedges?'],
  optimization: ['What are the spot price and hedge price?', 'Why is every answer 0% or 100%?', 'Walk me through the cost formula'],
  result: ['Why is perfect foresight always 0% or 100%?', 'Could MTA have actually saved that much?', 'How does constant 50% compare with MTA?'],
  market: ['What is a new hedge price?', 'How were bear and bull built?', 'Why is so much still open?'],
  plan: ['Why not hedge 100%?', 'What does the regret dial do?', 'Explain CVaR simply'],
  scenarios: ['What is a required budget?', 'Why does the plan stop short of full cover?', 'Which future hurts the plan most?'],
  backtest: ['Why did it win in 2026?', 'Would it lose in a falling market?', 'Why can’t any rule reach perfect foresight?'],
}

export const VIEW = {
  explore: {
    price: ['Why is the hedge line so much flatter than spot?', 'What is the budget price?'],
    help: ['Why are the red months so small?', 'Did hedging pay off overall?'],
    cov: ['Why does coverage stay near 50%?', 'What does “Bought” show?'],
    fred: ['Why show 20 years of prices?', 'How much does diesel swing?'],
  },
  result: {
    total: ['How are the dollars estimated?', 'Is this MTA’s whole fuel bill?'],
    avg: ['Why does each month count equally here?', 'Why is perfect foresight so much cheaper per gallon?'],
    saved: ['Was hedging a mistake when it cost money?', 'Could MTA ever capture the perfect-foresight saving?'],
    hedged: ['Why does perfect foresight hedge all or nothing?', 'How much does MTA buy in each monthly report?'],
    monthly: ['Which month cost MTA the most?', 'In which months did hedging pay off?'],
  },
  optimization: {
    picker: ['How do I read the month bars?', 'Why is every answer 0% or 100%?'],
    sheet: ['What do the cell colors mean?', 'What is the objective cell?'],
    selected: ['Walk me through the cost formula', 'Why does the cost line slope?'],
  },
  market: {
    held: ['Why are later months less hedged?', 'What price has MTA locked in?'],
    sens: ['What does ±$1.00/gal mean here?', 'How would new hedges shrink that?'],
    futures: ['How were bear and bull built?', 'What do the shaded bands show?'],
    list: ['How are the futures weighted?', 'Why is stagflation so expensive?'],
    prices: ['What is a new hedge price?', 'Why are near months priced close to spot?'],
  },
  plan: {
    coverage: ['Why not hedge 100%?', 'What does the 50% line mean?'],
    bill: ['What do Expected, Bad year and Worst mean?', 'Explain CVaR simply'],
  },
  scenarios: {
    budget: ['What is a required budget?', 'How does MTA’s adopted budget compare?'],
    known: ['What does “best if you knew the future” mean?', 'Which future calls for the most hedging?'],
    dials: ['How do the two dials change coverage?', 'What does the regret dial do?'],
  },
  backtest: {
    replay: ['How is each past month decided?', 'Why did it win in 2026?'],
    facts: ['Are two price spikes enough to trust it?', 'Would it lose in a falling market?'],
    rules: ['What does “Beat MTA” count?', 'Why can’t any rule reach perfect foresight?'],
    long: ['Why does the edge disappear over 2008–2026?', 'Which rule was steadiest?'],
  },
}

export const PREPARED = {
  // 01 Data
  'What does “coverage” mean?': (d) => `Coverage is the share of a month’s expected diesel that MTA has already locked in at a fixed price through hedges. The rest is bought at the market (spot) price when the month comes. MTA aims for about 50%; over these ${d.meta.evaluated_months} months it averaged ${pct(d.explore.kpis.avg_coverage)}.`,
  'When did hedging save the most?': (d) => { const e = explore(d); return `${monthLong(e.best.month)}: spot was ${usd(e.best.spot)} while MTA’s locked price was ${usd(e.best.hedge)}, so every hedged gallon saved ${usd(e.maxHelp)}. The big savings sit in the 2022 and 2026 price spikes (diesel peaked at ${usd(e.peak.spot)} in ${monthLong(e.peak.month)}). The ${e.k.months_hedge_cost} months where hedging cost money were small, at most ${usd(e.maxCost)}/gal.` },
  'How does MTA buy its hedges?': (d) => `In small layers. Each monthly report adds about ${pct(steadyShare(d), 1)} of each of the next 11 or so fuel months, starting roughly 21 months ahead and stopping near 50%. So a month’s hedge price is an average of prices locked in over about a year. The “Bought” view on the coverage chart shows the gallons added in each report.`,
  'Why is the hedge line so much flatter than spot?': (d) => { const ms = d.explore.months, h = ms.map((m) => m.hedge), s = ms.map((m) => m.spot); return `Each month’s hedge price is an average of layers bought over roughly a year before, so it moves slowly, while spot is that month’s market price. That smoothing is the point of hedging: MTA’s locked prices ranged ${usd(Math.min(...h))}–${usd(Math.max(...h))} while spot ranged ${usd(Math.min(...s))}–${usd(Math.max(...s))}.` },
  'What is the budget price?': () => 'MTA’s budgeted diesel price for that month, as printed in its hedge reports. It is a reference line, not something the model uses: when spot runs well above it, the unhedged part of the fuel bill goes over budget.',
  'Why are the red months so small?': (d) => { const e = explore(d); return `Hedging only costs money when spot ends up below the locked price. MTA locks in near the market price of the time, so in calm months the misses were small (at most ${usd(e.maxCost)}/gal). When prices spike the gap opens the other way, up to ${usd(e.maxHelp)}/gal.` },
  'Did hedging pay off overall?': (d) => { const k = d.explore.kpis; return `Yes, over these ${d.meta.evaluated_months} months. MTA’s hedge price averaged ${usd(k.avg_hedge)} against ${usd(k.avg_spot)} spot. Hedging helped in ${k.months_hedge_helped} months and cost money in ${k.months_hedge_cost}. The Result page turns this into dollars.` },
  'Why does coverage stay near 50%?': () => 'MTA’s hedging program targets about half of each month’s expected fuel. It layers in a little each month until it reaches that level, so the final coverage of most months lands close to 50%. The rest stays exposed to the market price.',
  'What does “Bought” show?': (d) => `The gallons MTA added in each monthly report: the rise in hedged gallons since the previous report. A normal report adds about ${pct(steadyShare(d), 1)} of each of the next 11 or so fuel months. Gaps are months with no report.`,
  'Why show 20 years of prices?': (d) => `The hedge data only covers ${monthLong(d.meta.first_month)} to ${monthLong(d.meta.last_month)} (the yellow band). The longer history shows how often diesel spikes and falls, and it is what the possible futures on Market today are simulated from.`,
  'How much does diesel swing?': (d) => { const f = d.explore.fred_history, lo = f.reduce((a, b) => (b.spot < a.spot ? b : a)), hi = f.reduce((a, b) => (b.spot > a.spot ? b : a)); return `A lot. From ${monthLong(f[0].month)} to ${monthLong(f.at(-1).month)} NY Harbor diesel ranged from ${usd(lo.spot)} (${monthLong(lo.month)}) to ${usd(hi.spot)} (${monthLong(hi.month)}) per gallon.` },

  // 02 Optimization
  'What are the spot price and hedge price?': () => 'The spot price is the realized NY Harbor diesel price that month: what any unhedged gallon costs. The hedge price is MTA’s average locked-in price for that month. Hedging pays off when the hedge price is below spot.',
  'Why is every answer 0% or 100%?': () => 'Cost per gallon is a straight line in coverage: C = (1 − h)·S + h·K = S − (S − K)·h. With nothing linking the months, the cheapest point of a straight line is always an end. If spot S is above the hedge price K, hedge everything; if below, hedge nothing.',
  'Walk me through the cost formula': () => 'For coverage h, the hedged share costs the hedge price K and the rest costs spot S: C(h) = h·K + (1 − h)·S. Solver picks h between the bounds to make C as small as possible, one month at a time.',

  // 03 Result
  'Why is perfect foresight always 0% or 100%?': () => 'Because it knows each month’s price in advance and cost is a straight line in coverage. When the locked price is below spot, every hedged gallon saves money, so it hedges 100%; otherwise 0%.',
  'Could MTA have actually saved that much?': (d) => { const h = hind(d); return `No. Perfect foresight would have spent ${musd(h.dollars('reported') - h.dollars('optimum'))} less than MTA over ${h.ms.length} months, but only by knowing every month’s price ahead of time. It is the ceiling; the Backtest checks how close a rule that only uses past information gets.` },
  'How does constant 50% compare with MTA?': (d) => { const h = hind(d); return `Almost the same: ${usd(h.avg.constant_50, 3)}/gal against MTA’s ${usd(h.avg.reported, 3)}/gal, because MTA’s coverage already sits near 50%. Both are far below not hedging (${usd(h.avg.unhedged, 3)}/gal).` },
  'How are the dollars estimated?': () => 'Dollars = estimated gallons × cost per gallon. Gallons per month are estimated as hedged gallons ÷ reported coverage from MTA’s reports, and cost per gallon is the NY Harbor benchmark.',
  'Is this MTA’s whole fuel bill?': () => 'No. It covers the diesel in MTA’s hedge reports, priced at the NY Harbor benchmark before delivery charges and taxes. Treat it as an estimate of fuel operating cost, not an invoice total.',
  'Why does each month count equally here?': () => 'The $/gal view is the average of the monthly costs per gallon, the way the hindsight model scores itself. The $ total view weights each month by its gallons instead.',
  'Why is perfect foresight so much cheaper per gallon?': (d) => { const h = hind(d); return `It hedges 100% only in months where the locked price beat spot and 0% otherwise, so it never pays for a hedge that lost. That gives ${usd(h.avg.optimum, 3)}/gal against MTA’s ${usd(h.avg.reported, 3)}/gal, using information nobody had.` },
  'Was hedging a mistake when it cost money?': () => 'Not necessarily. A hedge is insurance: it costs a little when prices fall and protects the budget when they spike. Judging it month by month with hindsight always makes some months look like mistakes.',
  'Could MTA ever capture the perfect-foresight saving?': () => 'No rule can, because it needs each month’s price before buying. The Backtest page replays a rule that only uses what MTA knew at each report, which shows a realistic gap.',
  'Why does perfect foresight hedge all or nothing?': () => 'Cost is a straight line in coverage and each month stands alone, so the cheapest choice is always an end: 100% when the locked price beats spot, 0% otherwise.',
  'How much does MTA buy in each monthly report?': (d) => `About ${pct(steadyShare(d), 1)} of each of the next 11 or so fuel months per report, over roughly 12 reports, until a month reaches about 50%. Hover a bar to see when that month’s hedges were bought.`,
  'Which month cost MTA the most?': (d) => { const m = d.hindsight.months.reduce((a, b) => (b.gallons * b.reported > a.gallons * a.reported ? b : a)); return `${monthLong(m.month)}: about ${musd(m.gallons * m.reported)} at ${usd(m.reported, 3)}/gal with MTA’s hedging (${usd(m.unhedged, 3)}/gal unhedged).` },
  'In which months did hedging pay off?': (d) => { const k = d.explore.kpis; return `In ${k.months_hedge_helped} of ${d.meta.evaluated_months} months the locked price beat spot, mostly in the 2022 and 2026 price spikes. In the other ${k.months_hedge_cost} it cost a little. The “When did hedging help?” view on the Data page shows them in green and red.` },

  // 02 Optimization views
  'How do I read the month bars?': (d) => { const [lo, hi] = d.hindsight.bounds; return `Each bar is one month: spot minus MTA’s hedge price. A green bar (above zero) means hedging paid, so the hindsight answer is ${pct(hi)}; a gray bar means spot was cheaper, so ${pct(lo)}. Click a bar or use the arrow keys to open a month.` },
  'What do the cell colors mean?': () => 'They follow the usual Excel Solver layout. Gray cells are inputs (spot and hedge price), yellow cells are the decision Solver changes (coverage), green cells are the constraints (the bounds), and the blue cell is the objective it minimizes (average cost per gallon).',
  'What is the objective cell?': (d) => { const a = d.hindsight.averages; return `The average cost per gallon over all ${d.hindsight.months.length} months with Solver’s coverage: ${usd(a.optimum, 4)}/gal, against ${usd(a.reported, 4)}/gal with MTA’s actual coverage. It uses prices nobody knew in advance, so it is a benchmark.` },
  'Why does the cost line slope?': () => 'The line is cost per gallon as coverage goes from the lower to the upper bound. It slopes down when spot is above the hedge price (each hedged gallon saves money) and up when spot is below it. Solver picks the lower end of the line.',

  // 04 Market today
  'Why are later months less hedged?': (d) => { const ps = d.exposure.positions, a = ps[0], b = ps.at(-1); return `MTA buys each month in small layers over about a year, so near months are close to the ~50% target and far months are only partly covered: ${monthLong(a.month)} is ${pct(a.coverage)} hedged, ${monthLong(b.month)} ${pct(b.coverage)}.` },
  'What price has MTA locked in?': (d) => { const k = d.exposure.kpis; return `Across its ${k.open_positions} open delivery months MTA holds ${mgal(k.hedged_gallons)} gallons hedged at a weighted ${usd(k.weighted_hedge_price)}/gal, well below today’s spot of ${usd(d.risk_model.settings.spot)}/gal.` },
  'What does ±$1.00/gal mean here?': (d) => `Every gallon still open is bought at the spot price. With about ${mgal(openGal(d))} gallons open over the next ${d.risk_model.settings.horizon_months} months, a $1.00/gal move in diesel changes the bill by about ${musd(openGal(d))}.`,
  'How would new hedges shrink that?': () => 'Each gallon locked in no longer moves with spot, so the swing shrinks by the gallons hedged. The Plan page shows how much the risk-aware model adds and how far the ±$1.00 swing drops with it.',
  'What do the shaded bands show?': () => 'Each band is the 5–95% range of that future’s 500 simulated price paths, and the line is its centre path. Bands widen further out because prices are less certain the further ahead you look.',
  'How are the futures weighted?': (d) => { const w = d.risk_model.settings.weights, v = SCEN.map((n) => w[n]); return v.every((x) => Math.abs(x - v[0]) < 1e-9) ? `Equally, ${pct(v[0])} each. The weights are set in the notebook (SCENARIO_WEIGHTS); they change the expected bill, not the futures themselves.` : `${SCEN.map((n) => `${n} ${pct(w[n])}`).join(', ')}. The weights are set in the notebook (SCENARIO_WEIGHTS); they change the expected bill, not the futures themselves.` },
  'Why is stagflation so expensive?': (d) => `In stagflation spot stays high from today’s ${usd(d.risk_model.settings.spot)}/gal and rises 3% a year, so every open gallon is bought at a high price for the whole year. With no new hedges its bad-year bill is ${musd(noNew(d).by_scenario.Stagflation.cvar)}.`,
  'Why are near months priced close to spot?': (d) => `MTA’s recent purchases only reveal prices for months about 10 or more months ahead. Nearer months are interpolated toward today’s spot (${usd(d.risk_model.settings.spot)}/gal), which is an assumption, so a near-term hedge looks expensive.`,
  'What is a new hedge price?': () => 'What it would cost to lock in a gallon today for a given future month. It is backed out from MTA’s own recent purchases; months closer than about 10 months are interpolated toward today’s spot price, which is an assumption.',
  'How were bear and bull built?': () => 'From 2006–2026 FRED diesel history: bear and bull follow the 10th and 90th percentile of past price paths that started from above-median prices. Each future has 500 simulated paths.',
  'Why is so much still open?': (d) => { const k = d.exposure.kpis; return `MTA layers hedges in over about a year, so later months are only partly covered. The next 12 months are ${pct(k.next12_coverage)} hedged, leaving about ${mgal(k.next12_open)} gallons open.` },

  // 05 Plan
  'Why not hedge 100%?': (d) => `Two reasons. Fuel use can miss by ±${pct(d.risk_model.settings.volume_range)}, so total coverage is capped at ${pct(d.risk_model.settings.max_coverage_effective)}. And the regret penalty charges large new hedges for how much they would lose if prices fell, so the model stops in between unless the dials say otherwise.`,
  'What does the regret dial do?': () => 'It sets how much the model worries about locking in a price and then watching the market fall. Higher regret makes big new hedges more expensive in the objective, so the plan adds less.',
  'Explain CVaR simply': () => 'CVaR 95% is the average bill in the worst 5% of simulated years: a bad-year budget. The risk dial blends the expected bill (dial 0) with this bad-year bill (dial 1).',

  'What does the 50% line mean?': () => 'MTA’s hedging target: about half of each month’s expected fuel. The model is not tied to it, so a month can land above or below it.',
  'What do Expected, Bad year and Worst mean?': (d) => { const c = d.risk_model.settings.cvar_level; return `Expected is the weighted average bill across the four futures and their 500 paths each. Bad year is CVaR ${pct(c)}: the average of the worst ${pct(1 - c)} of simulated years. Worst is the single most expensive simulated year.` },

  // 06 Scenarios
  'What is a required budget?': () => 'For one future, the average bill in its worst 5% of simulated years (CVaR 95%). It is how much you would need to set aside to be safe in that future.',
  'Why does the plan stop short of full cover?': () => 'The regret penalty and the fuel-volume cap keep it below 100%. That costs a little in a bull year but loses less if prices fall.',
  'Which future hurts the plan most?': () => 'The rising-price futures (bull and stagflation) need the largest budgets, because the gallons still open are bought at higher prices. The plan narrows the gap between futures; the bars show the exact budgets for your settings.',

  'How does MTA’s adopted budget compare?': (d) => { const b = d.risk_model.mta_budget, over = SCEN.filter((n) => noNew(d).by_scenario[n].cvar > b); return `MTA’s adopted budget is ${musd(b)}: its budget price times expected gallons. With no new hedges, ${over.length === SCEN.length ? 'every future’s' : `${over.length} of ${SCEN.length} futures’`} bad-year bill is above it${over.length ? ` (${over.join(', ')})` : ''}. The bars show how much each plan closes that gap.` },
  'What does “best if you knew the future” mean?': (d) => { const s = d.risk_model.settings; return `For each future, the plan that would be cheapest on average if you were sure it would happen, inside the same ${pct(s.min_new)}–${pct(s.max_coverage_effective)} bounds. It is a reference point: no plan knows which future will come.` },
  'Which future calls for the most hedging?': (d) => { const rm = d.risk_model, cov = SCEN.map((n) => totals(rm, rm.today.best_if_known[n].coverage).coverage), hi = cov.indexOf(Math.max(...cov)), lo = cov.indexOf(Math.min(...cov)); return `${SCEN[hi]}: if you knew it was coming you would hedge ${pct(cov[hi])} of the next ${rm.settings.horizon_months} months. ${SCEN[lo]} calls for the least, ${pct(cov[lo])}. Your plan has to work without knowing which one comes.` },
  'How do the two dials change coverage?': () => 'Moving right (risk dial up) weights bad years more, which pushes coverage up. Moving down (regret up) charges big new hedges for what they would lose if prices fell, which pulls coverage back. Your setting is outlined.',

  // 07 Backtest
  'How is each past month decided?': () => 'At the MTA report about 12 months before that fuel month (the earliest report for early 2021), using only prices known then. The rule adds new hedges on top of what MTA already held at that report.',
  'Are two price spikes enough to trust it?': () => 'No. Most of the edge comes from the 2022 and 2026 spikes. The 2008–2026 check on this page shows the edge mostly disappears over a longer history.',
  'What does “Beat MTA” count?': (d) => `The number of the ${d.risk_model.backtest.months.length} past months in which the rule’s cost per gallon was below MTA’s reported cost.`,
  'Why does the edge disappear over 2008–2026?': () => 'Before Dec 2020 there are no MTA hedge prices, so a new hedge is priced at spot 12 months earlier. Over 18 years rising and falling years roughly cancel out: hedging changes when you pay more than how much you pay.',
  'Which rule was steadiest?': (d) => { const r = d.risk_model.backtest.long_history.reduce((a, b) => (b['std $/gal'] < a['std $/gal'] ? b : a)); return `${r.rule}: the smallest spread from month to month (standard deviation ${usd(r['std $/gal'])}/gal), averaging ${usd(r['avg $/gal'], 3)}/gal over 2008–2026.` },
  'Why did it win in 2026?': () => 'Diesel spiked in 2026. The rule had hedged more than MTA ahead of it, so more gallons were locked below the spike. Most of its edge comes from the 2022 and 2026 spikes, so it is not proof.',
  'Would it lose in a falling market?': () => 'Yes, somewhat: any rule that hedges more than MTA pays more when prices fall below the locked price. A longer check (2008–2026) shows the edge mostly disappears outside the spike years.',
  'Why can’t any rule reach perfect foresight?': () => 'Perfect foresight knows each month’s price before deciding. A real rule only knows what was public at each report, so it will sometimes hedge months that turn out cheap.',
}

export function preparedAnswer(item, data) {
  if (typeof item === 'object') return item.a
  const f = PREPARED[item]
  return f ? f(data) : null
}
export const qText = (item) => (typeof item === 'object' ? item.q : item)
