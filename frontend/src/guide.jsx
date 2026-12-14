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
      'Each month is solved on its own and cost is a straight line in coverage, so the answer is always 0% or 100%.',
      'New hedges are assumed to cost the same as MTA’s average locked price for that month.',
    ],
  }),
  result: (d) => ({
    what: 'What hedging cost or saved, per gallon and in dollars, for four policies: no hedging, MTA’s actual hedging, a constant 50%, and perfect foresight. Top left is the total bill; next to it, savings against not hedging. Below: how much each policy hedged each month, and the monthly bill.',
    data: `${d.hindsight.months.length} fuel months (${span(d.meta.first_month, d.meta.last_month)}). Dollars = estimated gallons × cost per gallon.`,
    limits: [
      'Gallons per month are estimated (hedged gallons ÷ reported coverage), not metered fuel use.',
      'Dollar figures are fuel operating cost estimates at the NY Harbor benchmark, not MTA revenue or invoices.',
      'Perfect foresight is a benchmark: it knew every month’s price in advance.',
    ],
  }),
  overview: (d) => ({
    what: 'The cover page: what hedging is, how to read the savings numbers, the five original datasets and why each is used (click one to see it as a spreadsheet), the headline numbers, and the twelve pages as a table of contents.',
    pages: Object.entries(roadAnswers(d)).filter(([k]) => k !== 'overview').map(([k, a]) => { const x = SECTIONS.find((y) => y.id === k); return [`${x.num} ${x.name}`, a] }),
    data: `MTA’s monthly fuel hedge reports (Dec 2020 – ${monthLong(d.meta.latest_report)}), NY Harbor diesel prices from FRED (2006–2026), and the notebook’s models.`,
    limits: ['Every dollar figure is against what MTA actually paid, on NY Harbor prices before delivery charges.'],
  }),
  market: (d) => {
    const rm = d.risk_model, s = rm.settings
    return {
      what: `Where MTA stands today, with no model yet: spot diesel, what MTA already holds for the next ${s.horizon_months} months and how much is still exposed, what its existing hedges cost against what a new hedge would cost for each month, where prices could go (how those scenarios are built is on page 06), and the no-new-hedges baseline bill.`,
      data: `MTA’s ${monthLong(d.meta.latest_report)} hedge report, FRED spot (${usd(s.spot)}/gal in ${monthLong(s.spot_month)}), and simulated price paths built from 2006–2026 FRED history.`,
      limits: [
        'New-hedge prices are backed out from MTA’s own recent purchases; months closer than about 10 months are interpolated toward spot (an assumption).',
        'The four scenarios are scenarios, not forecasts, and are treated as equally likely.',
      ],
    }
  },
  risksetup: () => ({
    what: 'Where the uncertainty comes from and how it becomes an input to the optimization, in three steps. Step 1: four market conditions in plain English, each marked as historical observation (Bear and Bull: the 10th and 90th percentile of what diesel did after past high-price months, scaled to today), market estimate (Hedge price: the prices MTA could lock in today) or modeling assumption (Flat; the equal 25% weights). Step 2: 500 simulated monthly price paths per condition, 2,000 in all: possible futures, not forecasts. Step 3: the simulated price matrix S, shown as one real row per scenario next to F, the price to lock in today; pick a month to compare F with all 2,000 values of S (average, range, how often locking in is cheaper than waiting). Optional blocks open the full 2,000-row matrix and the historical percentiles behind Bear and Bull.',
    data: 'Notebook Part 4: FRED NY Harbor diesel 2006–2026 for the scenarios and paths; MTA’s November 2026 report for the new-hedge prices.',
    limits: ['The four conditions are weighted equally.', 'The 500 paths per condition add month-to-month noise (real moves at half size) around each line; they do not create new conditions.'],
  }),
  riskopt: () => ({
    what: 'The risk-aware optimization laid out like the page 03 Solver sheet. The two risk preferences (top row) are shared with page 08; every number is the notebook’s saved solve for that pair. Above the sheet: the expected annual bill and the average of the worst 5% of years (spending), kept apart from the regret penalty and the objective score (they steer and rank the solver; they are not spending). Gray inputs: expected demand Q, already hedged H at price K, new hedge price F, and the 2,000 simulated prices S (the sheet shows their average). Yellow: the 12 decision cells, additional gallons to lock in today, solved together. Purple: the two risk preferences, λ (the weight on the bad-year bill; the average bill gets 1 − λ) and the regret preference r, plus the regret charge each month (it uses r and grows faster with every extra gallon). Green: the constraints, with binding ones marked. Blue: the objective at the foot of the sheet, (1 − λ) × average bill + λ × bad-year bill (CVaR95, the average of the worst 5% of the 2,000 futures) + regret penalty; a score, not a bill. Right: the selected month with its limits and what MTA pays if diesel rises or falls, and how the worst-100 average is calculated. “Show the mathematics” opens the full Solver formulation.',
    data: 'Notebook Part 5: MTA’s November 2026 hedge report and the 2,000 simulated paths. Each of the 25 preference settings is the notebook’s own solve; the page never re-solves or interpolates.',
    limits: ['λ is the importance given to expensive outcomes, not the chance prices rise; the bad-year level stays at 95%.', 'The regret penalty guides the solver; MTA never pays it.'],
  }),
  riskresult: () => ({
    what: 'What the plan buys and what it gives up. The two risk preferences at the top right are shared with page 07 (each of the 25 combinations is a plan the notebook solved). First: the trade-off against a named baseline (existing hedges only, or MTA’s usual buying) on the same 2,000 futures: how much less the plan costs on average if a Bull market comes and how much more if a Bear market comes (averages within each scenario’s 500 futures), plus share hedged, expected annual bill and the average of the most expensive 5% of years. Then the plan and the baseline side by side. “Compare all plans” opens every plan and how the plan moves as λ changes. “Historical replay” opens a different question: the same method decided one delivery month at a time, about 12 months ahead, on 2021–26 prices that actually happened, against what MTA paid.',
    data: 'Notebook Parts 5–6: the 25 solved settings on the 2,000 futures, and the walk-forward replay over MTA’s reports (backtest_grid).',
    limits: ['2021–26 had two big spikes, which reward locking in more; a falling market would favour average-cost plans.', 'Methods are compared on 2021–24 (validation); 2026 is the test year, never used to pick.'],
  }),
  plan: (d) => ({
    what: 'One method at a time against MTA. Top: how much of each month’s fuel it locked in versus MTA (as a share or in dollars), with what it saved (green) or cost (red) that month behind. Bottom: what that made each gallon cost (locked share at the hedge price, the rest at the market price) versus what MTA paid. The last card says what the method would lock in for the next 12 months, where it can plan ahead.',
    data: `${d.risk_model.tracks.months.length} validation months: MTA’s reported coverage, hedge prices and fuel volumes; each method’s coverage from notebook Part 8.`,
    limits: ['Forecasting models give no plan for the next 12 months here; only the optimizations and fixed rules do.', 'Methods are compared and picked on 2021–24 (validation); 2026 is the untouched test year.'],
  }),
  impact: (d) => ({
    what: `The result for MTA, for any Scoreboard method (pick it at the top; it starts on ★, the best adaptive method on validation 2021–24, not an overall winner). The header names the switch from page 08: the joint optimization (83% at the default preferences) is solved for 12 months together on simulated futures, while these methods are rules scored month by month on past prices, so they are defined differently. Top left: what MTA already holds for every fuel month in its latest report and the method’s target: the first ${d.risk_model.impact?.horizon || 12} months are locked in now, the later months are bought report by report as they come closer, as MTA does today. Top right: the average of the most expensive 5% of years for the next 12 months in each price scenario (not a required budget), against an estimated budget at report prices; the mean-cost optimum if the scenario were known is solved at λ 0 with regret off, so it is not the lowest possible tail cost. Bottom: the modeled cost each year 2021–26 at MTA’s reported coverage (reconstructed, not invoices) and with the method. Forecasting models (smoothing and machine learning) are run forward on today’s prices to give their plan.`,
    data: 'Notebook Parts 3–8 and the Impact cell: MTA’s November 2026 hedge report, the four price scenarios and 2,000 paths, the Part 8 models fit on 2012–2020, the estimated budget at report prices (budget price × expected gallons) and MTA’s 2021–26 months (validation 2021–24, test 2026).',
    limits: ['Budgets cover the fuel itself; fees and collateral for the swaps are not included.', 'The winner was picked on 2021–24, so its savings there are optimistic; 2026 is the honest test.', 'Existing hedges are never sold, so a method that wants less than MTA already holds just adds nothing.'],
  }),
  planOld: (d) => ({
    what: `Decision theory for the next ${d.risk_model.settings.horizon_months} months. The decision (square) is the margin on top of MTA’s 50% floor; the chance node (circle) is which of four price scenarios happens; the leaf is the 12-month bill. Pick a rule (expected value, worst case, least regret, steadiest past) to roll the tree back; click a table row to use a margin. It starts at the futures-based optimization that saved the most in the 50% floor + margin rule. Right: the plan month by month, its bills, and the budget each scenario would need.`,
    data: 'Notebook Part 7: target coverage = 50% + margin per month, on top of the hedges MTA already holds.',
    limits: [
      `Every month gets at least ${pct(d.risk_model.settings.min_new)} new and at most ${pct(d.risk_model.settings.max_coverage_effective)} total coverage (fuel volume can miss by ±${pct(d.risk_model.settings.volume_range)}).`,
      'The four scenarios are treated as equally likely, and a bad year is the average of the worst 1 in 20.',
    ],
  }),
  models: (d) => ({
    what: 'How well does each forecast predict the diesel price a month will pay, at the moment MTA had to decide? Every model learns once from 2012–2020 (train) and is judged on MTA’s 2021–2024 months (validation) and 2026 (test), in $/gal (RMSE, R²) and on direction. The baseline trusts the hedge price. The chart puts both on one timeline: training months on the left, validation months shaded on the right.',
    data: `${d.risk_model.tracks.rows} monthly decisions since ${d.risk_model.tracks.first.slice(0, 4)}; five signals: diesel change over 3 and 12 months, volatility, price vs its 5-year average, and the gap between the hedge price and diesel.`,
    limits: ['About 170 examples is very little for machine learning, so the models overfit.', 'Before 2021 there is no MTA hedge price: each training month uses the NY Harbor futures price 12 months earlier as a stand-in (EIA’s contracts 1–4, carried out to 12 months; about $0.05/gal from MTA’s real prices where both exist).', 'Methods are compared and picked on 2021–24 (validation); 2026 is the untouched test year.'],
  }),
  scoreboard: (d) => ({
    what: 'One yardstick for optimization and prediction: every method makes MTA’s hedging decisions on 2021–2026, which no model trained on; methods are compared and picked on 2021–24 (validation) and judged once on 2026 (test), in dollars against what MTA actually paid. An optional score counts losses vs MTA in falling-price months twice. Free hedge (0–95%) lets each method choose 0–95% coverage; 50% floor + up to 20% keeps MTA’s 50% floor and lets it add 0 to +20%. Left: every method’s saving. Right: how much each method locked in month by month against MTA, with a running total of how far ahead or behind MTA it is (click bars to compare up to three, or show all), plus downside risk and forecast skill vs decision skill. The page before looks at one method in depth; the next page turns the winner into MTA’s budget.',
    data: `${d.risk_model.tracks.months.length} MTA months (validation 2021–24, test 2026), MTA’s reported coverage, hedge prices and fuel volumes.`,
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
    what: 'Track A, free hedge: every method chooses the whole coverage (0–95%, no 50% floor) on MTA’s 2021–2026 validation months, and is scored against what MTA actually paid. Methods: the risk-aware optimization with futures, two smoothing forecasts, and five machine-learning models (linear and logistic regression, k-nearest neighbours, a decision tree, a neural network). Every forecast learned once from 2012–2020.',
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
