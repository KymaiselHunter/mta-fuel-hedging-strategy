import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { SCENARIO, SERIES, INK, POLICY, rgba } from '../theme'
import { usd, pct, monthLabel, monthLong, toDate } from '../format'
import { FY_MONTHS, SCENARIO_WEIGHTS, futuresCurve, scenarioPaths, toyModel } from '../placeholders'

const KEYS = ['bear', 'normal', 'bull', 'stagflation']
const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length

export default function Futures({ data, section, total, next, onNext }) {
  const last = data.explore.fred_history.at(-1)
  const spot = last.spot
  const curve = futuresCurve(spot)
  const paths = scenarioPaths(spot)
  const [on, setOn] = useState({ bear: true, normal: true, bull: true, stagflation: true })
  const x = FY_MONTHS.map(toDate)
  const k = data.exposure.kpis
  const fy = data.exposure.positions.filter((p) => FY_MONTHS.includes(p.month))
  const fyHedge = fy.reduce((s, p) => s + p.hedged * p.hedge, 0) / fy.reduce((s, p) => s + p.hedged, 0)
  const doNothing = toyModel({ spot, fy, lambda: 0 }).none.byScenario
  const costUnder = (key) => doNothing[key]

  // Every path starts at today's real spot price (drawn as the first point).
  const x0 = [toDate(last.month), ...x]
  const traces = []
  KEYS.filter((s) => on[s]).forEach((s) => {
    const { median, band } = paths[s]
    const hi = [spot, ...median.map((v, i) => v + band[i])], lo = [spot, ...median.map((v, i) => v - band[i])]
    traces.push({ x: [...x0, ...[...x0].reverse()], y: [...hi, ...lo.reverse()],
      type: 'scatter', fill: 'toself', fillcolor: rgba(SCENARIO[s].color, 0.12), line: { width: 0 }, hoverinfo: 'skip', name: `${s} band` })
    traces.push({ x: x0, y: [spot, ...median], type: 'scatter', mode: 'lines', name: SCENARIO[s].label, line: { color: SCENARIO[s].color, width: 2 }, hovertemplate: '%{y:$.2f}' })
  })
  traces.push({ x: x0, y: [spot, ...curve], type: 'scatter', mode: 'lines', name: 'Futures strip', line: { color: SERIES.spot, width: 2, dash: 'dot' }, hovertemplate: '%{y:$.2f}' })
  traces.push({ x: [toDate(last.month)], y: [spot], type: 'scatter', mode: 'markers', name: 'Spot today', marker: { color: SERIES.spot, size: 7 }, hovertemplate: '%{y:$.2f} (real)' })

  return (
    <>
      <SectionHead section={section} total={total} lede="What diesel might cost in FY 2027, before deciding anything"
        tag={<span className="tag illus">Illustrative</span>} right={<span className="pill">FY 2027 · Jan – Dec 2027</span>} />
      <div className="banner illus"><b>Planned model, illustrative numbers.</b> Only the latest spot price and MTA's positions are real. The futures strip and scenario paths are placeholders until the scenario data (futures snapshot, stress paths) is added to the notebook.</div>
      <div className="kpis">
        <Kpi label="Latest NY Harbor spot" value={usd(spot)} foot={`FRED, ${monthLong(last.month)} (real)`} color={SERIES.spot} />
        <Kpi label="FY 2027 futures average" value={usd(avg(curve))} foot="illustrative strip" />
        <Kpi label="Bear-case average" value={usd(avg(paths.bear.median))} foot="prices fall" color={SCENARIO.bear.color} />
        <Kpi label="Bull-case average" value={usd(avg(paths.bull.median))} foot="prices rise" color={SCENARIO.bull.color} />
        <Kpi label="FY 2027 already hedged" value={pct(k.fy2027_coverage)} foot={`at ${usd(fyHedge)}/gal (real)`} color={POLICY.reported.color} highlight />
      </div>

      <div className="grid g-2-1 fill" style={{ flexGrow: 1.3 }}>
        <Card title="Four possible futures for FY 2027" sub="Median path and 80% band per scenario · dotted = futures strip · click a scenario to hide it">
          <div className="chips" style={{ marginBottom: 6 }}>
            {KEYS.map((s) => (
              <button key={s} className={`chip${on[s] ? ' on' : ''}`} onClick={() => setOn({ ...on, [s]: !on[s] })}
                style={on[s] ? { background: SCENARIO[s].color, borderColor: SCENARIO[s].color } : {}}>{SCENARIO[s].label}</button>
            ))}
          </div>
          <Chart fill min={150} data={traces} layout={{ yaxis: { tickprefix: '$', tickformat: '.2f' }, xaxis: { tickformat: '%b' },
            annotations: [{ x: toDate(last.month), y: spot, text: `Spot ${usd(spot)}`, showarrow: false, xanchor: 'left', yshift: 14, font: { size: 11, color: INK.text } }] }} />
        </Card>
        <Card title="The scenarios" sub="Assumed weights, not calibrated yet">
          {KEYS.map((s) => (
            <div key={s} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '6px 0', borderBottom: `1px solid ${INK.grid}` }}>
              <span className="swatch" style={{ background: SCENARIO[s].color, width: 12, height: 12, marginTop: 3 }} />
              <div style={{ flex: 1 }}>
                <b style={{ fontSize: 13 }}>{SCENARIO[s].label}</b>
                <div className="sub" style={{ margin: 0 }}>{SCENARIO[s].note} · avg {usd(avg(paths[s].median))}</div>
              </div>
              <b>{pct(SCENARIO_WEIGHTS[s])}</b>
            </div>
          ))}
          <p className="sub" style={{ marginTop: 6 }}>Later: weights from history (FRED) or a model, e.g. the chance of a large price jump.</p>
        </Card>
      </div>

      <div className="grid g-1-1 fill">
        <Card title="FY 2027 cost if MTA does nothing more" sub={`Existing ${pct(k.fy2027_coverage)} coverage at ${usd(fyHedge)}, open gallons pay the scenario price`}>
          <Chart fill min={100} data={[{ x: KEYS.map((s) => SCENARIO[s].label), y: KEYS.map(costUnder), type: 'bar',
            marker: { color: KEYS.map((s) => SCENARIO[s].color) }, text: KEYS.map((s) => usd(costUnder(s))), textposition: 'outside', cliponaxis: false,
            hovertemplate: '%{y:$.2f}/gal<extra></extra>' }]}
            layout={{ hovermode: 'closest', yaxis: { tickprefix: '$', range: [0, Math.max(...KEYS.map(costUnder)) * 1.2] } }} />
          <p className="sub">The gap between the best and worst case, {usd(Math.max(...KEYS.map(costUnder)) - Math.min(...KEYS.map(costUnder)))}/gal, is the risk the open gallons carry.</p>
        </Card>
        <Card title="Why we need a risk-aware model" sub="From hindsight to a decision made before prices are known">
          <div className="scroll">
          {[
            ['02', 'Hindsight said 0% or 100%', 'Because it knew each month\'s price. That answer can\'t be used in advance.'],
            ['04', 'Part of FY 2027 is already locked', `${pct(k.fy2027_coverage)} is hedged and fixed. The decision is only how many more gallons to add, and in which months.`],
            ['05', 'Nobody knows which future comes', 'Adding hedges protects in the bull and stagflation cases but costs extra in the bear case.'],
            ['06', 'So weigh the average and the bad cases', 'Pick extra hedges that keep the expected cost low while limiting the worst 5% of outcomes (CVaR), within the budget.'],
            ['07', 'Then test it on the past', `The Backtest replays the model on ${data.meta.first_month.slice(0, 4)}–${data.meta.last_month.slice(2, 4)} without future prices.`],
          ].map(([n, t, d]) => (
            <div key={n} style={{ display: 'flex', gap: 10, padding: '3px 0' }}>
              <span className="bullet ink" style={{ width: 22, height: 22, fontSize: 10 }}>{n}</span>
              <div><b style={{ fontSize: 12.5 }}>{t}</b><div className="sub" style={{ margin: '0' }}>{d}</div></div>
            </div>
          ))}
          </div>
        </Card>
      </div>
      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> The open FY 2027 gallons could cost anywhere from {usd(Math.min(...KEYS.map(costUnder)))} to {usd(Math.max(...KEYS.map(costUnder)))} per gallon depending on which future arrives (illustrative). That spread is what the risk-aware model manages.
      </Takeaway>
    </>
  )
}
