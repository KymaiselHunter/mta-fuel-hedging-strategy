import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, INK } from '../theme'
import { usd, pct, monthLong, toDate } from '../format'
import { fmtM, marginAt, signPct } from '../riskModel'
import { usePageViews } from '../components/Filters'

// 08 · Backtest. Every idea tested on past months with only what was known ~12 months ahead, scored at the
// price that happened. Tuned on 2021-2025 (train), checked on 2026 (validate) and on 2009-2026 at spot.
// All numbers: risk_model.margin (notebook Part 7).
const signM = (v) => `${v >= 0 ? '+' : '−'}${fmtM(Math.abs(v))}`
const KIND = { base: 'reference', dropped: 'tested, dropped', overfit: 'fits the past only', model: 'this model', ceiling: 'hindsight' }

export default function Backtest({ data, section, total, onRestart, model, setModel, strip, setContext }) {
  const rm = data.risk_model
  const M = rm.margin
  const P = M.past
  const g = marginAt(rm, model)
  const [tab, setTab] = useState('ideas')
  const x = P.months.map(toDate)
  const cum = (cost) => { let a = 0; return cost.map((c, i) => (a += (P.cost_reported[i] - c) * P.gallons[i]) / 1e6) }
  const firstVal = P.months[P.train.indexOf(false)]
  const lastTrain = P.months[P.train.lastIndexOf(true)]
  const others = [-0.1, 0.2].map((m) => marginAt(rm, { margin: m })).filter((o) => o !== g)
  const steady = marginAt(rm, { margin: M.steadiest })
  const lines = [
    ...others.map((o) => ({ g: o, name: `${signPct(o.margin)} margin`, color: o.margin < 0 ? POLICY.optimum.color : POLICY.constant_50.color, width: 1.6, dash: 'dot' })),
    { g, name: `Your margin (${signPct(g.margin)})`, color: POLICY.risk.color, width: 3, dash: 'solid' },
  ]
  const ideas = M.ideas
  const bt = g.backtest

  const views = usePageViews({ setContext, page: 'backtest', names: { replay: 'Running savings against MTA', results: 'Every idea and every margin' } })
  const focus = views.focus
  const cards = {
    replay: (
      <Card key="replay" {...views.card('replay')} title="Running savings against what MTA actually paid"
        sub={`MTA’s real hedging plus the margin, locked ~12 months ahead at that report’s hedge price · tuned on ${monthLong(P.months[0])} – ${monthLong(lastTrain)}, shaded months held out`}>
        <Legend items={[...lines.map((l) => ({ label: l.name, color: l.color, dash: l.dash !== 'solid' })), { label: 'MTA (0)', color: INK.muted }]} />
        <Chart fill min={150} data={lines.map((l) => ({ x, y: cum(l.g.backtest.cost), type: 'scatter', mode: 'lines', name: l.name,
          line: { color: l.color, width: l.width, dash: l.dash }, hovertemplate: '%{y:$,.1f}M saved so far<extra>' + l.name + '</extra>' }))}
          layout={{ yaxis: { tickprefix: '$', ticksuffix: 'M', zeroline: true, zerolinecolor: INK.muted }, hovermode: 'x unified',
            shapes: [{ type: 'rect', xref: 'x', yref: 'paper', x0: toDate(firstVal), x1: x.at(-1), y0: 0, y1: 1, fillcolor: INK.faint, opacity: 0.18, line: { width: 0 } }],
            annotations: [{ xref: 'x', yref: 'paper', x: toDate(firstVal), y: 1, text: 'validation', showarrow: false, xanchor: 'left', yanchor: 'top', font: { size: 10, color: INK.muted } }] }} />
      </Card>
    ),
    results: (
      <Card key="results" {...views.card('results')} title={tab === 'ideas' ? 'Every idea, tuned vs held out' : 'Every margin'}
        sub={tab === 'ideas' ? 'Saved against MTA · train 2021–25 / validate 2026 · an idea only counts if it holds up on the held-out months' : 'Saved vs MTA (train / validate) and 2009–2026 at spot: average, swing (SD) and worst month, $/gal · click a row to use it'}
        right={<span onClick={(e) => e.stopPropagation()}><Chips value={tab} onChange={setTab} options={[{ value: 'ideas', label: 'Every idea' }, { value: 'margins', label: 'Every margin' }]} /></span>}>
        <div className="scroll">
          {tab === 'ideas' ? (
            <table className="t tight">
              <thead><tr><th>Idea</th><th className="num">Train</th><th className="num">Validate</th><th className="num">Cover</th></tr></thead>
              <tbody>{ideas.filter((r) => r.kind !== 'ceiling').map((r) => (
                <tr key={r.idea} className={r.kind === 'model' ? 'hl' : ''} title={KIND[r.kind]}>
                  <td>{r.idea}<span className="fine"> · {KIND[r.kind]}</span></td>
                  <td className="num">{r.idea.startsWith('MTA reported') ? '–' : signM(r['train vs_mta'])}</td>
                  <td className="num">{r.idea.startsWith('MTA reported') ? '–' : signM(r['validate vs_mta'])}</td>
                  <td className="num">{r['train cov'] == null ? '–' : pct(r['train cov'])}</td>
                </tr>
              ))}</tbody>
            </table>
          ) : (
            <table className="t tight">
              <thead><tr><th>Margin</th><th className="num">Train</th><th className="num">Validate</th><th className="num">Avg</th><th className="num">Swing</th><th className="num">Worst</th></tr></thead>
              <tbody>{M.grid.map((r) => (
                <tr key={r.margin} className={r === g ? 'hl' : ''} style={{ cursor: 'pointer' }} onClick={() => setModel({ ...model, margin: r.margin })}>
                  <td>{signPct(r.margin)}{r === steady ? <span className="fine"> · steadiest</span> : null}</td>
                  <td className="num">{signM(r.backtest.train.vs_mta)}</td><td className="num">{signM(r.backtest.validate.vs_mta)}</td>
                  <td className="num">{usd(r.backtest.long.avg, 3)}</td><td className="num" style={{ fontWeight: r === steady ? 700 : 400 }}>{usd(r.backtest.long.sd, 3)}</td><td className="num">{usd(r.backtest.long.worst, 2)}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </Card>
    ),
  }
  const fv = ideas.find((r) => r.idea.startsWith('Futures view, neutral'))

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook numbers</span>}
        lede="Every idea replayed on past months with only what was known at the time. Tuned on 2021–2025, then checked on months it never saw."
        right={<span className="pill">{monthLong(P.months[0])} – {monthLong(P.months.at(-1))} · {P.months.length} months</span>} />
      {strip}
      <div className="kpis">
        <Kpi label="Your margin, 2021–25 (train)" value={signM(bt.train.vs_mta)} foot={`vs MTA · beat MTA in ${bt.train.beat} of ${bt.train.months} months`} color={POLICY.risk.color} highlight />
        <Kpi label="Your margin, 2026 (held out)" value={signM(bt.validate.vs_mta)} foot={`vs MTA · ${bt.validate.months} months it was not tuned on`} />
        <Kpi label="2009–2026 swing" value={`${usd(bt.long.sd, 3)}/gal`} foot={`steadiest: ${signPct(steady.margin)} at ${usd(steady.backtest.long.sd, 3)}`} />
        <Kpi label="Forecast-based view" value={signM(fv['validate vs_mta'])} foot={`held-out 2026 · ${signM(fv['train vs_mta'])} in training · dropped`} />
        <Kpi label="Perfect foresight" value={signM(ideas.find((r) => r.kind === 'ceiling')['train vs_mta'])} foot="2021–25 · hindsight ceiling, not reachable" color={POLICY.optimum.color} />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1.35fr) minmax(0,1fr)' }}>{cards.replay}{cards.results}</div>
      )}

      <Takeaway label="Back to the start ↺" onNext={onRestart}>
        <b>Takeaway.</b> The forecast-based view lost money on the months it never saw, so the model keeps MTA’s 50% and adds a margin. Bigger margins won in 2021–2026 only because diesel mostly ended above the hedge price; over 2009–2026 a {signPct(steady.margin)} margin was the steadiest. Your {signPct(g.margin)} margin: {signM(bt.train.vs_mta)} in training, {signM(bt.validate.vs_mta)} on held-out 2026.
      </Takeaway>
    </>
  )
}
