import Chart from '../components/Chart'
import { Card, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, SERIES, SCENARIO, INK, rgba } from '../theme'
import { usd, pct, mgal, monthLabel, monthLong, toDate } from '../format'
import { SCEN, SCEN_KEY, SCEN_NOTE, fmtM, totals } from '../riskModel'
import { usePageViews } from '../components/Filters'

// 04 · Market today. Facts only, no model: what MTA already holds, what a new hedge costs,
// and the four futures the model will be tested against. All numbers are notebook output.
export default function Market({ data, section, total, next, onNext, setContext }) {
  const rm = data.risk_model
  const { positions } = data.exposure
  const s = rm.settings
  const t = totals(rm, rm.months.map((m) => m.hedged / m.expected))
  const none = rm.today.benchmarks['No new hedges']
  const prices = rm.months.map((m) => m.new_hedge_price)
  const lastIdx = rm.scenarios.months.length - 1
  const endPrice = (n) => rm.scenarios.centres[n][lastIdx]
  const ends = SCEN.map(endPrice)

  const x = positions.map((p) => toDate(p.month))
  const fyEnd = positions.findIndex((p) => p.month === '2027-12')
  const sx = [toDate(s.spot_month), ...rm.scenarios.months.map(toDate)]
  const fut = []
  SCEN.forEach((n) => {
    const c = SCENARIO[SCEN_KEY[n]].color
    const hi = [s.spot, ...rm.scenarios.p95[n]], lo = [s.spot, ...rm.scenarios.p05[n]]
    fut.push({ x: [...sx, ...[...sx].reverse()], y: [...hi, ...[...lo].reverse()], type: 'scatter', fill: 'toself', fillcolor: rgba(c, 0.08), line: { width: 0 }, hoverinfo: 'skip', name: `${n} band` })
    fut.push({ x: sx, y: [s.spot, ...rm.scenarios.centres[n]], type: 'scatter', mode: 'lines', name: n, line: { color: c, width: 2.2 }, hovertemplate: '%{y:$.2f}' })
  })
  fut.push({ x: [sx[0]], y: [s.spot], type: 'scatter', mode: 'markers', name: 'Spot today', marker: { color: SERIES.spot, size: 8 }, hovertemplate: '%{y:$.2f} (real)' })

  const views = usePageViews({ setContext, page: 'market', names: { held: 'What MTA already holds', sens: 'If diesel moves $1.00/gal', futures: 'Four possible futures', list: 'The four futures', prices: 'Price of a new hedge today' } })
  const focus = views.focus

  const cards = {
    held: (
<Card key="held" {...views.card('held')} title={`What MTA already holds · all ${positions.length} delivery months`} sub="Latest report · expected gallons estimated from hedged ÷ coverage · hover for hedge price">
          <Legend items={[{ label: 'Hedged gallons', color: POLICY.reported.color, box: true }, { label: 'Open (unhedged) gallons', color: SERIES.open, box: true }]} />
          <Chart fill min={130} data={[
            { x, y: positions.map((p) => p.hedged), name: 'Hedged', type: 'bar', marker: { color: POLICY.reported.color }, customdata: positions.map((p) => [p.hedge, p.coverage]),
              hovertemplate: '%{y:,.0f} gal hedged at %{customdata[0]:$.2f} (%{customdata[1]:.0%})' },
            { x, y: positions.map((p) => p.open), name: 'Open', type: 'bar', marker: { color: SERIES.open }, hovertemplate: '%{y:,.0f} gal open' },
          ]} layout={{ barmode: 'stack', yaxis: { tickformat: '.2s', ticksuffix: ' gal' },
            shapes: fyEnd >= 0 ? [{ type: 'line', x0: x[fyEnd], x1: x[fyEnd], yref: 'paper', y0: 0, y1: 1, line: { color: INK.muted, dash: 'dot', width: 1 } }] : [],
            annotations: fyEnd >= 0 ? [{ x: x[fyEnd], yref: 'paper', y: 1, text: 'FY 2027 ends', showarrow: false, xanchor: 'left', font: { size: 10 } }] : [] }} />
        </Card>
    ),
    sens: (
<Card key="sens" {...views.card('sens')} className="sens" title="If diesel moves $1.00/gal" sub={`Next ${s.horizon_months} months · change in cost on gallons that still float with spot`}>
          <div className="sub" style={{ marginTop: 8 }}>Today (MTA’s positions)</div>
          <div className="big-num">±{fmtM(t.Q - t.H)}</div>
          <div className="bar-track"><div className="bar-fill" style={{ width: pct(t.existing) }} /></div>
          <div className="sub">Hedged {pct(t.existing)} · open {mgal(t.Q - t.H)} gal</div>
          <p className="note" style={{ marginTop: 'auto' }}>The other {pct(1 - t.existing)} floats with spot. Plan (05) decides how much to lock in.</p>
        </Card>
    ),
    futures: (
<Card key="futures" {...views.card('futures')} title="Four possible futures for the diesel spot price" sub={`Centre path and 5–95% band of each future · ${SCEN.length} × 500 simulated paths built from 2006–2026 FRED prices`}>
          <Legend items={SCEN.map((n) => ({ label: n, color: SCENARIO[SCEN_KEY[n]].color }))} />
          <Chart fill min={150} data={fut} layout={{ yaxis: { tickprefix: '$', tickformat: '.2f' }, xaxis: { tickformat: '%b ’%y' },
            annotations: [{ x: sx[0], y: s.spot, text: `Spot today ${usd(s.spot)}`, showarrow: false, xanchor: 'left', yshift: 12, font: { size: 11, color: INK.text } }] }} />
        </Card>
    ),
    list: (
<Card key="list" {...views.card('list')} title="The four futures" sub={`Price by ${monthLabel(rm.scenarios.months.at(-1))} · bad-year bill if MTA adds no new hedges`}>
          <div className="fut-list scroll compact">
            {SCEN.map((n, i) => (
              <div key={n} className="fut" title={`${n}: ${SCEN_NOTE[n]} · weight ${pct(s.weights[n])}`}>
                <span className="swatch" style={{ background: SCENARIO[SCEN_KEY[n]].color, width: 10, height: 10, borderRadius: 2 }} />
                <div className="grow"><b>{n}</b><div className="sub" style={{ margin: 0 }}>{SCEN_NOTE[n]} · weight {pct(s.weights[n])}</div></div>
                <div className="r"><b>{usd(ends[i])}</b><div className="sub" style={{ margin: 0 }}>{fmtM(none.by_scenario[n].cvar, 0)}</div></div>
              </div>
            ))}
          </div>
        </Card>
    ),
    prices: (
<Card key="prices" {...views.card('prices')} title="Price of a new hedge today, by fuel month" style={focus ? undefined : { marginBottom: 10 }}>
        <div className="price-cells">
          {rm.months.map((m) => <div key={m.month} title={m.price_source}>{monthLabel(m.month)}<b>{usd(m.new_hedge_price)}</b></div>)}
        </div>
        <div className="sub fine-print" style={{ marginTop: 6, marginBottom: 0 }}>Implied layer prices come from MTA’s own {monthLong(data.meta.latest_report)} purchases; nearer months are interpolated toward spot {usd(s.spot)}. This is what the model pays for every new gallon it locks in.</div>
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} lede="What MTA already holds, what a new hedge costs, and four ways prices could go. No model yet."
        right={<span className="pill">Next {s.horizon_months} months · {monthLabel(rm.months[0].month)} – {monthLabel(rm.months.at(-1).month)}</span>} />
      <div className="kpis">
        <Kpi label="Spot diesel today" value={`${usd(s.spot)}/gal`} foot={`FRED, ${monthLong(s.spot_month)}`} color={SERIES.spot} highlight />
        <Kpi label={`Already hedged, next ${s.horizon_months} months`} value={pct(t.existing)} foot={`${mgal(t.Q - t.H)} gal still open`} color={POLICY.reported.color} />
        <Kpi label="Price of a new hedge" value={`${usd(Math.min(...prices))}–${usd(Math.max(...prices))}`} foot="per gal, depends on fuel month" />
        <Kpi label="No new hedges · expected bill" value={fmtM(none.expected)} foot={`next ${s.horizon_months} months, ${SCEN.length} futures`} />
        <Kpi label="No new hedges · bad-year bill" value={fmtM(none.cvar)} foot={`CVaR ${pct(s.cvar_level)} across the ${SCEN.length} futures`} />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (<>
      <div className="grid g-2-1 fill">{cards.held}{cards.sens}</div>
      <div className="grid g-2-1 fill">{cards.futures}{cards.list}</div>
      {cards.prices}
      </>)}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> MTA is {pct(t.existing)} hedged for the next {s.horizon_months} months with {mgal(t.Q - t.H)} gallons open. A new hedge costs {usd(Math.min(...prices))}–{usd(Math.max(...prices))} depending on the month, and the four futures end anywhere from {usd(Math.min(...ends))} to {usd(Math.max(...ends))}. With no new hedges, a bad year costs {fmtM(none.cvar, 0)}.
      </Takeaway>
    </>
  )
}
