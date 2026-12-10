import Chart from '../components/Chart'
import { Card, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, SERIES, INK } from '../theme'
import { usd, pct, mgal, monthLabel } from '../format'
import { fmtM, planAt, totals } from '../riskModel'
import { usePageViews } from '../components/Filters'

// 05 · Plan. What the risk-aware model adds now for the next 12 fuel months, at the settings in
// the shared model strip. Every setting is a precomputed notebook solve (risk_model.dial_grid).
export default function Plan({ data, section, total, next, onNext, model, strip, setContext }) {
  const rm = data.risk_model
  const s = rm.settings
  const g = planAt(rm, model)
  const t = totals(rm, g.coverage)
  const existing = rm.months.map((m) => m.hedged / m.expected)
  const none = rm.today.benchmarks['No new hedges']
  const others = ["MTA's usual buying", '50% target now']
  const x = rm.months.map((m) => `${monthLabel(m.month)}<br><span style="font-size:10px">${usd(m.new_hedge_price)}</span>`)
  const lo = Math.min(...g.coverage), hi = Math.max(...g.coverage)
  const fullMonths = g.coverage.filter((c) => c >= s.max_coverage_effective - 1e-3).length
  const prices = rm.months.map((m) => m.new_hedge_price)

  const rows = [
    ['No new hedges', none],
    ...others.map((n) => [n === "MTA's usual buying" ? 'MTA’s usual buying' : n, rm.today.benchmarks[n]]),
  ]

  const views = usePageViews({ setContext, page: 'plan', names: { coverage: 'Today’s plan: coverage by fuel month', bill: 'Bill for the next 12 months' } })
  const focus = views.focus
  const cards = {
    coverage: (
        <Card key="coverage" {...views.card('coverage')} title="Today’s plan: coverage by fuel month"
          sub={`Already hedged (fixed) + what the model adds now · price under each month = a new hedge today · ${fullMonths ? `${fullMonths} of ${g.coverage.length} months at the ${pct(s.max_coverage_effective)} ceiling` : `every month lands in between (${pct(lo)}–${pct(hi)})`}`}>
          <Legend items={[{ label: 'Already hedged', color: SERIES.budget, box: true }, { label: 'Model adds now', color: POLICY.risk.color, box: true },
            { label: 'MTA’s usual buying', color: POLICY.constant_50.color }, { label: '50% target', color: INK.muted, dash: true }]} />
          <Chart fill min={170} data={[
            { x, y: existing, type: 'bar', name: 'Already hedged', marker: { color: SERIES.budget }, hovertemplate: '%{y:.0%} already hedged' },
            { x, y: g.coverage.map((c, i) => Math.max(0, c - existing[i])), type: 'bar', name: 'Model adds', marker: { color: POLICY.risk.color },
              customdata: g.coverage, hovertemplate: '+%{y:.0%} new → %{customdata:.0%} total' },
            { x, y: rm.today.plans["MTA's usual buying"], type: 'scatter', mode: 'markers', name: 'MTA’s usual buying', marker: { symbol: 'line-ew-open', size: 34, line: { width: 3, color: POLICY.constant_50.color } }, hovertemplate: '%{y:.0%} with MTA’s usual buying' },
          ]} layout={{ barmode: 'stack', yaxis: { tickformat: '.0%', range: [0, 1.02] },
            shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: 0.5, y1: 0.5, line: { color: INK.muted, dash: 'dash', width: 1 } }] }} />
        </Card>
    ),
    bill: (
        <Card key="bill" {...views.card('bill')} title={`Bill for the next ${s.horizon_months} months`} sub={`All 4 futures × 500 paths · ${mgal(t.Q)} expected gallons`}>
          <div className="scroll">
        <table className="t">
          <thead><tr><th>Plan</th><th className="num">Cover</th><th className="num">Expected</th><th className="num">Bad year</th><th className="num">Worst</th></tr></thead>
          <tbody>
            {rows.map(([n, r]) => (
              <tr key={n}><td>{n}</td><td className="num">{pct(r.coverage)}</td><td className="num">{fmtM(r.expected)}</td><td className="num">{fmtM(r.cvar)}</td><td className="num">{fmtM(r.worst)}</td></tr>
            ))}
            <tr className="hl"><td>Risk-aware plan</td><td className="num">{pct(t.coverage)}</td><td className="num">{fmtM(g.expected)}</td><td className="num">{fmtM(g.cvar)}</td><td className="num">{fmtM(g.worst)}</td></tr>
          </tbody>
        </table>
        <div className="note" style={{ marginTop: 8 }}>
          {model.regret > 0
            ? <>Why not 100%? Without regret the bill is a straight line in coverage, so every month would jump to the ceiling. The regret dial charges each new hedge by the square of its size times how far spot could fall below the hedge price, so the answer bends toward the middle. Falling-price regret in the worst 5% of futures: {fmtM(g.regret_cvar)}.</>
            : <>Regret is off, so the bill is a straight line in coverage and every month goes to an end: the {pct(s.max_coverage_effective)} ceiling, or the {pct(s.min_new)} minimum. Turn the regret dial up for in-between answers.</>}
        </div>
          </div>
        </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook numbers</span>}
        lede="Starts from Market today. Change your model in the strip below; it stays put on Scenarios and Backtest."
        right={<span className="pill">Next {s.horizon_months} months · {monthLabel(rm.months[0].month)} – {monthLabel(rm.months.at(-1).month)}</span>} />
      {strip}
      <div className="kpis">
        <Kpi label="New gallons to hedge" value={`${mgal(t.newGallons)} gal`} foot={`next ${s.horizon_months} months · at ${usd(Math.min(...prices))}–${usd(Math.max(...prices))}/gal`} color={POLICY.risk.color} highlight />
        <Kpi label={`Coverage, next ${s.horizon_months} months`} value={`${pct(t.existing)} → ${pct(t.coverage)}`} foot="existing → with the model plan" />
        <Kpi label="Open gallons" value={`${mgal(t.Q - t.H)} → ${mgal(t.open)}`} foot="what still floats with spot" />
        <Kpi label="If diesel moves ±$1.00/gal" value={`${fmtM(t.Q - t.H, 0)} → ${fmtM(t.open, 0)}`} foot="today → with plan" />
        <Kpi label="Expected bill" value={fmtM(g.expected, 0)} foot={`vs ${fmtM(none.expected, 0)} with no new hedges`} />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (<>
      <div className="grid fill" style={{ gridTemplateColumns: '1.55fr 1fr' }}>{cards.coverage}{cards.bill}</div>
      </>)}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> With risk dial {model.dial.toFixed(2)} and regret {model.regret.toFixed(2)}, the model adds {mgal(t.newGallons)} gallons: coverage goes from {pct(t.existing)} to {pct(t.coverage)} ({pct(lo)}–{pct(hi)} by month). Expected bill {fmtM(g.expected, 0)} instead of {fmtM(none.expected, 0)}, and the bad-year bill goes from {fmtM(none.cvar, 0)} to {fmtM(g.cvar, 0)}.
      </Takeaway>
    </>
  )
}
