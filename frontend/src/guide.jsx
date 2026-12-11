import { usd, pct, monthLabel, monthLong } from './format'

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
  market: (d) => {
    const rm = d.risk_model, s = rm.settings
    return {
      what: `The starting point for the model, with no model yet: spot diesel today, what MTA already holds for the next ${s.horizon_months} months, what a new hedge would cost for each month, and the four scenarios the model is tested on (hedge price, bear, bull, flat).`,
      data: `MTA’s ${monthLong(d.meta.latest_report)} hedge report, FRED spot (${usd(s.spot)}/gal in ${monthLong(s.spot_month)}), and simulated price paths built from 2006–2026 FRED history.`,
      limits: [
        'New-hedge prices are backed out from MTA’s own recent purchases; months closer than about 10 months are interpolated toward spot (an assumption).',
        'The four scenarios are scenarios, not forecasts, and are treated as equally likely.',
      ],
    }
  },
  decision: (d) => ({
    what: `MTA hedges about ${pct(d.risk_model.margin.base)} of its fuel. The decision is how much extra (or less) to lock in on top: the margin. Drawn like a TreePlan decision tree in Excel: the square is the margin, each branch one margin’s plan, each circle which scenario happens (0.25 each), each triangle the 12-month bill. Pick a decision rule (expected value, worst case, least regret, or steadiest past) to roll the tree back; the bold branch is its choice. The scoreboard is the same tree as a payoff table.`,
    data: 'Each margin’s plan scored on 4 scenarios × 500 simulated price paths; “steadiest past” uses the 2009–2026 backtest.',
    limits: [
      'The four scenarios are treated as equally likely, and they sit mostly above today’s hedge price, which is why expected value always wants more.',
      'Existing hedges are never sold, so a negative margin only adds less.',
    ],
  }),
  plan: (d) => ({
    what: `Your plan month by month: each of the next ${d.risk_model.settings.horizon_months} months topped up to 50% plus your margin from “Your model”. The same plan carries over to Scenarios.`,
    data: 'Notebook Part 7: target coverage = 50% + margin per month, on top of the hedges MTA already holds.',
    limits: [
      `Every month gets at least ${pct(d.risk_model.settings.min_new)} new and at most ${pct(d.risk_model.settings.max_coverage_effective)} total coverage (fuel volume can miss by ±${pct(d.risk_model.settings.volume_range)}).`,
      'The four scenarios are treated as equally likely, and a bad year is the average of the worst 1 in 20.',
    ],
  }),
  scenarios: () => ({
    what: 'The plan from your strip settings, tested against each scenario on its own: what a bad year would need as a budget with your plan, compared with no new hedges, MTA’s usual buying, a 50% target, and the best plan if that scenario were known.',
    data: 'Required budget = the average bill in the worst 5% of simulated years (CVaR 95%) for that scenario.',
    limits: ['“Best if known” uses the scenario it is tested on, so it is a ceiling, not a choice you could make today.'],
  }),
  verdict: () => ({
    what: 'An Analytic Hierarchy Process (AHP) over the strongest strategies from Tracks A and B plus MTA as it is. You compare five criteria two at a time (savings, the held-out 2026 test, steadiness, worst month, simplicity); the page turns those comparisons into weights, checks their consistency, and ranks the strategies live.',
    data: 'Savings, 2026, steadiness and worst month come from the Track A and B backtests (70 MTA months, walk-forward). Simplicity is a judgment on a 1–9 scale.',
    limits: ['The weights are opinions: different priorities pick different winners, which is the point.', 'Data criteria are rescaled to 1–9 before comparing, so a small gap between strategies can still look large.'],
  }),
  trackA: (d) => ({
    what: 'Track A, free hedge: every method chooses the whole coverage (0–95%, no 50% floor) from what it knew at each past decision, and is scored on the same months against what MTA actually paid. Methods: the risk-aware optimization with futures, two smoothing forecasts, and five machine-learning models (linear and logistic regression, k-nearest neighbours, a decision tree, a neural network). 2026 is held out.',
    data: `${d.risk_model.tracks.months.length} MTA fuel months; forecasts learn from ${d.risk_model.tracks.rows} monthly decisions since ${d.risk_model.tracks.first.slice(0, 4)}, refit each month on outcomes already known (walk-forward).`,
    limits: ['About 170 examples is very little for machine learning, so models overfit easily.', 'Diesel mostly rose over 2021–2026, which favours hedging more; a falling market would flip some rankings.'],
  }),
  trackB: (d) => ({
    what: 'Track B, 50% + margin: the same methods, but MTA keeps its 50% and each method only chooses the extra margin (−20% to +20%). The dashed line is the margin from “Your model” on Decision.',
    data: `The same ${d.risk_model.tracks.months.length} months and walk-forward forecasts as Track A.`,
    limits: ['The held-out window is 10 months with a price spike: a check, not proof.', 'Margins are added at each decision report’s hedge price; MTA’s own later purchases stay as they were.'],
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
      <div className="g-h">The data</div>
      <p>{g.data}</p>
      {g.table}
      <div className="g-h">Limitations</div>
      <ul>{g.limits.map((l) => <li key={l}>{l}</li>)}</ul>
      {slotRef && <div className="g-take" ref={slotRef} />}
    </>
  )
}
