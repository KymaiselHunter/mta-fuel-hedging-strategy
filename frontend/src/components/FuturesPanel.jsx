import Chart from './Chart'
import { Card, Legend } from './ui'
import { SCENARIO, INK } from '../theme'
import { usd, monthLabel, toDate } from '../format'
import { SCEN, SCEN_KEY } from '../riskModel'

// The four scenarios from Market today, carried onto Plan and Scenarios in the same place. The faint lines are
// the diesel price in each scenario (they never move); the bold lines are what MTA pays per gallon in that scenario
// with the plan from the strip, so they move with the slider. All-in price per month:
//   (already hedged share) × MTA's locked price + (new share) × price of a new hedge today + (open share) × that scenario's price
// Arithmetic on notebook numbers only (risk_model.months, scenarios.centres, the solved coverage).
const color = (n) => SCENARIO[SCEN_KEY[n]].color

export default function FuturesPanel({ rm, coverage, cardProps, title = 'What MTA pays per gallon in each scenario' }) {
  const months = rm.months
  const x = months.map((m) => toDate(m.month))
  const idx = months.map((m) => rm.scenarios.months.indexOf(m.month))
  const traces = []
  const ends = []
  SCEN.forEach((n) => {
    const spot = idx.map((i) => rm.scenarios.centres[n][i])
    const paid = months.map((m, i) => {
      const held = m.hedged / m.expected, c = coverage[i]
      return held * m.existing_price + Math.max(0, c - held) * m.new_hedge_price + (1 - Math.max(c, held)) * spot[i]
    })
    traces.push({ x, y: spot, type: 'scatter', mode: 'lines', line: { color: color(n), width: 1.5, dash: 'dot' }, opacity: 0.6, name: `${n} price`, hovertemplate: `${n} diesel %{y:$.2f}<extra></extra>` })
    traces.push({ x, y: paid, type: 'scatter', mode: 'lines+markers', marker: { size: 5 }, line: { color: color(n), width: 3 }, name: `${n} · MTA pays`, hovertemplate: `${n}: MTA pays %{y:$.2f}/gal<extra></extra>` })
    ends.push([n, paid.at(-1)])
  })
  const ys = traces.flatMap((t) => t.y)
  const lo = Math.min(...ys), hi = Math.max(...ys), pad = (hi - lo) * 0.08
  // keep the end labels apart
  const sorted = [...ends].sort((a, b) => a[1] - b[1]), gap = (hi - lo + 2 * pad) * 0.08, labelY = {}
  sorted.forEach(([n, y], k) => { labelY[n] = k ? Math.max(y, labelY[sorted[k - 1][0]] + gap) : y })
  return (
    <Card key="scenarios" {...cardProps} title={title}
      sub={`Next ${months.length} months · dotted: diesel price in each scenario (from Market today) · bold: MTA’s all-in price with your plan, so it moves with your margin`}>
      <Legend items={[...SCEN.map((n) => ({ label: n, color: color(n) })), { label: 'diesel price', color: INK.muted, dash: true }]} />
      <Chart fill min={150} data={traces} layout={{ hovermode: 'x unified', showlegend: false, margin: { r: 124 },
        yaxis: { tickprefix: '$', tickformat: '.2f', range: [lo - pad, hi + pad] }, xaxis: { tickformat: '%b ’%y', range: [x[0], x.at(-1)] },
        annotations: ends.map(([n, y]) => ({ x: x.at(-1), y: labelY[n], text: `<b>${n}</b> ${usd(y)}`, showarrow: false, xanchor: 'left', xshift: 8, font: { size: 11, color: color(n) } })) }} />
      <div className="sub fine-print" style={{ margin: 0 }}>The closer the bold lines sit together, the less MTA’s cost depends on which scenario happens ({monthLabel(months[0].month)} – {monthLabel(months.at(-1).month)}).</div>
    </Card>
  )
}
