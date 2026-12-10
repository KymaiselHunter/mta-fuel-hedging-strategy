import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, INK } from '../theme'
import { usd, pct, monthLong, toDate } from '../format'
import { fmtM, marginAt, signPct } from '../riskModel'
import { usePageViews } from '../components/Filters'

// Two backtest pages, one per track (notebook Part 8, risk_model.tracks). Every method gives, at each past
// decision and with only what was known then, a chance p that locking in pays off:
//   Track A, free hedge:   total coverage = 95% x p   (0% ... 95%, no 50% floor)
//   Track B, 50% + margin: margin = 20% x (2p - 1)     (MTA's ~50% plus -20% ... +20%)
// Scored on MTA's 70 fuel months against what MTA actually paid; 2026 is held out (walk-forward throughout).
const signM = (v) => (v == null ? '–' : `${v >= 0 ? '+' : '−'}${fmtM(Math.abs(v))}`)
const FAMILY = {
  reference: { label: 'Reference', color: INK.muted },
  optimization: { label: 'Optimization', color: '#7c3aed' },
  smoothing: { label: 'Smoothing', color: '#0891b2' },
  'machine learning': { label: 'Machine learning', color: '#d97706' },
  ceiling: { label: 'Hindsight', color: '#059669' },
}
const PALETTE = ['#2563eb', '#db2777', '#d97706', '#0891b2', '#7c3aed', '#16a34a']
const SHOW = [{ value: 'optimization', label: 'Optimization' }, { value: 'smoothing', label: 'Smoothing' }, { value: 'machine learning', label: 'ML' }]

const TRACKS = {
  A: { page: 'trackA', short: 'free hedge', what: 'each method picks the whole coverage, 0–95%, with no 50% floor', cover: 'Cover' },
  B: { page: 'trackB', short: '50% + margin', what: 'MTA keeps its 50% and each method picks only the extra margin, −20% to +20%', cover: 'Cover' },
}

function TrackPage({ track, data, section, total, next, onNext, model, setContext }) {
  const T = data.risk_model.tracks
  const info = TRACKS[track]
  const rows = T.table.filter((r) => r.track === track)
  const series = T.series[track]
  const [fam, setFam] = useState(track === 'A' ? 'optimization' : 'machine learning')
  const [tab, setTab] = useState('saved')
  const [pick, setPick] = useState(null)
  const x = T.months.map(toDate)
  const testAt = toDate(T.test_from)
  const cum = (s) => { let a = 0; return s.map((v) => (a += v) / 1e6) }

  const contenders = rows.filter((r) => !['reference', 'ceiling'].includes(r.family))
  const best = rows.find((r) => r.method === T.best[track])
  const best26 = contenders.reduce((a, r) => (r['saved 2026'] > a['saved 2026'] ? r : a))
  const ml = contenders.filter((r) => r.family === 'machine learning')
  const bestMl = ml.reduce((a, r) => (r['saved total'] > a['saved total'] ? r : a))
  const lostOn26 = contenders.filter((r) => r['saved 2026'] < 0).length
  const ceiling = rows.find((r) => r.family === 'ceiling')
  const flat = rows.find((r) => r.method === 'Flat 50%')

  // Chart: the chosen family's methods, the 50% reference, and (Track B) the margin from "Your model".
  const g = track === 'B' && data.risk_model.margin ? marginAt(data.risk_model, model) : null
  const P = data.risk_model.margin?.past
  const yours = g && P ? g.backtest.cost.map((c, i) => (P.cost_reported[i] - c) * P.gallons[i]) : null
  const famRows = rows.filter((r) => r.family === fam)
  const lines = [
    ...famRows.map((r, i) => ({ name: r.method, y: cum(series[r.method].saved), color: PALETTE[i % PALETTE.length], width: pick === r.method ? 3.4 : 2, dash: 'solid' })),
    { name: 'Flat 50%', y: cum(series['Flat 50%'].saved), color: INK.muted, width: 1.4, dash: 'dot' },
    ...(yours ? [{ name: `Your margin (${signPct(g.margin)})`, y: cum(yours), color: POLICY.risk.color, width: 2.4, dash: 'dash' }] : []),
  ]
  if (pick && !famRows.some((r) => r.method === pick) && series[pick]) lines.push({ name: pick, y: cum(series[pick].saved), color: '#111827', width: 3, dash: 'solid' })

  const views = usePageViews({ setContext, page: info.page, names: { replay: 'Running savings against MTA', board: 'Every method, scored' } })
  const focus = views.focus
  const order = ['reference', 'optimization', 'smoothing', 'machine learning', 'ceiling']
  const sorted = [...rows].filter((r) => !['MTA as reported', 'Unhedged'].includes(r.method)).sort((a, b) => order.indexOf(a.family) - order.indexOf(b.family) || b['saved total'] - a['saved total'])
  const cards = {
    replay: (
      <Card key="replay" {...views.card('replay')} title="Running savings against what MTA actually paid"
        sub={`Each method decided ~12 months ahead with only what was known then · shaded: ${monthLong(T.test_from)} on, held out · click a table row to add it`}
        right={<span onClick={(e) => e.stopPropagation()}><Chips value={fam} onChange={(v) => { setFam(v); setPick(null) }} options={SHOW} /></span>}>
        <Legend items={lines.map((l) => ({ label: l.name, color: l.color, dash: l.dash !== 'solid' }))} />
        <Chart fill min={150} data={lines.map((l) => ({ x, y: l.y, type: 'scatter', mode: 'lines', name: l.name,
          line: { color: l.color, width: l.width, dash: l.dash }, hovertemplate: '%{y:$,.1f}M<extra>' + l.name + '</extra>' }))}
          layout={{ yaxis: { tickprefix: '$', ticksuffix: 'M', zeroline: true, zerolinecolor: INK.muted }, hovermode: 'x unified',
            shapes: [{ type: 'rect', xref: 'x', yref: 'paper', x0: testAt, x1: x.at(-1), y0: 0, y1: 1, fillcolor: INK.faint, opacity: 0.18, line: { width: 0 } }],
            annotations: [{ xref: 'x', yref: 'paper', x: testAt, y: 1, text: 'held out', showarrow: false, xanchor: 'left', yanchor: 'top', font: { size: 10, color: INK.muted } }] }} />
      </Card>
    ),
    board: (
      <Card key="board" {...views.card('board')} title="Every method, scored"
        sub={tab === 'saved' ? 'Saved vs MTA · 2021–25, held-out 2026, total · swing = month-to-month spread of the cost per gallon (lower = steadier)' : 'Right direction = called whether locking in would pay off · fit = match to its own training data (high fit + low right = overfit)'}
        right={<span onClick={(e) => e.stopPropagation()}><Chips value={tab} onChange={setTab} options={[{ value: 'saved', label: 'Savings' }, { value: 'acc', label: 'Accuracy' }]} /></span>}>
        <div className="scroll">
          <table className="t tight numnowrap">
            <thead>{tab === 'saved'
              ? <tr><th>Method</th><th className="num">2021–25</th><th className="num">2026</th><th className="num">Total</th><th className="num">Swing</th><th className="num">{info.cover}</th></tr>
              : <tr><th>Method</th><th className="num">Right dir.</th><th className="num">Fit</th><th className="num">Worst month</th><th className="num">Avg $/gal</th></tr>}</thead>
            <tbody>{sorted.map((r) => (
              <tr key={r.method} className={r.method === T.best[track] ? 'hl' : ''} style={{ cursor: 'pointer', fontWeight: pick === r.method ? 700 : undefined }}
                title={r.note} onClick={() => setPick(pick === r.method ? null : r.method)}>
                <td><span className="fdot" style={{ background: FAMILY[r.family].color }} />{r.method}</td>
                {tab === 'saved' ? (<>
                  <td className="num">{r.method === 'MTA as reported' ? '–' : signM(r['saved 2021-25'])}</td>
                  <td className="num" style={{ color: r['saved 2026'] < 0 ? 'var(--bad, #dc2626)' : undefined }}>{r.method === 'MTA as reported' ? '–' : signM(r['saved 2026'])}</td>
                  <td className="num" style={{ fontWeight: 700 }}>{r.method === 'MTA as reported' ? '–' : signM(r['saved total'])}</td>
                  <td className="num">{usd(r['swing $/gal'], 3)}</td>
                  <td className="num">{pct(r['avg coverage'])}</td>
                </>) : (<>
                  <td className="num">{r['right direction'] == null ? '–' : pct(r['right direction'])}</td>
                  <td className="num">{r['fit on 2012-25'] == null ? '–' : r['fit on 2012-25'].toFixed(2)}</td>
                  <td className="num">{usd(r['worst month $/gal'], 2)}</td>
                  <td className="num">{usd(r['avg $/gal'], 3)}</td>
                </>)}
              </tr>
            ))}</tbody>
          </table>
        </div>
        <div style={{ marginTop: 6, fontSize: 11, color: "var(--text-muted, #6b7280)" }}>
          {Object.entries(FAMILY).filter(([k]) => k !== 'reference').map(([k, f]) => <span key={k} style={{ marginRight: 10 }}><span className="fdot" style={{ background: f.color }} />{f.label}</span>)}
          <span>· MTA itself = $0{track === 'A' ? ` · unhedged: ${signM(rows.find((r) => r.method === 'Unhedged')['saved total'])}` : ''}</span>
        </div>
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook Part 8 · walk-forward</span>}
        lede={`Track ${track}, ${info.short}: ${info.what}. Every method, scored on the same past months against what MTA paid.`}
        right={<span className="pill">{monthLong(T.months[0])} – {monthLong(T.months.at(-1))} · {T.months.length} months</span>} />
      <div className="kpis">
        <Kpi label="Best method, 2021–2026" value={signM(best['saved total'])} foot={`${best.method} · ${signM(best['saved 2026'])} in 2026`} color={FAMILY[best.family].color} highlight />
        <Kpi label="Best on held-out 2026" value={signM(best26['saved 2026'])} foot={best26.method} color={FAMILY[best26.family].color} />
        <Kpi label="Best machine learning" value={signM(bestMl['saved total'])} foot={`${bestMl.method} · ${signM(bestMl['saved 2026'])} in 2026`} color={FAMILY['machine learning'].color} />
        <Kpi label="Lost money in 2026" value={`${lostOn26} of ${contenders.length}`} foot={`methods · flat 50%: ${signM(flat['saved 2026'])}`} />
        <Kpi label="Perfect foresight" value={signM(ceiling['saved total'])} foot="hindsight ceiling, not reachable" color={FAMILY.ceiling.color} />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1.2fr) minmax(0,1fr)' }}>{cards.replay}{cards.board}</div>
      )}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> Best overall in Track {track}: {best.method} ({signM(best['saved total'])}, {signM(best['saved 2026'])} in 2026). {bestMl.method} was the best machine-learning model at {signM(bestMl['saved total'])}, but {lostOn26} of {contenders.length} methods lost money on the held-out 2026 months. {track === 'A'
          ? 'Freeing the hedge widens both the wins and the losses.'
          : 'Keeping the 50% floor shrinks every method’s wins and losses, so mistakes cost less.'}
      </Takeaway>
    </>
  )
}

export const TrackA = (props) => <TrackPage track="A" {...props} />
export const TrackB = (props) => <TrackPage track="B" {...props} />
