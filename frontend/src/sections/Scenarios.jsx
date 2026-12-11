import { useState } from 'react'
import Chart from '../components/Chart'
import FuturesPanel from '../components/FuturesPanel'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, SCENARIO, SERIES, INK } from '../theme'
import { usd, pct, monthLabel } from '../format'
import { DIALS, SCEN, SCEN_KEY, fmtM, planAt, totals } from '../riskModel'
import { usePageViews } from '../components/Filters'

// 06 · Scenarios. The plan from 05 (same settings) tested against each scenario from 04 on its own.
export default function Scenarios({ data, section, total, next, onNext, model, strip, setContext, onRestart }) {
  const rm = data.risk_model
  const s = rm.settings
  const g = planAt(rm, model)
  const t = totals(rm, g.coverage)
  const b = rm.today.benchmarks
  const plans = [
    { name: 'No new hedges', color: POLICY.unhedged.color, v: (n) => b['No new hedges'].by_scenario[n].cvar },
    { name: 'MTA’s usual buying', color: POLICY.constant_50.color, v: (n) => b["MTA's usual buying"].by_scenario[n].cvar },
    { name: '50% target now', color: POLICY.reported.color, v: (n) => b['50% target now'].by_scenario[n].cvar },
    { name: 'Your plan (50% + margin)', color: POLICY.risk.color, v: (n) => g.by_scenario[n].cvar },
    { name: 'Best if this scenario were known', color: POLICY.optimum.color, v: (n) => rm.today.best_if_known[n].cvar },
  ]
  const req = SCEN.map((n) => g.by_scenario[n].cvar)
  const bull = g.by_scenario.Bull.cvar - rm.today.best_if_known.Bull.cvar
  const knownCov = (n) => totals(rm, rm.today.best_if_known[n].coverage).coverage

  const [show, setShow] = useState('chart')
  const views = usePageViews({ setContext, page: 'scenarios', names: { budget: 'Required budget by scenario and plan', futures: 'What MTA pays in each scenario' } })
  const focus = views.focus
  const cards = {
    budget: (
        <Card key="budget" {...views.card('budget')} title={show === 'chart' ? `Budget needed for the next ${s.horizon_months} months, by scenario and plan` : 'Best plan if you knew the future'}
          sub={show === 'chart' ? 'Budget needed = the bad-year bill (worst 1 in 20) if that scenario happens · dashed line = MTA’s adopted budget' : `Cheapest on average if that scenario were certain · same ${pct(s.min_new)}–${pct(s.max_coverage_effective)} bounds`}
          right={<span onClick={(e) => e.stopPropagation()}><Chips value={show} onChange={setShow} options={[{ value: 'chart', label: 'Budgets' }, { value: 'known', label: 'If you knew the future' }]} /></span>}>
          {show === 'chart' ? (<>
          <Legend items={plans.map((p) => ({ label: p.name, color: p.color, box: true }))} />
          <Chart fill min={130} data={plans.map((p) => ({ x: SCEN, y: SCEN.map((n) => p.v(n) / 1e6), type: 'bar', name: p.name, marker: { color: p.color },
            text: SCEN.map((n) => `$${(p.v(n) / 1e6).toFixed(0)}`), textposition: 'outside', cliponaxis: false, hovertemplate: `${p.name}: $%{y:,.0f}M<extra></extra>` }))}
            layout={{ barmode: 'group', hovermode: 'closest', bargroupgap: 0.08, yaxis: { tickprefix: '$', ticksuffix: 'M', range: [0, Math.max(...plans.flatMap((p) => SCEN.map((n) => p.v(n)))) / 1e6 * 1.15] },
              shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: rm.mta_budget / 1e6, y1: rm.mta_budget / 1e6, line: { color: INK.text, dash: 'dash', width: 1.2 } }],
              annotations: [{ xref: 'paper', x: 1, y: rm.mta_budget / 1e6, text: `MTA adopted budget ${fmtM(rm.mta_budget, 0)}`, showarrow: false, xanchor: 'right', yshift: -9, bgcolor: INK.card, font: { size: 10, color: INK.text } }] }} />
          </>) : (
          <div>
            <table className="t tight">
              <thead><tr><th>Scenario</th><th className="num">Coverage</th><th className="num">Required budget</th><th className="num">Your plan</th></tr></thead>
              <tbody>{SCEN.map((n) => (
                <tr key={n}><td><span className="cov"><span className="swatch" style={{ background: SCENARIO[SCEN_KEY[n]].color }} />{n}</span></td>
                  <td className="num">{pct(knownCov(n))}</td><td className="num">{fmtM(rm.today.best_if_known[n].cvar, 0)}</td>
                  <td className="num" style={{ color: POLICY.risk.color, fontWeight: 700 }}>{fmtM(g.by_scenario[n].cvar, 0)}</td></tr>
              ))}</tbody>
            </table>
          </div>
          )}
        </Card>
    ),
    futures: <FuturesPanel key="scenarios" rm={rm} coverage={g.coverage} cardProps={views.card('futures')} />,
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook numbers</span>}
        lede="The plan from Plan, tested against each price scenario: what a bad year would cost and what budget it needs."
        right={<span className="pill">Next {s.horizon_months} months · {monthLabel(rm.months[0].month)} – {monthLabel(rm.months.at(-1).month)}</span>} />
      {strip}
      <div className="kpis">
        {SCEN.map((n, i) => (
          <Kpi key={n} label={`${n} · required budget`} value={fmtM(req[i], 0)} color={SCENARIO[SCEN_KEY[n]].color} highlight={i === 0}
            foot={`plan · ${fmtM(b['No new hedges'].by_scenario[n].cvar, 0)} with no new hedges`} />
        ))}
        <Kpi label="MTA adopted budget" value={fmtM(rm.mta_budget, 0)} foot="budget price × expected gallons" />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (
      <div className="grid fill" style={{ gridTemplateColumns: '1.55fr 1fr' }}>{cards.budget}{cards.futures}</div>
      )}

      <Takeaway next={next} onNext={next ? onNext : onRestart} label={next ? undefined : 'Back to the start ↺'}>
        <b>Takeaway.</b> Without new hedges a bull year needs {fmtM(b['No new hedges'].by_scenario.Bull.cvar, 0)} and a flat-price year {fmtM(b['No new hedges'].by_scenario.Flat.cvar, 0)}, far above MTA’s {fmtM(rm.mta_budget, 0)}. The {pct(t.coverage)} plan keeps every scenario between {fmtM(Math.min(...req), 0)} and {fmtM(Math.max(...req), 0)}. {bull > 1e6 ? `Because it stops short of full cover, a bull year costs about ${fmtM(bull, 0)} more than if you had known it was coming.` : 'In a bull year it is as good as knowing the scenario.'}
      </Takeaway>
    </>
  )
}
