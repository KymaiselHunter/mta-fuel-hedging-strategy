import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, SERIES, INK, rgba } from '../theme'
import { usd, pct, mgal, monthLabel, monthLong, toDate } from '../format'

export default function Exposure({ data, section, total, next, onNext }) {
  const { positions, kpis } = data.exposure
  const [showAll, setShowAll] = useState(false)
  const x = positions.map((p) => toDate(p.month))
  const custom = positions.map((p) => [p.hedge, p.coverage])
  const fyEnd = positions.findIndex((p) => p.month === '2027-12')
  const sens = kpis.next12_open

  return (
    <>
      <SectionHead section={section} total={total} lede="What MTA has already locked in, and what is still open"
        right={<span className="pill">{monthLong(data.meta.latest_report)} report</span>} />
      <div className="kpis">
        <Kpi label="Open positions" value={kpis.open_positions} foot={`${monthLabel(positions[0].month)} – ${monthLabel(positions.at(-1).month)}`} />
        <Kpi label="Hedged gallons" value={mgal(kpis.hedged_gallons)} foot="all positions" color={POLICY.reported.color} />
        <Kpi label="Weighted hedge price" value={usd(kpis.weighted_hedge_price)} foot="per gallon" color={SERIES.hedge} />
        <Kpi label="Next-12-month coverage" value={pct(kpis.next12_coverage)} foot={`of ${mgal(kpis.next12_expected)} expected gal`} />
        <Kpi label="FY 2027 open gallons" value={mgal(kpis.fy2027_open)} foot="still open for new hedges" color={POLICY.risk.color} highlight />
      </div>

      <div className="grid g-2-1">
        <Card title="Hedged vs. open gallons by delivery month" sub="Latest report · expected gallons estimated from hedged ÷ coverage · hover for hedge price">
          <Legend items={[{ label: 'Hedged gallons', color: POLICY.reported.color, box: true }, { label: 'Open (unhedged) gallons', color: SERIES.open, box: true }]} />
          <Chart height={320} data={[
            { x, y: positions.map((p) => p.hedged), name: 'Hedged', type: 'bar', marker: { color: POLICY.reported.color }, customdata: custom,
              hovertemplate: '%{y:,.0f} gal hedged at %{customdata[0]:$.2f} (%{customdata[1]:.0%})' },
            { x, y: positions.map((p) => p.open), name: 'Open', type: 'bar', marker: { color: SERIES.open }, hovertemplate: '%{y:,.0f} gal open' },
          ]} layout={{ barmode: 'stack', yaxis: { tickformat: '.2s', ticksuffix: ' gal' },
            shapes: fyEnd >= 0 ? [{ type: 'line', x0: x[fyEnd], x1: x[fyEnd], xref: 'x', yref: 'paper', y0: 0, y1: 1, line: { color: INK.muted, dash: 'dot', width: 1 }, xshift: 0 }] : [],
            annotations: fyEnd >= 0 ? [{ x: x[fyEnd], yref: 'paper', y: 1, text: 'FY 2027 ends', showarrow: false, xanchor: 'left', font: { size: 10 } }] : [] }} />
        </Card>
        <div style={{ display: 'grid', gap: 16 }}>
          <Card title="If diesel moves $1.00/gal" sub="Next 12 months · simple sensitivity on open gallons">
            <div className="big-num">±{usd(sens / 1e6, 1)}M</div>
            <div className="sub">change in cost on the {mgal(sens)} open gallons over the next 12 months</div>
            <div className="bar-track"><div className="bar-fill" style={{ width: pct(kpis.next12_coverage) }} /></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: INK.muted }}>
              <span>Hedged {pct(kpis.next12_coverage)}</span><span>Open {mgal(sens)} gal</span>
            </div>
          </Card>
          <Card title="Coverage ladder" sub={`Coverage falls from ${pct(positions[0].coverage)} to ${pct(positions.at(-1).coverage)} over ${positions.length} months`}>
            <Chart height={150} data={[{ x, y: positions.map((p) => p.coverage), type: 'scatter', mode: 'lines', fill: 'tozeroy', fillcolor: rgba(POLICY.reported.color, 0.15),
              line: { color: POLICY.reported.color, width: 2 }, hovertemplate: '%{y:.0%}<extra></extra>' }]}
              layout={{ margin: { l: 40, r: 10, t: 6, b: 28 }, yaxis: { tickformat: '.0%', range: [0, 0.6] },
                shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: 0.5, y1: 0.5, line: { color: INK.muted, dash: 'dash', width: 1 } }] }} />
          </Card>
        </div>
      </div>

      <Card title="Open positions" sub={`${monthLong(data.meta.latest_report)} report`} style={{ marginBottom: 16 }}
        right={<button className="chip" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show fewer' : `Show all ${positions.length}`}</button>}>
        <table className="t">
          <thead><tr><th>Delivery</th><th className="num">Hedged gal</th><th>Coverage</th><th className="num">Hedge price</th><th className="num">Budget price</th><th className="num">Open gal</th></tr></thead>
          <tbody>
            {(showAll ? positions : positions.slice(0, 9)).map((p) => (
              <tr key={p.month}>
                <td>{monthLabel(p.month)}</td>
                <td className="num">{mgal(p.hedged, 2)}</td>
                <td><span className="cov"><span className="bar-track"><span className="bar-fill" style={{ display: 'block', width: pct(p.coverage) }} /></span>{pct(p.coverage)}</span></td>
                <td className="num">{usd(p.hedge)}</td>
                <td className="num">{usd(p.budget)}</td>
                <td className="num">{mgal(p.open, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Takeaway next={next} onNext={onNext}>
        <b>These positions are fixed.</b> FY 2027 is {pct(kpis.fy2027_coverage)} hedged with {mgal(kpis.fy2027_open)} gallons still open. The next question is what prices those open gallons might face.
      </Takeaway>
    </>
  )
}
