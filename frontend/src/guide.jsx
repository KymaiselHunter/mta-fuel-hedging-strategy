import { usd, pct, monthLabel, monthLong } from './format'
import { roadAnswers } from './road'
import { SECTIONS } from './sections'

// "About this dashboard": the fixed explanation the assistant posts the first time each page is opened
// (and again from "Summarize this dashboard"). Not AI: plain text built from this notebook run's payload.
// Each page gives what it shows, the data behind it, and its limits. The page's live takeaway
// (which follows the filters) is added under it by the page itself (components/ui Takeaway).
const span = (a, b) => (a === b ? monthLabel(a) : `${monthLabel(a)} – ${monthLabel(b)}`)

export const GUIDE = {
  explore: (d) => {
    const src = d.explore.sources, m = d.meta
    return {
      what: 'How MTA’s locked-in hedge prices compared with the diesel market, month by month. Top left is the main comparison: MTA’s average hedge price against the NY Harbor spot price. Next to it, the months where hedging saved money (green) or cost money (red). Below: how much fuel MTA had hedged, and 20 years of diesel prices for context.',
      data: src
        ? `${m.evaluated_months} fuel months (${span(m.first_month, m.last_month)}) of MTA hedge positions from two sources: MTA’s monthly Fuel Hedge Program reports, then NY open data (table). Diesel prices: FRED NY Harbor ULSD spot, ${src.fred.months} months (${span(src.fred.first, src.fred.last)}).`
        : `${m.evaluated_months} fuel months of MTA hedge positions, and FRED NY Harbor ULSD spot prices.`,
      table: src && <SourceTable src={src} />,
      limits: [
        'Positions are monthly report snapshots, not individual trades. Each fuel month uses the last report before it.',
        ...(src ? [
          `${src.older_reports.exact_reports} reports are exact Excel files; the other ${src.older_reports.rounded_reports} PDF reports and the open data are rounded to the printed digits.`,
          `${src.combined.missing_report_months} report months are missing (${src.combined.missing_reports.map(monthLabel).join(', ')}).`,
          `${src.older_reports.flagged_rows} rows that look like MTA price errors are kept but not used.`,
        ] : []),
        'Costs are NY Harbor $/gal benchmarks before delivery charges, not MTA invoices.',
      ],
    }
  },
  optimization: (d) => ({
    what: 'The hindsight model, laid out like an Excel Solver model. Pick a month to see its inputs (spot price and MTA’s hedge price), the decision (how much of the month to hedge), the bounds, and the cost per gallon Solver minimizes.',
    data: `${d.hindsight.months.length} fuel months of realized spot prices and MTA’s average locked-in hedge prices.`,
    limits: [
      'It uses prices nobody knew when hedges were bought, so it is a ceiling to compare against, not a strategy.',
      'Each month is solved on its own; a joint check over all months gives the same answer because nothing links the months (no shared budget or limit). Cost is a straight line in coverage, so the answer is always 0% or 100%.',
      'New hedges are assumed to cost the same as MTA’s average locked price for that month.',
    ],
  }),
  result: (d) => ({
    what: 'What hedging cost or saved, per gallon and in dollars, for four policies: no hedging, MTA’s reported coverage, a constant 50%, and perfect foresight. Savings on this page are against not hedging. Perfect foresight here is the 0%–100% known-price exercise from page 03, not the constrained ceiling on the Scoreboard. Top left is the total bill; next to it, savings against not hedging. Below: how much each policy hedged each month, and the monthly bill.',
    data: `${d.hindsight.months.length} fuel months (${span(d.meta.first_month, d.meta.last_month)}). Dollars = estimated gallons × cost per gallon.`,
    limits: [
      'Gallons per month are estimated (hedged gallons ÷ reported coverage), not metered fuel use.',
      'Dollar figures are fuel operating cost estimates at the NY Harbor benchmark, not MTA revenue or invoices.',
      'Perfect foresight is a benchmark: it knew every month’s price in advance.',
    ],
  }),
  overview: (d) => ({
    what: 'The cover page: the business question and the short answer, how to read the savings numbers, the five original datasets and why each is used (click one to see it as a spreadsheet), the headline numbers, and the twelve pages as a table of contents.',
    pages: Object.entries(roadAnswers(d)).filter(([k]) => k !== 'overview').map(([k, a]) => { const x = SECTIONS.find((y) => y.id === k); return [`${x.num} ${x.name}`, a] }),
    data: `MTA’s monthly fuel hedge reports (Dec 2020 – ${monthLong(d.meta.latest_report)}), NY Harbor diesel prices from FRED (2006–2026), and the notebook’s models.`,
    limits: ['Historical costs are modeled from MTA’s reported positions and NY Harbor prices before delivery charges, not invoices or swap settlements.', 'Every savings figure names its baseline: not hedging (pages 04 and 08), modeled MTA coverage or not hedging (10 and 11), or keeping existing hedges only (12).'],
  }),
  market: (d) => {
    const rm = d.risk_model, s = rm.settings
    return {
      what: `Where MTA stands today, with no model yet: spot diesel, what MTA already holds for the next ${s.horizon_months} months and how much is still exposed, what its existing hedges cost against what a new hedge would cost for each month, where prices could go (how those scenarios are built is on page 06), and the no-new-hedges baseline bill.`,
      data: `MTA’s ${monthLong(d.meta.latest_report)} hedge report, FRED spot (${usd(s.spot)}/gal in ${monthLong(s.spot_month)}), and simulated price paths built from 2006–2026 FRED history.`,
      limits: [
        'New-hedge prices are estimates: nine of the next 12 are interpolated toward spot and three are inferred from MTA’s own recent purchases.',
        'Latest spot price: October 2026. Positions: November 2026 report.',
        'The four scenarios (rising, falling and flat prices, and the hedge-price path) are assumptions, not forecasts, weighted 25% each.',
      ],
    }
  },
  risksetup: () => ({
    what: 'Where the uncertainty comes from and how it becomes an input to the optimization, in three steps. The simulated price matrix S: each row is one possible year, each column is one delivery month. Step 1: four market conditions in plain English, each marked as historical observation (Bear and Bull: the 10th and 90th percentile of what diesel did after past high-price months, scaled to today), market estimate (Hedge price: the prices MTA could lock in today) or modeling assumption (Flat; the equal 25% weights). Step 2: 500 simulated monthly price paths per condition, 2,000 in all: possible futures, not forecasts. Step 3: the simulated price matrix S, shown as one real row per scenario next to F, the price to lock in today; pick a month to compare F with all 2,000 values of S (average, range, how often locking in is cheaper than waiting). Optional blocks open the full 2,000-row matrix and the historical percentiles behind Bear and Bull.',
    data: 'Notebook Section 6: FRED NY Harbor diesel 2006–2026 for the scenarios and paths; MTA’s November 2026 report for the new-hedge prices.',
    limits: ['The four conditions are weighted equally.', 'The 500 paths per condition add month-to-month noise (real moves at half size) around each line; they do not create new conditions.'],
  }),
  riskopt: () => ({
    what: 'Choose new gallons now to balance the average bill, expensive years and overpaying if prices fall. The risk-aware optimization is laid out like the page 03 Solver sheet. The two risk preferences (top row) are shared with page 08; every number is the notebook’s saved solve for that pair. Above the sheet: the expected annual bill and the average of the worst 5% of years (spending), kept apart from the regret penalty and the objective score (they steer and rank the solver; they are not spending). Gray inputs: expected demand Q, already hedged H at price K, new hedge price F, and the 2,000 simulated prices S (the sheet shows their average). Yellow: the 12 decision cells, additional gallons to lock in today, solved together. Purple: the two risk preferences, λ (the weight on the bad-year bill; the average bill gets 1 − λ) and the regret preference r, plus the regret charge each month (it uses r and grows faster with every extra gallon). Green: the constraints, with binding ones marked. Blue: the objective at the foot of the sheet, (1 − λ) × average bill + λ × bad-year bill (CVaR95, the average of the worst 5% of the 2,000 futures) + regret penalty; a score, not a bill. Right: the selected month with its limits and what MTA pays if diesel rises or falls, and how the worst-100 average is calculated. “Show the mathematics” opens the full Solver formulation.',
    data: 'Notebook Section 7: MTA’s November 2026 hedge report and the 2,000 simulated paths. Each of the 25 preference settings is the notebook’s own solve; the page never re-solves or interpolates.',
    limits: ['λ is the weight on the worst-5% average, not the chance prices rise.', 'Regret is a penalty for locking in too much before prices fall; it guides the solver and MTA never pays it. The objective score includes it, so it is not a fuel bill.'],
  }),
  riskresult: () => ({
    what: 'Page 04 again, with the risk-aware optimization (purple) added: how close a method that does not know the future gets to perfect foresight. The risk and regret preferences at the top right are shared with page 07. History 2021–26: top left, total fuel cost (label) and what each policy saved against not hedging (bar); bottom left, when the risk-aware replay beat MTA’s actual hedging (green bars: cheaper than MTA that month, red: dearer; hover for both coverages); bottom right, the monthly fuel cost. The risk-aware policy there is the notebook’s historical monthly replay: each delivery month decided about 12 months ahead with only the prices known then. It is a different calculation from the joint 12-month forward plan shown top right. The month range, policy chips and unit switches work as on 04. Simulated future (top right, dashed): the next 12 months on 2,000 simulated futures, how much the plan saves or costs against keeping existing hedges only if diesel rises, falls, stays flat or follows the hedge curve; the coverage, expected annual cost and worst-5% average above the charts belong to that plan.',
    data: 'Notebook Section 8: the 25 solved settings on the 2,000 futures, and the walk-forward replay over MTA’s reports (backtest_grid).',
    limits: ['2021–26 had two big spikes, which reward locking in more; a falling market would favour average-cost plans.', 'Months won: a month counts as a win or a loss only when the difference is more than $5,000; smaller differences are ties.', 'Methods are compared on 2021–24 (validation); Jan–Oct 2026 is the test, never used to pick.'],
  }),
  compare: (d) => ({
    what: 'Two methods side by side on exactly the same months, fuel demand and hedge rule. Pick Method A and Method B at the top right (MTA as reported is the default B; the Scoreboard’s “Compare methods” button opens this page with its two picks, rule and period). The rule chips switch between the free hedge (0–95%) and MTA’s 50% floor + up to 20%; the period chips pick validation 2021–24, 2025, the Jan–Oct 2026 test or all months, and From/To (or a drag across any chart) sets a custom range. KPIs: each method’s total fuel cost, the net difference, average coverage (gallon-weighted) and months won (within $5,000 counts as a tie). Top left: monthly hedge coverage (% or gallons). Top right: monthly fuel cost ($ or $/gal). Bottom left: the monthly advantage of A = cost of B − cost of A (above zero: A cheaper; below: B cheaper). Bottom right: its running total from $0, which ends at the total cost difference.',
    data: `Notebook Sections 10–11: ${d.risk_model.tracks.months.length} MTA fuel months (validation 2021–24, 2025, test Jan–Oct 2026). Each method’s monthly cost = MTA’s modeled cost that month minus the method’s saving against MTA, so totals match the Scoreboard.`,
    limits: ['Historical replay on modeled costs (reported hedges and published prices), not invoices.', 'Perfect foresight knows each month’s price in advance: a benchmark, not a strategy.', 'The futures tilt is a scenario-weighted rule, not the linear-programming optimization.', 'Differences describe what happened; they do not by themselves explain why.'],
  }),
  recommend: (d) => ({
    what: `The conclusion: what MTA could do next and what it would cost or protect. The default strategy is chosen on validation 2021–24 only (most saved against MTA under the selected rule); the 2026 test and the all-months total are shown only as checks. Pick any other forward-looking method at the top right; perfect foresight is a historical benchmark and cannot be picked. Top left: the strategy, its hedge rule, coverage today and proposed for the next 12 months, the additional gallons to lock in now, how it decides and why management might choose it. Top right: the next 12 months on 2,000 simulated futures against existing hedges only (no new hedges): expected bill, worst-5% average, the worst-5% bill above the estimated budget, coverage and gallons still at market prices. Bottom left: what MTA already holds for every fuel month in its latest report, what to add now (next ${d.risk_model.impact?.horizon || 12} months) and what to buy in later reports. Bottom right: the four price scenarios, as the scenario average or the worst 5%, against existing hedges only and MTA’s usual buying, with the estimated budget line.`,
    data: 'Notebook Section 12: MTA’s November 2026 hedge report, the four price scenarios and 2,000 paths, the Scoreboard methods (forecasts fit on data through 2020 and given today’s inputs), and a budget proxy (budget price × expected gallons).',
    limits: ['Modeled estimates, not guaranteed savings; fees and collateral for the swaps are not included.', 'The four scenarios are weighted equally; they are not forecasts.', '2021–26 contained two price spikes, which rewarded hedging more; a falling market would favour hedging less.', 'Existing hedges are never sold, so a method that wants less than MTA already holds adds nothing.', 'The costs cover the next 12 months; the purchase schedule runs through September 2028.', 'Pages 07–08’s joint 12-month optimization is a separate model. Here, rules set a target for each month, the optimization options solve the 22 upcoming months jointly and are clipped to the selected rule, and only the first 12 months enter the cost comparison.', 'The budget line is a proxy; check its scope before reading a shortfall into it.'],
  }),
  planOld: (d) => ({
    what: `Decision theory for the next ${d.risk_model.settings.horizon_months} months. The decision (square) is the margin on top of MTA’s 50% floor; the chance node (circle) is which of four price scenarios happens; the leaf is the 12-month bill. Pick a rule (expected value, worst case, least regret, steadiest past) to roll the tree back; click a table row to use a margin. It starts at the futures-based optimization that saved the most in the 50% floor + margin rule. Right: the plan month by month, its bills, and the budget each scenario would need.`,
    data: 'Notebook Section 8: target coverage = 50% + margin per month, on top of the hedges MTA already holds.',
    limits: [
      `Every month gets at least ${pct(d.risk_model.settings.min_new)} new and at most ${pct(d.risk_model.settings.max_coverage_effective)} total coverage (fuel volume can miss by ±${pct(d.risk_model.settings.volume_range)}).`,
      'The four scenarios are treated as equally likely, and a bad year is the average of the worst 1 in 20.',
    ],
  }),
  models: (d) => ({
    what: 'How well does each forecast predict the diesel price a month will pay, at the moment MTA had to decide? Every model learns once from 2012–2020 (train) and is judged on MTA’s 2021–2024 months (validation) and Jan–Oct 2026 (test), in $/gal (RMSE, R²) and on direction. The baseline trusts the hedge price. The chart puts both on one timeline: training months on the left, validation months shaded on the right.',
    data: `${d.risk_model.tracks.rows} monthly decisions since ${d.risk_model.tracks.first.slice(0, 4)}; five signals: diesel change over 3 and 12 months, volatility, price vs its 5-year average, and the gap between the hedge price and diesel.`,
    limits: ['About 170 examples is very little for machine learning, so the models overfit.', 'Before 2021 there is no MTA hedge price: each training month uses the NY Harbor futures price 12 months earlier as a stand-in (EIA’s contracts 1–4, carried out to 12 months; about $0.05/gal from MTA’s real prices where both exist).', 'Methods are compared and picked on 2021–24 (validation); Jan–Oct 2026 is the untouched test.', 'Forecast performance changed across periods: some models that beat the baseline on validation trailed it on the test.'],
  }),
  scoreboard: (d) => ({
    what: 'One yardstick for optimization and prediction: every method makes MTA’s hedging decisions on 2021–2026, which no model trained on; methods are compared and picked on 2021–24 (validation) and judged once on 2026 (test), in dollars against modeled MTA coverage. An optional weighted score counts losses vs MTA in falling-price months twice; it is a sensitivity ranking, not dollar savings. Free hedge (0–95%) lets each method choose 0–95% coverage; 50% floor + up to 20% keeps MTA’s 50% floor and lets it add 0 to +20%. Left: every method’s saving. Right: a financial comparison of every method for the selected period and rule: total fuel cost, saved against not hedging, saved against modeled MTA coverage, average coverage and the adaptive rank (fixed rules, baselines and perfect foresight are unranked; the best fixed rule and best adaptive method sit side by side in the KPIs); click a column to sort, click bars or rows to highlight. The Risk and Skill views show downside risk and forecast skill vs decision skill. Pick two methods (bars or rows) and press “Compare methods” to open them on page 11, Head-to-head, with the same rule and period.',
    data: `${d.risk_model.tracks.months.length} MTA months (validation 2021–24, 2025 scored separately, test Jan–Oct 2026), MTA’s reported coverage, hedge prices and fuel volumes.`,
    limits: ['Optimization makes no price forecast, so it has no price-miss score.', 'Six years of months: one big 2022 spike drives a lot of the totals.'],
  }),
  toolkit: (d) => ({
    what: 'Each class technique, tuned and inspected like the course notebooks: coefficients for linear and logistic regression, error vs k for KNN, error vs depth for the decision tree, the neural network’s loss curve, and the smoothing weight and window. Right: which signals each model leans on (permutation importance).',
    data: `Train 2012–${d.risk_model.class_eval.train_end} (${d.risk_model.class_eval.train_n} months) · validation 2021–2024 (${d.risk_model.class_eval.val_n} months; 2026 kept for test). Errors in $/gal.`,
    limits: ['Feature importance is measured on the training data.', 'Tuning curves use the 2021–24 validation months only; the 2026 test year is left out.'],
  }),
  classify: (d) => ({
    what: 'The hedge only needs the direction, so every forecast becomes an up/down call (“up” = diesel ends above the hedge price, so locking in pays off). Left: the confusion matrix on train and validation. Right: the classification report (accuracy, precision, recall, F1, AUC) or the ROC curves.',
    data: `Validation: ${Math.round(d.risk_model.class_eval.val_up * 100)}% of months were up.`,
    limits: ['With 70 validation months, one or two calls move accuracy by a few points.'],
  }),
  verdict: () => ({
    what: 'An Analytic Hierarchy Process (AHP) over the strongest strategies from Tracks A and B plus MTA as it is. You compare five criteria two at a time (savings, the held-out 2026 test, steadiness, worst month, simplicity); the page turns those comparisons into weights, checks their consistency, and ranks the strategies live.',
    data: 'Savings, 2026, steadiness and worst month come from the Track A and B backtests (70 MTA months, walk-forward). Simplicity is a judgment on a 1–9 scale.',
    limits: ['The weights are opinions: different priorities pick different winners, which is the point.', 'Data criteria are rescaled to 1–9 before comparing, so a small gap between strategies can still look large.'],
  }),
  trackA: (d) => ({
    what: 'Track A, free hedge: every method chooses the whole coverage (0–95%, no 50% floor) on MTA’s 2021–2026 months, and is scored against modeled MTA coverage. Methods: the risk-aware optimization with futures, two smoothing forecasts, and five machine-learning models (linear and logistic regression, k-nearest neighbours, a decision tree, a neural network). Every forecast learned once from 2012–2020.',
    data: `${d.risk_model.tracks.months.length} MTA fuel months; forecasts learn from ${d.risk_model.tracks.rows} monthly decisions since ${d.risk_model.tracks.first.slice(0, 4)}, fitted once on 2012–2020 and applied to 2021–2026 (validation).`,
    limits: ['About 170 examples is very little for machine learning, so models overfit easily.', 'Diesel mostly rose over 2021–2026, which favours hedging more; a falling market would flip some rankings.'],
  }),
  trackB: (d) => ({
    what: 'Track B, 50% + margin: the same methods, but MTA keeps its 50% and each method only chooses the extra margin on top (0% to +20%, never below 50%).',
    data: `The same ${d.risk_model.tracks.months.length} validation months and forecasts as Track A.`,
    limits: ['Six years of months, and the 2022 spike drives much of the total: a check, not proof.', 'Margins are added at each decision report’s hedge price; MTA’s own later purchases stay as they were.'],
  }),
}

// 01 Data: the two hedge-position sources side by side (moved here from the old "Data and limitations" card).
function SourceTable({ src }) {
  const o = src.older_reports, d = src.open_data, n = (v) => v.toLocaleString()
  const s2 = (a, b) => (a === b ? monthLabel(a) : `${monthLabel(a)}–${monthLabel(b)}`)
  return (
    <table className="t tight g-table">
      <thead><tr><th></th><th className="num">MTA reports</th><th className="num">Open data</th></tr></thead>
      <tbody>
        <tr><td>Reports · rows</td><td className="num">{o.reports} · {n(o.rows)}</td><td className="num">{d.reports} · {n(d.rows)}</td></tr>
        <tr><td>Report months</td><td className="num">{s2(o.report_first, o.report_last)}</td><td className="num">{s2(d.report_first, d.report_last)}</td></tr>
        <tr><td>Exact · rounded</td><td className="num">{o.exact_reports} · {o.rounded_reports}</td><td className="num">all rounded</td></tr>
        <tr><td>Missing months</td><td className="num">{o.missing_report_months}</td><td className="num">{d.missing_report_months}</td></tr>
      </tbody>
    </table>
  )
}

// The guide message body. `slot` is where the page's live takeaway (and Next button) is drawn.
export function GuideBody({ page, data, slotRef }) {
  const g = data && GUIDE[page]?.(data)
  if (!g) return null
  return (
    <>
      <p>{g.what}</p>
      {g.pages && <><div className="g-h">What each page answers</div>
        <ul className="g-pages">{g.pages.map(([n, t]) => <li key={n}><b>{n}.</b> {t}</li>)}</ul></>}
      <div className="g-h">The data</div>
      <p>{g.data}</p>
      {g.table}
      <div className="g-h">Limitations</div>
      <ul>{g.limits.map((l) => <li key={l}>{l}</li>)}</ul>
      {slotRef && <div className="g-take" ref={slotRef} />}
    </>
  )
}
