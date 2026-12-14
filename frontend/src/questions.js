import { usd, pct, mgal, monthLong } from './format'
import { roadAnswers, roadFacts } from './road'
import { SECTIONS } from './sections'
import { SCEN, totals, stops, fmtM, signPct, pickMargin } from './riskModel'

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
  overview: ['What does each page answer?', 'What is the short answer?', 'Where does the data come from?'],
  market: ['What is a new hedge price?', 'Why is so much still open?', 'What is the hedge-price scenario?'],
  risksetup: ['How is the Bull line made?', 'What are the 500 paths for?', 'What is the difference between F and S?'],
  riskopt: ['What does λ control?', 'What does regret control?', 'What is a bad year (CVaR)?'],
  riskresult: ['How close does the risk-aware method get to perfect foresight?', 'Why is the future separate from the history?', 'Why does safer save more here?'],
  recommend: ['Why is this the default strategy?', 'Why consider anything more complex than a fixed hedge?', 'What is the worst-5% average?'],
  compare: ['How is the monthly difference calculated?', 'Why does more coverage win in these years?', 'Was the advantage steady or concentrated?'],
  models: ['What is RMSE?', 'Why does the hedge price win?', 'What are train and validation?'],
  scoreboard: ['Why did a fixed 70% hedge save the most?', 'Why do better forecasts not save more?', 'Free hedge vs 50% floor?'],
  toolkit: ['What is overfitting?', 'How do I read the k curve?', 'What is feature importance?'],
  classify: ['What is a confusion matrix?', 'What are precision and recall?', 'What is AUC?'],
  trackA: ['What is Track A?', 'What are train and validation?', 'Why did the neural network overfit?'],
  trackB: ['Why keep the 50% floor?', 'Why not just use the best model?', 'What are train and validation?'],
  verdict: ['What is AHP?', 'What is the consistency ratio?', 'Why does the winner change?'],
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
    bill: ['Why show an average and a bad year?', 'Why does Bull cost the most?'],
    futures: ['What is the hedge-price scenario?', 'Why not just forecast one price?'],
    prices: ['What is a new hedge price?', 'Why are new hedges so much dearer?'],
  },
  risksetup: {
    conds: ['How were bear and bull built?', 'Why equal weights?'],
    hist: ['How is the Bull line made?', 'How were bear and bull built?'],
    paths: ['What are the 500 paths for?', 'Are the paths forecasts?'],
    matrix: ['What is the difference between F and S?', 'Does the solver use the average S?'],
  },
  riskopt: {
    sheet: ['How does risk get into the optimization?', 'What do the cell colors mean?'],
    selected: ['What happens if prices rise or fall?', 'What does regret control?'],
    cvar: ['What is a bad year (CVaR)?', 'What does λ control?'],
  },
  riskresult: {
    total: ['How close does the risk-aware method get to perfect foresight?', 'Why does safer save more here?'],
    future: ['What happens if prices rise or fall?', 'Why is the future separate from the history?'],
    beat: ['When did the risk-aware optimization beat MTA?', 'Why is the replay different from the plan?'],
    monthly: ['Why is the replay different from the plan?', 'Why does safer save more here?'],
  },
  compare: {
    cov: ['Why does more coverage win in these years?', 'What does the 50% floor do here?'],
    cost: ['How is the monthly difference calculated?', 'Is this MTA’s whole fuel bill?'],
    diff: ['How is the monthly difference calculated?', 'Was the advantage steady or concentrated?'],
    cum: ['Was the advantage steady or concentrated?', 'Why does the running total end where it does?'],
  },
  recommend: {
    why: ['Why is this the default strategy?', 'Why consider anything more complex than a fixed hedge?'],
    money: ['What is the worst-5% average?', 'What is the estimated budget?'],
    plan: ['Why less for later months?', 'How do forecasts plan ahead here?'],
    wrong: ['What happens if prices fall?', 'What is the worst-5% average?'],
  },
  planOld: {
    coverage: ['Why not hedge 100%?', 'What is the gray Bear-to-Bull bar?', 'What do Expected, Bad year and Worst mean?'],
    budget: ['What is a required budget?', 'How does MTA’s adopted budget compare?', 'What does “best if you knew the future” mean?'],
  },
  toolkit: {
    tune: ['What is overfitting?', 'How do I read the k curve?'],
    signals: ['What is feature importance?', 'What is the futures gap?'],
  },
  classify: {
    matrix: ['What is a confusion matrix?', 'What are precision and recall?'],
    compare: ['What is AUC?', 'Why is always guessing a benchmark?'],
  },
  models: {
    board: ['What is RMSE?', 'What is R²?', 'What is AUC?'],
    fit: ['Why does the hedge price win?', 'Why did the neural network overfit?'],
  },
  trackA: {
    replay: ['What are train and validation?', 'Why did the models miss 2026?'],
    board: ['What does right direction mean?', 'Why did the neural network overfit?'],
  },
  verdict: {
    judge: ['What is the consistency ratio?', 'How do I read the sliders?'],
    rank: ['What is AHP?', 'Why does the winner change?'],
  },
  trackB: {
    replay: ['Why keep the 50% floor?', 'Why did the models miss 2026?'],
    board: ['What does right direction mean?', 'Why not just use the best model?'],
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
  'Why show 20 years of prices?': (d) => `The hedge data only covers ${monthLong(d.meta.first_month)} to ${monthLong(d.meta.last_month)} (the yellow band). The longer history shows how often diesel spikes and falls, and it is what the possible scenarios on Market today are simulated from.`,
  'How much does diesel swing?': (d) => { const f = d.explore.fred_history, lo = f.reduce((a, b) => (b.spot < a.spot ? b : a)), hi = f.reduce((a, b) => (b.spot > a.spot ? b : a)); return `A lot. From ${monthLong(f[0].month)} to ${monthLong(f.at(-1).month)} NY Harbor diesel ranged from ${usd(lo.spot)} (${monthLong(lo.month)}) to ${usd(hi.spot)} (${monthLong(hi.month)}) per gallon.` },

  // 02 Optimization
  'What are the spot price and hedge price?': () => 'The spot price is the realized NY Harbor diesel price that month: what any unhedged gallon costs. The hedge price is MTA’s average locked-in price for that month. Hedging pays off when the hedge price is below spot.',
  'Why is every answer 0% or 100%?': () => 'Cost per gallon is a straight line in coverage: C = (1 − h)·S + h·K = S − (S − K)·h. With nothing linking the months, the cheapest point of a straight line is always an end. If spot S is above the hedge price K, hedge everything; if below, hedge nothing.',
  'Walk me through the cost formula': () => 'For coverage h, the hedged share costs the hedge price K and the rest costs spot S: C(h) = h·K + (1 − h)·S. Solver picks h between the bounds to make C as small as possible, one month at a time.',

  // 03 Result
  'Why is perfect foresight always 0% or 100%?': () => 'Because it knows each month’s price in advance and cost is a straight line in coverage. When the locked price is below spot, every hedged gallon saves money, so it hedges 100%; otherwise 0%.',
  'Could MTA have actually saved that much?': (d) => { const h = hind(d); return `No. Perfect foresight would have spent ${musd(h.dollars('reported') - h.dollars('optimum'))} less than MTA over ${h.ms.length} months, but only by knowing every month’s price ahead of time. It is the ceiling; Tracks A and B check how close methods that only use past information get.` },
  'How does constant 50% compare with MTA?': (d) => { const h = hind(d); return `Almost the same: ${usd(h.avg.constant_50, 3)}/gal against MTA’s ${usd(h.avg.reported, 3)}/gal, because MTA’s coverage already sits near 50%. Both are far below not hedging (${usd(h.avg.unhedged, 3)}/gal).` },
  'How are the dollars estimated?': () => 'Dollars = estimated gallons × cost per gallon. Gallons per month are estimated as hedged gallons ÷ reported coverage from MTA’s reports, and cost per gallon is the NY Harbor benchmark.',
  'Is this MTA’s whole fuel bill?': () => 'No. It covers the diesel in MTA’s hedge reports, priced at the NY Harbor benchmark before delivery charges and taxes. Treat it as an estimate of fuel operating cost, not an invoice total.',
  'Why does each month count equally here?': () => 'The $/gal view is the average of the monthly costs per gallon, the way the hindsight model scores itself. The $ total view weights each month by its gallons instead.',
  'Why is perfect foresight so much cheaper per gallon?': (d) => { const h = hind(d); return `It hedges 100% only in months where the locked price beat spot and 0% otherwise, so it never pays for a hedge that lost. That gives ${usd(h.avg.optimum, 3)}/gal against MTA’s ${usd(h.avg.reported, 3)}/gal, using information nobody had.` },
  'Was hedging a mistake when it cost money?': () => 'Not necessarily. A hedge is insurance: it costs a little when prices fall and protects the budget when they spike. Judging it month by month with hindsight always makes some months look like mistakes.',
  'Could MTA ever capture the perfect-foresight saving?': () => 'No rule can, because it needs each month’s price before buying. Tracks A and B replay methods that only use what MTA knew at each report, which shows a realistic gap.',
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
  'Why show an average and a bad year?': () => 'Each scenario is 500 simulated price paths. The average year is the typical bill across them; the bad year is the average of the worst 1 in 20. Hedging is mostly about the bad year: it is the budget risk MTA wants to shrink.',
  'Why does Bull cost the most?': (d) => { const n = d.risk_model.today.benchmarks['No new hedges'].by_scenario; return `In Bull, diesel rises from today’s ${usd(d.risk_model.settings.spot)}/gal, and every gallon not yet locked in is bought at that higher price. With no new hedges its bad year is ${musd(n.Bull.cvar)}, against ${musd(n.Bear.cvar)} in Bear.` },
  'What is the hedge-price scenario?': () => 'The prices MTA would pay today to lock in each future month, taken from its own recent hedge purchases. It is what the market itself expects, so it is one of the four scenarios, and it is also the price the model pays for every new gallon it locks in.',
  'Why not just forecast one price?': () => 'Nobody can forecast diesel reliably. Testing a plan against four different scenarios shows how it does if prices fall, rise, stay put or follow the market, so MTA can pick a plan that is acceptable in all of them.',
  'Why only past high-price months?': (d) => `Diesel is expensive today (${usd(d.risk_model.settings.spot)}/gal), and prices tend to behave differently after a high than after a low: they are more likely to fall back. Using only past high-price months makes Bear and Bull fit today’s situation.`,
  'Why are later months less hedged?': (d) => { const ps = d.exposure.positions, a = ps[0], b = ps.at(-1); return `MTA buys each month in small layers over about a year, so near months are close to the ~50% target and far months are only partly covered: ${monthLong(a.month)} is ${pct(a.coverage)} hedged, ${monthLong(b.month)} ${pct(b.coverage)}.` },
  'What price has MTA locked in?': (d) => { const k = d.exposure.kpis; return `Across its ${k.open_positions} open delivery months MTA holds ${mgal(k.hedged_gallons)} gallons hedged at a weighted ${usd(k.weighted_hedge_price)}/gal, well below today’s spot of ${usd(d.risk_model.settings.spot)}/gal.` },
  'What is a new hedge price?': () => 'What MTA would pay today to lock in a gallon for a future month: the cost of the insurance. It is backed out from MTA’s own recent purchases; months closer than about 10 months are filled in between today’s spot and those prices, which is an assumption. It is also the “Scenarios curve” scenario.',
  'What does each page answer?': (d) => Object.entries(roadAnswers(d)).filter(([k]) => k !== 'overview')
    .map(([k, a]) => { const s = SECTIONS.find((x) => x.id === k); return `${s.num} ${s.name}: ${a}` }).join('\n\n'),
  'What is the short answer?': (d) => { const { bestB, fixedB, ceilB, forecastLine, signM } = roadFacts(d); return `${forecastLine}, so better guessing is not a reliable way to save. Locking in more than MTA’s 50% did save in these mostly rising-price years: the fixed 70% target (20 percentage points above 50%) beat modeled MTA coverage by ${signM(fixedB['saved 2021-24'])} on 2021–24 (validation) and ${signM(fixedB['saved 2026'])} on the Jan–Oct 2026 test; the best adaptive method, ${bestB.method.toLowerCase()}${bestB.method.startsWith('Futures tilt') ? ' (a scenario-weighted rule, not the LP)' : ''}, by ${signM(bestB['saved 2021-24'])} and ${signM(bestB['saved 2026'])}. Perfect foresight: ${signM(ceilB['saved 2021-24'])} and ${signM(ceilB['saved 2026'])}. All ten 2026 months favoured hedging more, so the test says little about falling prices.` },
  'Where does the data come from?': (d) => (d.datasets || []).map((x) => `${x.name} (${x.who}): ${x.rows.toLocaleString()} rows. ${x.what}`).join('\n\n') || 'MTA’s hedge reports, MTA’s financial plan and FRED diesel prices.',
  'What is hedging?': () => 'Locking in today the price MTA will pay for fuel it burns later. If diesel then rises, the locked price saves money; if it falls, MTA pays more than it would have. MTA locks in about half of each month’s fuel.',
  'Why compare against MTA?': () => 'Because the useful question is whether a method would have done better than what MTA really did. Every saving on the Scoreboard is that method’s bill minus MTA’s actual bill, so MTA itself sits at $0.',
  'What is perfect foresight?': () => 'A method that already knows whether diesel will end above or below the hedge price, and locks in exactly when that pays. Nobody can do that, so it is shown only as the ceiling: the most any method could have saved under the same rules.',
  'How is the Bull line made?': (d) => { const sc = d.risk_model.scenarios, p = sc.past; return `From real history, not from the simulations. The notebook finds every month since ${p.history_from.slice(0, 4)} when diesel cost over $${p.threshold.toFixed(2)}/gal (${p.ratios.length} months), and for each one measures the price 1, 2, … ${sc.months.length} months later divided by the starting price. For every month ahead it takes the 90th percentile of those ratios (only 1 in 10 past outcomes rose more) and multiplies by today’s $${d.risk_model.settings.spot.toFixed(2)}: that gives Bull, e.g. $${sc.centres.Bull[11].toFixed(2)} a year out. Bear is the 10th percentile the same way.` },
  'What are the 500 paths for?': () => 'The four lines are only the centres. Real prices bounce around, so the notebook draws 500 random paths around each line using real month-to-month moves from 2006–26 (at half size, so the scenarios stay distinct), then rescales them to average the line. The plan’s fuel bill is worked out on all 2,000 paths; the average of the worst 5% is the “bad year” the risk dial protects against.',
  'What is the worst-5% average?': () => 'The average 12-month bill over the most expensive 5% of that scenario’s simulated paths. It shows how bad a year could get under that scenario; it is not a required budget. The dashed line is an estimated budget at report prices (budget price × expected gallons).',
  'Why not lock in everything?': () => 'Every gallon locked in at today’s hedge price loses money if diesel falls (the Bear scenario), and MTA may burn fewer gallons than expected. Keeping 50% and adding a margin locks in more only when the scenarios lean toward higher prices.',
  'Where does the margin come from?': () => 'The futures tilt, the Scoreboard winner with MTA’s 50% floor: for each of the next 12 months it compares the scenarios’ average price (Bull counted double, Bear not at all) with the price of a new hedge, and adds that gap as a margin, capped at +20%. The ★ chip is today’s answer; the other chips try other margins.',
  'Why less for later months?': () => 'Months further out are mostly bought later. MTA builds each month up a few percent at every monthly report as it comes closer, so the shaded later months show the target, not what to buy today. Locking in far-out months now also ties up more money for longer, and MTA’s fuel volume that far out is less certain.',
  'How do forecasts plan ahead here?': () => 'The smoothing and machine-learning models were fit once on 2012–2020. Here they are given today’s inputs (the last 5 years of spot prices) and each month’s new-hedge price, and give the chance that locking in pays off. The 50% floor rule turns that chance into a margin of 0 to +20%; the free-hedge rule into 0–95% coverage.',
  'How does risk get into the optimization?': () => 'Through the spot price. In the hindsight model spot was one known number per month, so cost was a straight line and the answer was always 0% or 100%. Here spot is 2,000 possible paths (built on the Risk set-up page). Every plan x gives 2,000 bills, C = H·K + x·F + (Q − H − x)·S on each path. The objective scores the plan on that whole pile: (1 − λ) × its average plus λ × its bad year (the average of the worst 5%, CVaR), plus a regret penalty. CVaR is written as η plus one helper cell per path, so the whole thing is still a linear program, solved for all 12 months at once.',
  'Is the futures tilt this model?': (d) => `No. The futures tilt uses the same four scenario lines but no solver: for each month it takes the scenarios’ weighted price, compares it with the new-hedge price, and adds that gap (0 to 20%) on top of MTA’s 50%. Fear of a spike counts Bull double and Bear not at all. The Optimization methods (cheapest, balanced, safest) are this LP at λ 0, 0.5 and 1, re-solved at each past MTA report.`,
  'What does the risk dial do?': () => 'It is the risk preference λ: how much the objective weighs the bad-year bill against the average bill. At 0 the average counts fully (the regret penalty still applies); at 1 only the average of the worst 5% counts; 0.5 splits them. Turning it up locks in more fuel, because locking in protects against a spike.',
  'What does λ control?': () => 'λ (the risk preference) is the weight the objective puts on the bad-year bill instead of the average bill: the objective is (1 − λ) × average + λ × bad year + regret. It is the importance management gives to expensive outcomes. It is not the probability that diesel rises, and it does not change what counts as a bad year, which is always the worst 5% of the 2,000 futures.',
  'What does regret control?': () => 'How strongly the solver avoids locking in so much fuel that a price fall would hurt. If MTA locks in at $4.76 and diesel falls to $3.00, it pays $1.76/gal more than if it had waited. The penalty is a number added to the objective to steer the solver, not a payment MTA makes, and it grows with the square of the new gallons, so each extra gallon is penalized more than the last. With regret off, every λ hedges up to the 95% cap.',
  'What is a bad year (CVaR)?': () => 'Take the plan’s 12-month fuel bill in each of the 2,000 simulated futures, sort them, keep the 100 most expensive (the worst 5%) and average them. That average is CVaR95, the bad-year bill. The red bars on the chart are exactly those 100 futures.',
  'What is the difference between F and S?': () => 'F is the estimated price MTA can lock in today for a future delivery month: one number per month, known now. S is the market price MTA would pay later if it waits: unknown, so the model uses 2,000 simulated values per month. Locking in a gallon swaps S for F.',
  'Does the solver use the average S?': () => 'No. The model sheet shows the average of the 2,000 simulated prices as a summary, but the solver computes the plan’s bill on every one of the 2,000 futures. The bad-year bill depends on the expensive ones, which an average would hide.',
  'Are the paths forecasts?': () => 'No. Each path is one possible sequence of monthly prices for the whole plan. Together the 2,000 paths describe the uncertainty the plan has to survive; none of them is a prediction or a guaranteed outcome.',
  'Why equal weights?': () => 'The project does not claim to know which market condition is more likely, so Hedge price, Bear, Bull and Flat each get 25% (500 paths each). That is a modeling assumption; the notebook’s Section 8 also shows how the plan changes if Bear gets more weight.',
  'What happens if prices rise or fall?': () => 'Locked-in gallons cost F whatever happens. If diesel rises above F, every locked gallon saves the difference; if it falls below F, every locked gallon costs the difference. The selected-month table on page 07 shows both cases from the simulated futures, and page 08 shows the Bull-market and Bear-market totals.',
  'Why a 95% cap?': () => 'MTA may burn up to 5% less fuel than expected. Locking in more than it is sure to use would leave it holding hedges for fuel it never buys, so total coverage is capped at 100% × (1 − 5%) = 95%.',
  'What does binding mean?': () => 'A constraint is binding when the solver pushes the decision right up against it: it would go further if the rule allowed. Here that is usually the 95% cap in the months where locking in looks best, or the 4% minimum in the months where it looks worst.',
  'Is the objective what MTA spends?': () => 'No. The objective adds the weighted average bill, the weighted bad-year bill and the regret penalty into one score the solver can rank plans by. What MTA expects to spend is the average (expected) bill.',
  'Why is the replay different from the plan?': () => 'The plan for the next 12 months solves all 12 months together from today’s report, against 2,000 simulated futures. The historical replay decides each past delivery month on its own, at the MTA report about a year before, using only prices known then, and scores it at the price that actually happened.',
  'Why are new hedges so much dearer?': () => 'MTA’s existing hedges were bought when diesel was cheaper (about $2–3/gal). Diesel is now near $5, so the price to lock in more today is much higher. New gallons are priced at F, never at the old hedge prices.',
  'What is the futures tilt?': (d) => `A simpler rule that keeps MTA’s 50% and adds a margin of 0 to +20%. The margin is how far the four scenarios’ average price sits above the hedge price: if the scenarios say diesel will likely cost more than the hedge, lock in more. “Fear of a spike” counts the Bull scenario double and Bear not at all.`,
  'How close does the risk-aware method get to perfect foresight?': () => 'Page 08 repeats page 04 with one more policy: the risk-aware optimization, replayed month by month on 2021–26. Each delivery month is decided at the MTA report about 12 months before, with only the prices known then, at the risk and regret preferences chosen at the top. Perfect foresight is the ceiling: it knew every price. The gap between the purple bar and the green one is what not knowing the future costs; the gap to MTA reported is what the method adds over MTA’s own buying.',
  'Why is the future separate from the history?': () => 'They answer different questions. The history (top left and the bottom row) asks how the method would have done on prices that actually happened in 2021–26. The top-right view asks what the plan for the next 12 months does on 2,000 simulated futures: how much it saves if diesel rises and how much it costs if diesel falls, against keeping only the hedges MTA already holds. The coverage, expected cost and worst-5% figures at the top belong to that future plan.',
  'Why does safer save more here?': () => '2021–26 had two big spikes (2022 and 2026). Locking in more fuel is what pays off in a spike, so the safer settings, which lock in more, saved the most. In calm or falling years the cheaper settings would do better.',
  'How is cost per gallon worked out?': () => 'For each month: the share the method locked in is paid at the hedge price, and the rest at what diesel actually cost that month (NY Harbor). MTA’s line does the same with the share MTA really locked in. The difference times the month’s gallons is the green or red bar above.',
  'What do the bars mean?': () => 'Each bar is what the method saved (green) or cost (red) compared with the modeled cost at MTA’s reported coverage that month. The lines show why: whether that method had more or less fuel locked in than MTA when prices moved.',
  'Why can’t forecasts plan ahead?': () => 'The forecasting models in this notebook were scored on past months only; they were not run to give a plan for the next 12 months. The optimizations and fixed rules can, because they only need today’s prices and scenarios.',
  'What are the 500 paths for?': (d) => `Bull, Bear, Hedge price and Flat are each one centre line. Real prices bounce around a trend, so the model draws 500 random month-to-month wiggles around each line, sized by how much diesel really moved month to month since 2006. That gives 2,000 possible years. The “bad-year bill” and the “worst-5% average” are the average of the worst 5% of them (the worst 1 in 20).`,
  'How were bear and bull built?': (d) => { const p = d.risk_model.scenarios.past, s = d.risk_model.settings; return `Look back at every month since ${p ? p.history_from.slice(0, 4) : '2006'} when diesel was expensive, like now (over ${p ? usd(p.threshold) : 'the median'}/gal; ${p ? p.ratios.length : 'about 100'} months). For each one, see where the price went over the following months, and scale it to start at today’s ${usd(s.spot)}. Line those outcomes up from worst to best: Bear is the one only 1 in 10 fell below, Bull the one only 1 in 10 rose above. The gray lines in “How the scenarios were made” are those past outcomes.` },
  'Why is so much still open?': (d) => { const k = d.exposure.kpis; return `MTA layers hedges in over about a year, so later months are only partly covered. The next 12 months are ${pct(k.next12_coverage)} hedged, leaving about ${mgal(k.next12_open)} gallons open.` },

  // 05 Decision
  'Why not just hedge for the worst case?': (d) => { const l = stops(d.risk_model), b = l.at(-1); return `The worst case for the bill is Bull, and the plan for Bull locks in the maximum (${pct(b.coverage)}). But nobody knows Bull is coming: if Bear happens instead, that plan overpays ${fmtM(b.by.Bear)} against the Bear plan. Hedging for one scenario only moves the mistake to the other one.` },
  'What does “least regret” mean?': (d) => { const m = d.risk_model.today.minimax_regret, b = d.risk_model.today.best_if_known, r = Object.fromEntries(Object.entries(m.by_scenario).map(([k, v]) => [k, v.expected - b[k].expected])), w = Math.max(...Object.values(r)); return `For every plan, take its biggest mistake over the four scenarios: how much more it costs than the best plan had you known the scenario. Least regret is the plan whose biggest mistake is smallest, solved exactly by the notebook: ${pct(m.total_coverage)} locked in, biggest mistake ${fmtM(w)}. At that point a Bear mistake and a Bull mistake cost the same, so it cannot be moved either way without making one of them worse. In class terms this is the minimax-regret choice.` },
  'How can a hedge percentage be a tree?': () => 'Textbook trees often turn a number into a few options (order 20, 40 or 60 units). Here each branch is not a guess from a list: it is the exact optimum for one question, solved over every month’s hedge amount. Lock in the max is best on average and in the worst case; least regret is the plan whose biggest mistake is smallest; your plan is the optimum at your slider setting. Move the slider and your branch moves continuously.',
  'Why does expected value pick the max?': () => 'Today’s hedge prices sit below where diesel is expected to go in most scenarios, so on average every extra gallon locked in saves money. Expected value and worst case (Bull) therefore both pick the maximum. Only least regret holds back, because locking in before a fall (Bear) is the one mistake left.',
  'Why do the two lines cross?': () => 'Moving right locks in more. That makes a Bull year cheaper (less fuel bought at high prices) and a Bear year dearer (more fuel locked above where prices fall). One mistake shrinks as the other grows, so they cross; near the crossing neither mistake is large.',
  'Why is a Bull mistake bigger than a Bear mistake?': (d) => { const l = stops(d.risk_model); return `In Bull, diesel can rise far above today’s hedge prices, so every gallon left open costs a lot: the Bear plan overpays up to ${fmtM(l[0].by.Bull)} if Bull comes. In Bear, prices fall less far below the hedge price, so locking in too much costs at most ${fmtM(l.at(-1).by.Bear)}. That is why the balanced plan sits closer to the Bull side.` },


  // 05 Decision · 50% base + margin
  'Why a 50% base?': (d) => { const i = d.risk_model.margin.ideas, f = i.find((r) => r.idea.startsWith('Futures view, neutral')); return `It is MTA’s own policy: hedge about half of each month’s fuel. We tested letting price scenarios decide the amount instead, and on the 2026 months it was never tuned on that “forecast view” came out ${f['validate vs_mta'] < 0 ? 'behind' : 'ahead of'} MTA by ${fmtM(Math.abs(f['validate vs_mta']))} (and ${fmtM(Math.abs(f['train vs_mta']))} ${f['train vs_mta'] < 0 ? 'behind' : 'ahead'} in training). So the model keeps the 50% and only lets you add a margin on top.` },
  'Why is the default margin what it is?': (d) => `It comes from the 50% floor + margin rule: the best adaptive method on 2021–24 was the futures tilt leaning toward a price spike (a scenario-weighted rule, not the LP), so the default applies it to today’s futures prices: the spike-weighted scenarios sit above today’s hedge prices, which gives ${signPct(pickMargin(d.risk_model))} on top of MTA’s 50%. The “Validation pick” mark (${signPct(d.risk_model.margin.default)}) is the margin that saved the most against MTA on 2021–2024; 2026 was kept as the test year and not used to pick it.`,
  'Why do the rules disagree?': () => 'Expected value and worst case both lean on the four scenarios, which mostly sit above today’s hedge price, so they say lock in as much as possible. Least regret balances a Bear mistake against a Bull mistake and lands in the middle. Steadiest past ignores the scenarios and asks which margin swung least in real history. When the rules disagree, the choice is about risk tolerance, which is what the margin slider is for.',
  'How is this a decision tree?': () => 'The square is the decision you make now: how big a margin to add on top of MTA’s 50%. Each branch is one margin. Each circle is chance: which scenario happens, 25% each. The triangles are the payoff, the average 12-month bill in that scenario (500 simulated price paths each). The dashed branch is the “buy information” branch: what you would pay with a perfect forecast.',
  'How do I read the tree?': () => 'Start at the square (your choice of margin), follow a branch to its circle (chance), then read the four triangles: the 12-month bill in each scenario. The number over each circle is the branch rolled back by the rule you picked (its expected bill, worst bill, biggest regret, or past swing). The bold branch is the rule’s choice; your margin is in purple.',
  'What is a perfect forecast worth?': (d) => { const rm = d.risk_model, w = rm.settings.weights, g = rm.margin.grid, best = (n) => Math.min(...g.map((x) => x.by_scenario[n].expected)), p = SCEN.reduce((s, n) => s + w[n] * best(n), 0), z = g.find((x) => Math.abs(x.margin - rm.margin.default) < 1e-9), ev = SCEN.reduce((s, n) => s + w[n] * z.by_scenario[n].expected, 0); return `If you knew which scenario was coming, you would pick the best margin for it every time and average ${fmtM(p)}. The default margin averages ${fmtM(ev)}, so a perfect forecast would be worth at most ${fmtM(ev - p)} over the next 12 months. Nobody sells that forecast, which is why the plan is chosen on risk instead.` },
  'What does the margin do?': (d) => `Each of the next ${d.risk_model.settings.horizon_months} months is topped up to 50% plus your margin. Months already above that keep what MTA holds (existing hedges are never sold), and no month goes above ${pct(d.risk_model.settings.max_coverage_effective)} because fuel use can come in ${pct(d.risk_model.settings.volume_range)} lower than expected.`,
  // 08 Backtest · every idea
  'How is each past month decided?': () => 'At the MTA report about 12 months before that fuel month, using only prices published by then. The margin is added on top of what MTA reported holding, locked at that report’s hedge price, and scored at the diesel price that really happened.',
  'Why was the forecast view dropped?': (d) => { const i = d.risk_model.margin.ideas, f = i.find((r) => r.idea.startsWith('Futures view, neutral')), o = i.find((r) => r.idea.startsWith('Old risk-aware')); return `With neutral risk it moved coverage by what the scenarios “expected” compared with the hedge price. It came out ${fmtM(Math.abs(f['train vs_mta']))} ${f['train vs_mta'] < 0 ? 'behind' : 'ahead of'} MTA in 2021–24 and ${fmtM(Math.abs(f['validate vs_mta']))} ${f['validate vs_mta'] < 0 ? 'behind' : 'ahead'} on held-out 2026. The old risk-aware model did better (${o['train vs_mta'] >= 0 ? '+' : '−'}${fmtM(Math.abs(o['train vs_mta']))} / ${o['validate vs_mta'] >= 0 ? '+' : '−'}${fmtM(Math.abs(o['validate vs_mta']))}) only because it hedged more in a rising market.` },
  'What are train and validate?': (d) => { const P = d.risk_model.margin.past, n = P.train.filter(Boolean).length; return `One split for every method: train = up to 2020 (what models learn from), validation = the ${n} fuel months of 2021–2024 (prices published before the first 2026 decision, in MTA’s January 2025 report; every knob, like the margin, is picked here), 2025 = scored but not used to pick, test = Jan–Oct 2026 (kept aside and scored once at the end). An idea that wins on validation but not on test was fitting the past, not learning anything.` },
  'Why did bigger margins win lately?': () => 'From 2021 to 2026 diesel mostly ended above the hedge price set a year earlier (the 2022 and 2026 spikes), so every extra gallon locked in saved money. The +20% margin was picked on 2021–24 savings, which were mostly rising-price years, and all ten 2026 test months favoured hedging more too. Over the 2009–2020 training years, which include the 2009, 2015 and 2020 falls, the steadiest margin was +5%. So +20% is a bet that a spike hurts more than a fall; the falling-losses ×2 score on the Scoreboard shows what it costs in falling months.',
  // 09 Machine learning
  'What is RMSE?': () => 'Root mean squared error: the typical size of a forecast’s miss, here in dollars per gallon. Each month’s miss is squared (so big misses count extra), averaged, then square-rooted back to $/gal. Lower is better.',
  'What is R²?': () => 'How much of the month-to-month variation a forecast explains. 1 means perfect, 0 means no better than always guessing the average, and below 0 means worse than that. On new months most models here are below 0.',
  'What is AUC?': () => 'Area under the ROC curve: how well a model ranks months where locking in paid off above months where it did not. 0.5 is a coin flip, 1.0 is perfect. It only looks at direction, not dollar size.',
  'What are train and validation?': () => 'Train = 2012–2020, the months every model learned from. Validation = MTA’s 2021–2024 months (prices published before the first 2026 decision), where methods are compared and settings like the margin are picked. 2025 is scored but not used to pick. Test = Jan–Oct 2026, scored once at the end and never used to pick anything. A model that is great on train and poor on validation or test has memorized instead of learned (overfitting).',
  'Why does the hedge price win?': () => 'The hedge price is the futures market’s own forecast, built by thousands of traders with far more information than five price signals. With about 170 monthly examples, the models mostly learn noise, so their price forecasts miss by more than the market does. That is a common, honest result for commodity prices. Calling the direction is easier, and direction is what drives the hedge.',
  'Why did a fixed 70% hedge save the most?': (d) => { const r = d.risk_model.tracks.table.find((x) => x.track === 'B' && x.method === 'Fixed +20% margin'); return `Because 2021–26 mostly rewarded locking in more. In ${d.risk_model.tracks.months.length} months diesel usually ended above the hedge price set a year earlier, with big spikes in 2022 and 2026, so the rule that always held the most (70%) saved the most against modeled MTA coverage: ${musd(r['saved 2021-24'])} on validation 2021–24 and ${musd(r['saved total'])} over all months. About 90% of the all-months total came from 2022 and Jan–Oct 2026; it cost a little more in 2024 and 2025. The adaptive methods sometimes held less and gave up part of that. In a falling market the same fixed 70% would lose money against MTA, so the result says more about these years than about the rule.` },
  'When did the risk-aware optimization beat MTA?': () => 'Mostly when diesel ended well above the hedge price, as in the 2022 and 2026 spikes: the replay usually held more fuel at the locked price than MTA, so each extra hedged gallon saved money. In months when diesel fell below the hedge price the extra hedges cost money, which shows as red bars. Each bar is MTA’s modeled cost that month minus the replay’s.',
  'How is the monthly difference calculated?': () => 'For each month: each method’s modeled fuel cost (gallons × its cost per gallon: the share it locked in at the hedge price, the rest at what diesel really cost). The advantage of A = cost of B − cost of A, so a bar above zero means A was cheaper that month. The running total in the bottom-right chart adds those bars from $0 and ends at total cost of B − total cost of A.',
  'Why does more coverage win in these years?': () => 'A hedge pays off when diesel ends above the price locked in. From 2021 to 2026 that happened in most months, and by a lot in 2022 and 2026, so the method holding more fuel at the hedge price usually came out cheaper. In months when diesel fell below the hedge price the order flips, which is where the other method’s bars appear.',
  'Was the advantage steady or concentrated?': () => 'Read the bottom-right running total: a steady climb means the advantage built month after month; a few steep steps mean it came from a handful of months, usually the 2022 and 2026 spikes. The takeaway names the three best months and the share of the net difference they supply.',
  'Why does the running total end where it does?': () => 'It is the sum of the monthly differences over the selected months, so it always equals total cost of B minus total cost of A in the KPIs above.',
  'What does the 50% floor do here?': () => 'Under the 50% floor + margin rule every method keeps MTA’s 50% and can only add 0 to 20 points, so coverage lines stay between 50% and 70%. Under the free hedge a method can go anywhere from 0% to 95%, so the two methods can differ much more.',
  'Why is this the default strategy?': () => 'It is chosen the same way every method was judged: on validation 2021–24 only, as the method that saved the most against MTA under the selected hedge rule. The 2026 test and the all-months total are shown as checks but never used to choose, so a lucky 2026 cannot decide the recommendation.',
  'Why consider anything more complex than a fixed hedge?': () => 'A fixed hedge never changes its mind: it did best in 2021–26 because prices mostly rose, and it would keep the same coverage into a falling market. Adaptive methods (the futures tilt, the optimization, the forecasts) can hold less when the market points down, trading some of that upside for flexibility. Today, under the 50% floor, several of them would hedge almost the same as the fixed rule, so the choice is about how each reacts when conditions change, and how easy it is to explain and audit.',
  'What is the estimated budget?': (d) => `About ${musd(d.risk_model.mta_budget)}: MTA’s budget price for each month in its latest report × the expected gallons. It is a reference line, not MTA’s official fuel budget, and because budget prices sit below today’s market prices, the simulated bills land above it.`,
  'What happens if prices fall?': () => 'Every gallon locked in now costs more than the market if diesel falls (the Bear scenario), so a strategy that hedges more has a higher bill there than keeping existing hedges only. That is the price of the protection it gives if prices rise; the bottom-right chart shows both sides.',
  'Why do better forecasts not save more?': () => 'Saving money only needs the direction (will diesel end above the hedge price?), not the exact price. A model can miss the price by a lot and still call the direction, and the big months (2022) decide most of the dollars.',
  'What does the floor do?': () => 'The floor is the coverage MTA always keeps, whatever a method says. MTA’s policy is about 50%. A lower floor gives the methods more room to differ from MTA, so wins and losses both get bigger.',
  'Why does training length matter?': () => 'A model trained only to 2016 learned from the 2014–2016 oil crash, so it expects prices to fall; trained to 2020 it has seen a recovery too. Same model, different history, different calls.',
  'Free hedge vs 50% floor?': () => 'The 50% floor rule keeps MTA’s own 50% hedge as a floor; a method can only add a margin of 0 to +20% on top, never go below 50%. The free hedge lets a method pick any coverage from 0 to 95%.',
  'What is overfitting?': () => 'When a model learns the noise in its training months instead of a pattern that repeats. You see it as a gap: low error on train, high error on validation. Small k, deep trees and long neural-network training all overfit here.',
  'How do I read the k curve?': () => 'k is how many similar past months KNN averages. At k = 1 it just copies the closest month, so training error is zero but validation error is high. As k grows the training error rises and the validation error flattens; the best k is where validation is lowest.',
  'What is feature importance?': () => 'Permutation importance: shuffle one signal so it carries no information and see how much worse the model gets. The bigger the jump in error, the more the model relied on that signal.',
  'What is the futures gap?': () => 'How far the hedge price sits above or below diesel today. Before 2021 there is no MTA hedge price, so training months use the NY Harbor futures price 12 months earlier (EIA contracts 1–4, carried out to 12 months) as a stand-in; it sits about $0.05/gal from MTA’s real prices where both exist.',
  'What is a confusion matrix?': () => 'A 2×2 count of right and wrong calls. Rows are what happened (up or down), columns are what the model said. The diagonal (green) is right; the off-diagonal (red) is wrong: a false alarm locks in before a fall, a miss leaves gallons open before a rise.',
  'What are precision and recall?': () => 'Precision: when the model said “lock in”, how often it was right. Recall: of all the months where locking in paid off, how many the model caught. A model that rarely says “up” can have high precision and very low recall, like KNN here.',
  'Why is always guessing a benchmark?': () => 'If most validation months went one way, a model that always says that answer is already that accurate without learning anything. A real model has to beat it.',
  'What is AHP?': () => 'The Analytic Hierarchy Process ranks options on several criteria at once. You compare the criteria two at a time (is steadiness more important than savings, and by how much on a 1–9 scale); AHP turns those comparisons into weights, scores every strategy on every criterion, and adds it up. Here the strategy scores come from the backtest and simplicity is a judgment.',
  'What is the consistency ratio?': () => 'It checks whether your comparisons agree with each other. If steadiness beats savings and savings beats simplicity, steadiness should beat simplicity by even more. A ratio of 0.10 or less is considered consistent; above that, some comparisons contradict each other and the weights should not be trusted.',
  'Why does the winner change?': () => 'Because the strategies trade off. Logistic regression saved the most overall but lost money in 2026 and swings the most; MTA as it is is the simplest but saves nothing; the futures tilt is steadier with smaller gains. Weight savings and the ranking moves toward prediction; weight steadiness and the worst month and it moves toward the protective strategies.',
  'How do I read the sliders?': () => 'Each row compares two criteria. Slide toward the one that matters more for MTA: one notch is “slightly” (3×), then “more” (5×), “much more” (7×) and “far more” (9×). The middle means equal. The bar under the sliders shows the weights that result.',
  'What is Track A?': (d) => `Track A lets every method choose the whole coverage, anywhere from 0% to ${pct(d.risk_model.tracks.a_max)}, with no 50% floor. Each method's chance that locking in pays off, p, becomes a coverage of ${pct(d.risk_model.tracks.a_max)}·p. It is the boldest version of prediction, so wins and losses are both larger.`,
  'Why keep the 50% floor?': (d) => { const t = d.risk_model.tracks.table, sw = (tr) => Math.min(...t.filter((r) => r.track === tr && !['reference', 'ceiling'].includes(r.family)).map((r) => r['saved 2026'])); return `It caps the damage when a forecast is wrong. In 2026 the worst method lost ${fmtM(Math.abs(sw('A')))} in Track A but only ${fmtM(Math.abs(sw('B')))} in Track B, because each method can only add up to +${pct(d.risk_model.tracks.b_cap)} on top of MTA's 50%.` },
  'Why not just use the best model?': (d) => { const t = d.risk_model.tracks.table.filter((r) => r.track === 'B' && r.family === 'machine learning'), b = t.reduce((a, r) => (r['saved 2021-24'] > a['saved 2021-24'] ? r : a)); return `The best machine-learning model in Track B on 2021–24 was ${b.method} (${fmtM(b['saved 2021-24'])} vs MTA), but it came out ${b['saved 2026'] < 0 ? 'behind by ' + fmtM(Math.abs(b['saved 2026'])) : 'ahead by ' + fmtM(b['saved 2026'])} in 2026. Choosing the winner after seeing the results is overfitting too, so the dashboard compares methods instead of trusting one.` },
  'What is walk-forward?': () => 'For each past month, the model is refit using only the outcomes that were already known on the day the decision was made, then asked for that one month. It is the honest version of a backtest: no month ever learns from its own future.',
  'Why did the neural network overfit?': (d) => { const r = d.risk_model.tracks.table.find((x) => x.track === 'A' && x.method === 'Neural network'); return `It has dozens of weights and only about ${d.risk_model.tracks.rows} monthly examples, so it memorises the training years (fit ${r['fit on 2012-25'].toFixed(2)}) instead of learning a rule. Walked forward, it called the direction right only ${pct(r['right direction'])} of the time and lost ${fmtM(Math.abs(r['saved 2026']))} on 2026 in Track A.` },
  'What is the edge?': () => 'How much the diesel price ended above (or below) the hedge price you could have locked about 12 months earlier, in percent. Above zero, locking in saved money; below zero, it cost money. The models try to predict it; their prediction becomes the margin.',
  'Why did the models miss 2026?': () => 'The 2026 spike came after a calm 2024–2025, when diesel sat near or below its hedge prices. Everything the models learned from recent months pointed to a small or negative edge, so most of them lowered the margin right before prices jumped. A price shock is exactly what past prices cannot see coming.',
  'What does right direction mean?': () => 'The share of months where the method called it right: said locking in would pay off when diesel did end above the hedge price, or said it would not when it did not. A coin flip scores about 50%.',
  // 06 Plan
  'Why not hedge 100%?': (d) => `Two reasons. Fuel use can miss by ±${pct(d.risk_model.settings.volume_range)}, so total coverage is capped at ${pct(d.risk_model.settings.max_coverage_effective)}. And “Avoid locking in before a fall” charges large new hedges for what they would lose if prices dropped, so the plan stops in between unless that setting is at 0.`,
  'What does the slider do?': () => 'It picks one plan between the Bear plan (lock in little: cheap if prices fall, costly if they spike) and the Bull plan (lock in the maximum: the reverse). Every stop is a plan the notebook already solved. Behind it are two settings, spike protection and fall avoidance, which both just move you along this line.',
  'Explain CVaR simply': () => 'CVaR 95% is the average bill in the worst 1 in 20 simulated years: a bad-year budget. “Protect against price spikes” moves the plan from aiming at the average bill (0) to aiming at this bad-year bill (1).',

  'What do the bold lines show?': () => 'What MTA would pay per gallon (modeled) in each scenario with your plan: the share already hedged at MTA’s locked price, the new hedges at today’s new-hedge price, and the rest at that scenario’s diesel price. The dotted lines are the diesel price itself, the same scenarios as on Market today.',
  'Why do the bold lines sit closer together?': () => 'Every gallon locked in costs the same whichever scenario happens, so the more the plan hedges, the less MTA’s price depends on the scenario. With nothing new hedged the bold lines would spread out like the dotted ones; fully hedged they would meet.',
  'What is the gray Bear-to-Bull bar?': () => 'Two reference plans: how much you would hold if you were sure of a Bear market (little) and if you were sure of a Bull market (a lot). The gray bar spans the two for each month. Turning on “Stay between Bear and Bull plans” keeps every month inside it.',
  'What does the 50% line mean?': () => 'MTA’s hedging target: about half of each month’s expected fuel. The model is not tied to it, so a month can land above or below it.',
  'What do Expected, Bad year and Worst mean?': (d) => { const c = d.risk_model.settings.cvar_level; return `Expected is the weighted average bill across the four scenarios and their 500 paths each. Bad year is CVaR ${pct(c)}: the average of the worst ${pct(1 - c)} of simulated years. Worst is the single most expensive simulated year.` },

  // 06 Scenarios
  'What is a required budget?': () => 'For one scenario, the average bill in its worst 5% of simulated years (CVaR 95%). It is how much you would need to set aside to be safe in that scenario.',
  'Why does the plan stop short of full cover?': () => 'The regret penalty and the fuel-volume cap keep it below 100%. That costs a little in a bull year but loses less if prices fall.',
  'Which scenario hurts the plan most?': () => 'Bull, and then Flat (prices staying at today’s high level), need the largest budgets, because the gallons still open are bought at higher prices. The plan narrows the gap between scenarios; the bars show the exact budgets for your settings.',

  'How does MTA’s adopted budget compare?': (d) => { const b = d.risk_model.mta_budget, over = SCEN.filter((n) => noNew(d).by_scenario[n].cvar > b); return `MTA’s adopted budget is ${musd(b)}: its budget price times expected gallons. With no new hedges, ${over.length === SCEN.length ? 'every scenario’s' : `${over.length} of ${SCEN.length} scenarios’`} bad-year bill is above it${over.length ? ` (${over.join(', ')})` : ''}. The bars show how much each plan closes that gap.` },
  'What does “best if you knew the future” mean?': (d) => { const s = d.risk_model.settings; return `For each scenario, the plan that would be cheapest on average if you were sure it would happen, inside the same ${pct(s.min_new)}–${pct(s.max_coverage_effective)} bounds. It is a reference point: no plan knows which scenario will come.` },
  'Which scenario calls for the most hedging?': (d) => { const rm = d.risk_model, cov = SCEN.map((n) => totals(rm, rm.today.best_if_known[n].coverage).coverage), hi = cov.indexOf(Math.max(...cov)), lo = cov.indexOf(Math.min(...cov)); return `${SCEN[hi]}: if you knew it was coming you would hedge ${pct(cov[hi])} of the next ${rm.settings.horizon_months} months. ${SCEN[lo]} calls for the least, ${pct(cov[lo])}. Your plan has to work without knowing which one comes.` },

  // 07 Backtest
  'Are two price spikes enough to trust it?': () => 'No. Most of the edge comes from the 2022 and 2026 spikes. The 2008–2026 check on this page shows the edge mostly disappears over a longer history.',
  'What does “Beat MTA” count?': (d) => `The number of the ${d.risk_model.backtest.months.length} past months in which the rule’s cost per gallon was below MTA’s reported cost.`,
  'Why does the edge disappear over 2008–2026?': () => 'Before Dec 2020 there are no MTA hedge prices, so a new hedge is priced from NY Harbor futures 12 months earlier. Over 18 years rising and falling years roughly cancel out: hedging changes when you pay more than how much you pay.',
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
