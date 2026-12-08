import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, INK, HINDSIGHT_ORDER as ORDER } from '../theme'
import { usd, monthLong, toDate } from '../format'

// 03 · Result: what the hindsight optimization (02) buys compared with the simple rules.
// Only unhedged, constant 50%, MTA actual and perfect foresight appear here.
export default function Result({ data, section, total, next, onNext }) {
  const { months, averages } = data.hindsight
  const [view, setView] = useState('cost')
  const x = months.map((m) => toDate(m.month))
  const gap = averages.reported - averages.optimum
  const gap50 = averages.constant_50 - averages.optimum

  const costTraces = ORDER.map((k) => ({
    x, y: months.map((m) => m[k]), name: POLICY[k].label, type: 'scatter', mode: 'lines',
    line: { color: POLICY[k].color, width: 2, dash: POLICY[k].dash }, hovertemplate: '%{y:$.3f}',
  }))
  const covTraces = [
    { x, y: months.map((m) => m.reported_coverage), name: 'Reported coverage', type: 'bar', marker: { color: POLICY.reported.color }, hovertemplate: '%{y:.0%}' },
    { x, y: months.map((m) => m.optimum_coverage), name: 'Hindsight optimum', type: 'scatter', mode: 'markers',
      marker: { symbol: 'diamond', size: 11, color: POLICY.optimum.color, line: { color: INK.card, width: 2 } }, hovertemplate: '%{y:.0%}' },
  ]

  return (
    <>
      <SectionHead section={section} total={total} lede="What the optimization would have saved, compared with not hedging and with a constant 50%"
        tag={<span className="tag hind">Hindsight</span>}
        right={<span className="pill">{monthLong(data.meta.first_month)} – {monthLong(data.meta.last_month)}</span>} />
      <div className="banner hind"><b>Benchmark, not a strategy.</b> The optimum uses prices that were unknown when hedges were placed. It shows the ceiling on what hedging could have done, not savings MTA could have achieved.</div>
      <div className="kpis">
        {ORDER.map((k) => <Kpi key={k} label={POLICY[k].label} value={usd(averages[k], 4)} foot="avg cost per gallon" color={POLICY[k].color} highlight={k === 'optimum'} />)}
        <Kpi label="Reported vs optimum" value={usd(gap, 2)} foot="per gallon, hindsight gap" />
      </div>

      <div className="grid g-2-1">
        <Card title={view === 'cost' ? 'Modeled cost per gallon by policy' : 'Coverage: reported vs hindsight optimum'}
          sub="Equal-month modeled cost · hover a month to compare policies"
          right={<Chips value={view} onChange={setView} options={[{ value: 'cost', label: 'Cost' }, { value: 'coverage', label: 'Coverage' }]} />}>
          {view === 'cost'
            ? <Legend items={ORDER.map((k) => ({ label: POLICY[k].label, color: POLICY[k].color, dash: !!POLICY[k].dash }))} />
            : <Legend items={[{ label: 'Reported coverage', color: POLICY.reported.color, box: true }, { label: 'Hindsight optimum (0% or 100%)', color: POLICY.optimum.color, box: true }]} />}
          <Chart height={320} data={view === 'cost' ? costTraces : covTraces}
            layout={view === 'cost' ? { yaxis: { tickprefix: '$', tickformat: '.2f' } } : { yaxis: { tickformat: '.0%', range: [0, 1.08] } }} />
        </Card>
        <Card title="Average cost per gallon" sub={`${months.length} months, equal-month average`}>
          <Chart height={270} data={[{
            y: ORDER.map((k) => POLICY[k].label).reverse(), x: ORDER.map((k) => averages[k]).reverse(), type: 'bar', orientation: 'h',
            marker: { color: ORDER.map((k) => POLICY[k].color).reverse() }, text: ORDER.map((k) => usd(averages[k], 4)).reverse(),
            textposition: 'outside', cliponaxis: false, hovertemplate: '%{x:$.4f}<extra></extra>',
          }]} layout={{ hovermode: 'closest', margin: { l: 140, r: 60, t: 8, b: 30 }, xaxis: { tickprefix: '$', range: [0, Math.max(...Object.values(averages)) * 1.2] }, yaxis: { gridcolor: 'rgba(0,0,0,0)' } }} />
          <p className="sub">Constant 50% lands within {usd(Math.abs(averages.reported - averages.constant_50), 3)} of what MTA actually did. Perfect information would have been {usd(gap50, 3)}/gal cheaper than constant 50%.</p>
        </Card>
      </div>
      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> Perfect foresight beats MTA's reported coverage by {usd(gap)}/gal, but no real hedger can see the future. The final Backtest station checks how close a real model gets.
      </Takeaway>
    </>
  )
}
