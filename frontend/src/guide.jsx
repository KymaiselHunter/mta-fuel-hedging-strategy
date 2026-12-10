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
    what: 'The hedging choice drawn like a TreePlan decision tree in Excel. The square is the decision (how much of the next 12 months to lock in), each circle is chance (which scenario happens, 0.25 each), and each triangle is the 12-month bill. The amount is continuous, so every branch is the optimal plan for one question, solved by the notebook over every month’s hedge: add nothing, your plan from the slider, least regret, and lock in the max. Pick a decision rule (expected value, worst case or least regret) to roll the tree back; the bold branch is its choice. The scoreboard is the same tree as a payoff table.',
    data: 'Plans the notebook solved by linear programming (least regret is its own exact solve), each scored on 4 scenarios × 500 simulated price paths. Each bill is the average over a scenario’s 500 paths.',
    limits: [
      'The four scenarios are treated as equally likely.',
      `Every month gets at least ${pct(d.risk_model.settings.min_new)} new and at most ${pct(d.risk_model.settings.max_coverage_effective)} total coverage.`,
    ],
  }),
  plan: (d) => ({
    what: `The decision: how much more of the next ${d.risk_model.settings.horizon_months} months to hedge now. The plan comes from the slider in “Your model” (chosen on Decision), shown month by month; the same plan carries over to Scenarios and Backtest.`,
    data: 'A notebook linear program solved for every strip setting ahead of time, on top of the hedges MTA already holds.',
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
  backtest: (d) => ({
    what: 'The same rule replayed on every past fuel month, deciding at each MTA report with only what was known then, compared with MTA’s actual hedging, no hedging and perfect foresight.',
    data: `${d.hindsight.months.length} fuel months (${span(d.meta.first_month, d.meta.last_month)}), adding on top of what MTA already held at each report.`,
    limits: [
      'Two price spikes (2022 and 2026) drive most of the result, so it is not proof.',
      'A longer check (2008–2026, hedge priced at spot 12 months earlier) shows the edge mostly disappears.',
    ],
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
