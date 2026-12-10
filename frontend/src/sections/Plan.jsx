import { useState } from 'react'
import Chart from '../components/Chart'
import FuturesPanel from '../components/FuturesPanel'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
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
  const [show, setShow] = useState('chart')
  // Reference plans from the notebook: what you would hold if you were sure of a Bear or of a Bull market.
  const bear = rm.today.bear_only, bull = rm.today.bull_only
  const rLo = bear.map((b, i) => Math.min(b, bull[i])), rHi = bear.map((b, i) => Math.max(b, bull[i]))
  const outside = g.coverage.filter((c, i) => c < rLo[i] - 1e-3 || c > rHi[i] + 1e-3).length

  const rows = [
    ['No new hedges', none],
    ...others.map((n) => [n === "MTA's usual buying" ? 'MTA’s usual buying' : n, rm.today.benchmarks[n]]),
  ]

  const views = usePageViews({ setContext, page: 'plan', names: { coverage: 'Today’s plan: coverage by fuel month', futures: 'What MTA pays in each scenario' } })
  const focus = views.focus
  const cards = {
    coverage: (
        <Card key="coverage" {...views.card('coverage')} title={show === 'chart' ? 'Today’s plan: coverage by fuel month' : `Bill for the next ${s.horizon_months} months, by plan`}
          sub={show === 'chart' ? `Already hedged + what the model adds now · gray bar: from the Bear-only plan to the Bull-only plan · price under each month = a new hedge today · ${outside ? `${outside} of ${g.coverage.length} months outside that range` : 'every month inside that range'}` : `All 4 scenarios × 500 paths · ${mgal(t.Q)} expected gallons`}
          right={<span onClick={(e) => e.stopPropagation()}><Chips value={show} onChange={setShow} options={[{ value: 'chart', label: 'Coverage' }, { value: 'table', label: 'Bill table' }]} /></span>}>
          {show === 'chart' ? (<>
          <Legend items={[{ label: 'Already hedged', color: SERIES.budget, box: true }, { label: 'Model adds now', color: POLICY.risk.color, box: true },
            { label: 'Bear-only to Bull-only plan', color: INK.faint, box: true }, { label: 'MTA’s usual buying', color: POLICY.constant_50.color }, { label: '50% target', color: INK.muted, dash: true }]} />
          <Chart fill min={170} data={[
            { x, y: rHi.map((h, i) => h - rLo[i]), base: rLo, type: 'bar', name: 'Bear to Bull range', marker: { color: INK.faint }, opacity: 0.35, width: 0.92, offsetgroup: 'range',
              customdata: rLo.map((l, i) => [bear[i], bull[i]]), hovertemplate: 'Bear-only %{customdata[0]:.0%} · Bull-only %{customdata[1]:.0%}<extra></extra>' },
            { x, y: existing, type: 'bar', name: 'Already hedged', marker: { color: SERIES.budget }, width: 0.55, offsetgroup: 'plan', hovertemplate: '%{y:.0%} already hedged<extra></extra>' },
            { x, y: g.coverage.map((c, i) => Math.max(0, c - existing[i])), base: existing, type: 'bar', name: 'Model adds', marker: { color: POLICY.risk.color }, width: 0.55, offsetgroup: 'plan',
              customdata: g.coverage, hovertemplate: '+%{y:.0%} new → %{customdata:.0%} total<extra></extra>' },
            { x, y: rm.today.plans["MTA's usual buying"], type: 'scatter', mode: 'markers', name: 'MTA’s usual buying', marker: { symbol: 'line-ew-open', size: 30, line: { width: 3, color: POLICY.constant_50.color } }, hovertemplate: '%{y:.0%} with MTA’s usual buying<extra></extra>' },
          ]} layout={{ barmode: 'overlay', hovermode: 'x unified', yaxis: { tickformat: '.0%', range: [0, 1.02] },
            shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: 0.5, y1: 0.5, line: { color: INK.muted, dash: 'dash', width: 1 } }] }} />
          </>) : (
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
            ? <>Why not lock in everything? Each extra gallon locked in would lose money if diesel fell (the Bear scenario), and “Avoid locking in before a fall” charges big new hedges for that, so months land in between. In the worst 1 in 20 years, a fall would cost this plan about {fmtM(g.regret_cvar)}.</>
            : <>“Avoid locking in before a fall” is at 0, so nothing holds the plan back: every month goes to an extreme, either the {pct(s.max_coverage_effective)} maximum or the {pct(s.min_new)} minimum. Turn it up for in-between answers.</>}
        </div>
          </div>
          )}
        </Card>
    ),
    futures: <FuturesPanel key="scenarios" rm={rm} coverage={g.coverage} cardProps={views.card('futures')} />,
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
      <div className="grid fill" style={{ gridTemplateColumns: '1.55fr 1fr' }}>{cards.coverage}{cards.futures}</div>
      </>)}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> With spike protection at {model.dial.toFixed(2)} and fall avoidance at {model.regret.toFixed(2)}, the model adds {mgal(t.newGallons)} gallons: coverage goes from {pct(t.existing)} to {pct(t.coverage)} ({pct(lo)}–{pct(hi)} by month). Expected bill {fmtM(g.expected, 0)} instead of {fmtM(none.expected, 0)}, and the bad-year bill goes from {fmtM(none.cvar, 0)} to {fmtM(g.cvar, 0)}.
      </Takeaway>
    </>
  )
}
