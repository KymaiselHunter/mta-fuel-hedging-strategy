import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, INK } from '../theme'
import { pct, monthLong, toDate } from '../format'
import { fmtM } from '../riskModel'
import { usePageViews } from '../components/Filters'

// 09 · Machine learning. Proposed ideas: four standard models try to predict the margin instead of setting it by
// risk tolerance. Each predicts the 12-month edge of hedging (diesel when the month arrives vs the hedge price
// locked now) from price features known at the decision; the prediction becomes the margin (capped ±20%).
// Scored like every other idea (notebook Part 8, risk_model.ml): trained on fuel months up to 2025 and tested
// on 2026, and walked forward over 2021-2026 (each month refit on outcomes already known).
const signM = (v) => (v == null ? '–' : `${v >= 0 ? '+' : '−'}${fmtM(Math.abs(v))}`)
const COLORS = ['#2563eb', '#d97706', '#059669', '#db2777']
const SHORT = (n) => ({ 'Linear regression': 'Linear', 'k-nearest neighbours (k=15)': 'KNN', 'Decision tree (depth 3)': 'Tree', 'Neural network (8 hidden)': 'Neural net' }[n] || n)

export default function MachineLearning({ data, section, total, onRestart, setContext }) {
  const ml = data.risk_model.ml
  const names = Object.keys(ml.margin)
  const rows = ml.table
  const base = rows.find((r) => !names.includes(r.model))
  const models = rows.filter((r) => names.includes(r.model))
  const best = models.reduce((a, r) => (r['walk-forward: saved vs MTA'] > a['walk-forward: saved vs MTA'] ? r : a))
  const overfit = models.reduce((a, r) => (r['fit on training (corr)'] > a['fit on training (corr)'] ? r : a))
  const beatBase = models.filter((r) => r['walk-forward: saved vs MTA'] > base['walk-forward: saved vs MTA']).length
  const [pick, setPick] = useState(names[0])
  const [tab, setTab] = useState('walk')
  const x = ml.months.map(toDate)
  const i = names.indexOf(pick)

  const views = usePageViews({ setContext, page: 'ml', names: { picks: 'What each model picked', table: 'How the models scored' } })
  const focus = views.focus
  const cards = {
    picks: (
      <Card key="picks" {...views.card('picks')} title="Model's margin vs what happened"
        sub="Walk-forward, 2021–2026: bars = the edge that happened (above 0 = locking in paid off) · line = the margin the model chose with what it knew then"
        right={<span onClick={(e) => e.stopPropagation()}><Chips value={pick} onChange={setPick} options={names.map((n) => ({ value: n, label: SHORT(n) }))} /></span>}>
        <Legend items={[{ label: 'Edge that happened', color: INK.faint, box: true }, { label: `${SHORT(pick)}: margin picked`, color: COLORS[i] }, { label: `Default margin (${pct(data.risk_model.margin.default)})`, color: POLICY.risk.color, dash: true }]} />
        <Chart fill min={150} data={[
          { x, y: ml.edge, type: 'bar', name: 'Edge that happened', marker: { color: ml.edge.map((v) => (v > 0 ? 'rgba(220,38,38,0.35)' : 'rgba(22,163,74,0.35)')) }, hovertemplate: 'edge %{y:.0%}<extra></extra>' },
          { x, y: ml.margin[pick], type: 'scatter', mode: 'lines', name: SHORT(pick), line: { color: COLORS[i], width: 2.6 }, hovertemplate: 'margin %{y:+.0%}<extra></extra>' },
          { x, y: x.map(() => data.risk_model.margin.default), type: 'scatter', mode: 'lines', name: 'Default margin', line: { color: POLICY.risk.color, width: 1.6, dash: 'dash' }, hoverinfo: 'skip' },
        ]} layout={{ yaxis: { tickformat: '+.0%', zeroline: true, zerolinecolor: INK.muted }, hovermode: 'x unified', bargap: 0.15 }} />
      </Card>
    ),
    table: (
      <Card key="table" {...views.card('table')} title="How the models scored"
        sub={tab === 'walk' ? 'Walk-forward: each month refit on outcomes known at its decision · saved vs MTA · right direction = predicted the sign of the edge' : 'Trained on fuel months up to 2025, tested on 2026 · fit = how well it matched its own training data (correlation)'}
        right={<span onClick={(e) => e.stopPropagation()}><Chips value={tab} onChange={setTab} options={[{ value: 'walk', label: 'Walk-forward' }, { value: 'split', label: 'Train → 2026' }]} /></span>}>
        <div className="scroll">
          {tab === 'walk' ? (
            <table className="t tight">
              <thead><tr><th>Model</th><th className="num">2021–25</th><th className="num">2026</th><th className="num">Total</th><th className="num">Right dir.</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.model} className={r === base ? 'hl' : ''}><td>{r.model}</td>
                  <td className="num">{signM(r['walk-forward 2021-25'])}</td><td className="num">{signM(r['walk-forward 2026'])}</td>
                  <td className="num" style={{ fontWeight: 700 }}>{signM(r['walk-forward: saved vs MTA'])}</td><td className="num">{pct(r['walk-forward: right direction'])}</td></tr>
              ))}</tbody>
            </table>
          ) : (
            <table className="t tight">
              <thead><tr><th>Model</th><th className="num">Fit on training</th><th className="num">2026 saved</th><th className="num">2026 right dir.</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.model} className={r === base ? 'hl' : ''}><td>{r.model}</td>
                  <td className="num">{r['fit on training (corr)'] == null ? '–' : r['fit on training (corr)'].toFixed(2)}</td>
                  <td className="num" style={{ fontWeight: 700 }}>{signM(r['2026 test: saved vs MTA'])}</td>
                  <td className="num">{r['2026 test: right direction'] == null ? '–' : pct(r['2026 test: right direction'])}</td></tr>
              ))}</tbody>
            </table>
          )}
        </div>
        <div className="note" style={{ marginTop: 8 }}>
          Features (known at each decision): {Object.values(ml.features).join(' · ')}. {ml.rows} decision months, {monthLong(ml.first)} – {monthLong(ml.last)}. Predicted edge = margin, capped at ±{pct(ml.cap)}.
        </div>
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Proposed ideas · notebook Part 8</span>}
        lede="Could a model predict the margin instead of you choosing it? Four standard models, tested exactly like everything else."
        right={<span className="pill">Walk-forward {monthLong(ml.months[0])} – {monthLong(ml.months.at(-1))}</span>} />
      <div className="kpis">
        <Kpi label="Best model, walk-forward" value={signM(best['walk-forward: saved vs MTA'])} foot={`${best.model} · vs MTA, 2021–2026`} color={COLORS[names.indexOf(best.model)]} highlight />
        <Kpi label="Same model on 2026" value={signM(best['walk-forward 2026'])} foot="the months with the price spike" />
        <Kpi label="No prediction: 50% + default margin" value={signM(base['walk-forward: saved vs MTA'])} foot={`${signM(base['walk-forward 2026'])} on 2026`} color={POLICY.risk.color} />
        <Kpi label="Models beating it" value={`${beatBase} of ${models.length}`} foot="over 2021–2026, walk-forward" />
        <Kpi label="Most overfit" value={overfit['fit on training (corr)'].toFixed(2)} foot={`${SHORT(overfit.model)}: fit on training · ${signM(overfit['2026 test: saved vs MTA'])} on 2026`} />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1.35fr) minmax(0,1fr)' }}>{cards.picks}{cards.table}</div>
      )}

      <Takeaway label="Back to the start ↺" onNext={onRestart}>
        <b>Takeaway.</b> {beatBase === 0 ? 'None of the four models' : `Only ${beatBase} of the four models`} beat simply keeping a {pct(data.risk_model.margin.default)} margin. The models fit their training years well ({SHORT(overfit.model).toLowerCase()} at a {overfit['fit on training (corr)'].toFixed(2)} correlation) but mostly pointed the wrong way on 2026, so on this much data a prediction is a liability. That is why the dashboard sets the margin by risk tolerance, not by forecast.
      </Takeaway>
    </>
  )
}
