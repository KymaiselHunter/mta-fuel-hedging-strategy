import Chart from '../components/Chart'
import { Card, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, SCENARIO, SERIES, INK } from '../theme'
import { usd, pct, monthLabel } from '../format'
import { DIALS, SCEN, SCEN_KEY, fmtM, planAt, totals } from '../riskModel'
import { usePageViews } from '../components/Filters'

// 06 · Scenarios. The plan from 05 (same settings) tested against each future from 04 on its own.
export default function Scenarios({ data, section, total, next, onNext, model, strip, setContext }) {
  const rm = data.risk_model
  const s = rm.settings
  const g = planAt(rm, model)
  const t = totals(rm, g.coverage)
  const b = rm.today.benchmarks
  const plans = [
    { name: 'No new hedges', color: POLICY.unhedged.color, v: (n) => b['No new hedges'].by_scenario[n].cvar },
    { name: 'MTA’s usual buying', color: POLICY.constant_50.color, v: (n) => b["MTA's usual buying"].by_scenario[n].cvar },
    { name: '50% target now', color: POLICY.reported.color, v: (n) => b['50% target now'].by_scenario[n].cvar },
    { name: 'Risk-aware plan', color: POLICY.risk.color, v: (n) => g.by_scenario[n].cvar },
    { name: 'Best if this future were known', color: POLICY.optimum.color, v: (n) => rm.today.best_if_known[n].cvar },
  ]
  const req = SCEN.map((n) => g.by_scenario[n].cvar)
  const bull = g.by_scenario.Bull.cvar - rm.today.best_if_known.Bull.cvar
  const grid = DIALS.map((rg) => DIALS.map((d) => totals(rm, planAt(rm, { dial: d, regret: rg, band: model.band }).coverage).coverage))
  const knownCov = (n) => totals(rm, rm.today.best_if_known[n].coverage).coverage

  const views = usePageViews({ setContext, page: 'scenarios', names: { budget: 'Required budget by future and plan', known: 'Best plan if you knew the future', dials: 'Turn the two dials' } })
  const focus = views.focus
  const cards = {
    budget: (
        <Card key="budget" {...views.card('budget')} title={`Required budget for the next ${s.horizon_months} months, by future and plan`}
          sub={`Required budget = the bad-year bill (CVaR ${pct(s.cvar_level)}) if that future happens · dashed line = MTA adopted budget`}>
          <Legend items={plans.map((p) => ({ label: p.name, color: p.color, box: true }))} />
          <Chart fill min={130} data={plans.map((p) => ({ x: SCEN, y: SCEN.map((n) => p.v(n) / 1e6), type: 'bar', name: p.name, marker: { color: p.color },
            text: SCEN.map((n) => `$${(p.v(n) / 1e6).toFixed(0)}`), textposition: 'outside', cliponaxis: false, hovertemplate: `${p.name}: $%{y:,.0f}M<extra></extra>` }))}
            layout={{ barmode: 'group', hovermode: 'closest', bargroupgap: 0.08, yaxis: { tickprefix: '$', ticksuffix: 'M', range: [0, Math.max(...plans.flatMap((p) => SCEN.map((n) => p.v(n)))) / 1e6 * 1.15] },
              shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: rm.mta_budget / 1e6, y1: rm.mta_budget / 1e6, line: { color: INK.text, dash: 'dash', width: 1.2 } }],
              annotations: [{ xref: 'paper', x: 1, y: rm.mta_budget / 1e6, text: `MTA adopted budget ${fmtM(rm.mta_budget, 0)}`, showarrow: false, xanchor: 'right', yshift: -9, bgcolor: INK.card, font: { size: 10, color: INK.text } }] }} />
        </Card>
    ),
    known: (
        <Card key="known" {...views.card('known')} title="Best plan if you knew the future" sub={`Cheapest on average if that future were certain · same ${pct(s.min_new)}–${pct(s.max_coverage_effective)} bounds`}>
          <div>
            <table className="t tight">
              <thead><tr><th>Future</th><th className="num">Coverage</th><th className="num">Required budget</th><th className="num">Your plan</th></tr></thead>
              <tbody>{SCEN.map((n) => (
                <tr key={n}><td><span className="cov"><span className="swatch" style={{ background: SCENARIO[SCEN_KEY[n]].color }} />{n}</span></td>
                  <td className="num">{pct(knownCov(n))}</td><td className="num">{fmtM(rm.today.best_if_known[n].cvar, 0)}</td>
                  <td className="num" style={{ color: POLICY.risk.color, fontWeight: 700 }}>{fmtM(g.by_scenario[n].cvar, 0)}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
    ),
    dials: (
        <Card key="dials" {...views.card('dials')} title="Turn the two dials" sub="Total coverage, next 12 months · regret (rows) × risk dial (columns) · yours outlined">
          <div>
            <table className="t tight">
              <thead><tr><th>Regret</th>{DIALS.map((d) => <th key={d} className="num">Dial {d.toFixed(2)}</th>)}</tr></thead>
              <tbody>{DIALS.map((rg, i) => (
                <tr key={rg}><td>{rg.toFixed(2)}</td>{grid[i].map((c, j) => {
                  const on = rg === model.regret && DIALS[j] === model.dial
                  return <td key={j} className="num" style={{ color: c < s.max_coverage_effective - 1e-3 ? POLICY.risk.color : INK.muted, fontWeight: on ? 800 : 500, outline: on ? `2px solid ${POLICY.risk.color}` : 'none', outlineOffset: -2 }}>{pct(c)}</td>
                })}</tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook numbers</span>}
        lede="The plan from 05, tested against each future from Market today."
        right={<span className="pill">Next {s.horizon_months} months · {monthLabel(rm.months[0].month)} – {monthLabel(rm.months.at(-1).month)}</span>} />
      {strip}
      <div className="kpis">
        {SCEN.map((n, i) => (
          <Kpi key={n} label={`${n} · required budget`} value={fmtM(req[i], 0)} color={SCENARIO[SCEN_KEY[n]].color} highlight={i === 0}
            foot={`plan · ${fmtM(b['No new hedges'].by_scenario[n].cvar, 0)} with no new hedges`} />
        ))}
        <Kpi label="MTA adopted budget" value={fmtM(rm.mta_budget, 0)} foot="budget price × expected gallons" />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (<>
      <div className="grid fill">{cards.budget}</div>
      <div className="grid g-1-1 compact natural">{cards.known}{cards.dials}</div>
      </>)}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> Without new hedges a bull year needs {fmtM(b['No new hedges'].by_scenario.Bull.cvar, 0)} and a stagflation year {fmtM(b['No new hedges'].by_scenario.Stagflation.cvar, 0)}, far above MTA’s {fmtM(rm.mta_budget, 0)}. The {pct(t.coverage)} plan keeps every future between {fmtM(Math.min(...req), 0)} and {fmtM(Math.max(...req), 0)}. {bull > 1e6 ? `Because it stops short of full cover, a bull year costs about ${fmtM(bull, 0)} more than if you had known it was coming.` : 'In a bull year it is as good as knowing the future.'}
      </Takeaway>
    </>
  )
}
