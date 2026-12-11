import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Legend } from '../components/ui'
import { POLICY, SCENARIO, SERIES, INK } from '../theme'
import { usd, pct, monthLabel } from '../format'
import { DIALS, SCEN, SCEN_KEY, fmtM, planAt, totals } from '../riskModel'

// Budget-by-scenario card for the Decision page: the plan tested against each price scenario on its own.
export function BudgetCard({ data, model, cardProps, back }) {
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
  return (
        <Card {...cardProps} title={show === 'chart' ? 'Budget by scenario' : 'Best plan if known'}
          sub={show === 'chart' ? 'Budget needed = the bad-year bill (worst 1 in 20) if that scenario happens · dashed line = MTA’s adopted budget' : `Cheapest on average if that scenario were certain · same ${pct(s.min_new)}–${pct(s.max_coverage_effective)} bounds`}
          right={<span onClick={(e) => e.stopPropagation()} style={{ display: 'flex', gap: 6 }}>{back || <Chips value={show} onChange={setShow} options={[{ value: 'chart', label: 'Budgets' }, { value: 'known', label: 'If known' }]} />}</span>}>
          {back && <div onClick={(e) => e.stopPropagation()} style={{ margin: '2px 0 4px' }}><Chips value={show} onChange={setShow} options={[{ value: 'chart', label: 'Budgets' }, { value: 'known', label: 'If known' }]} /></div>}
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
    )
}
