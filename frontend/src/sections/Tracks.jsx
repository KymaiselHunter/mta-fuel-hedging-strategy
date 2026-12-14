import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, INK } from '../theme'
import { usd, pct, monthLong, toDate } from '../format'
import { fmtM, marginAt, signPct } from '../riskModel'
import { usePageViews } from '../components/Filters'
import { PLAIN as MODEL_PLAIN } from './Models'

// Two backtest pages, one per track (notebook Part 8, risk_model.tracks). Every method gives, at each past
// decision and with only what was known then, a chance p that locking in pays off:
//   Track A, free hedge:   total coverage = 95% x p   (0% ... 95%, no 50% floor)
//   Track B, 50% + margin: margin = 20% x (2p - 1)     (MTA's ~50% plus -20% ... +20%)
// Scored on MTA's 70 fuel months against what MTA reportedly paid; 2026 is held out (walk-forward throughout).
const signM = (v) => (v == null ? '–' : `${v >= 0 ? '+' : '−'}${fmtM(Math.abs(v))}`)
const FAMILY = {
  reference: { label: 'Reference', color: INK.muted },
  optimization: { label: 'Optimization', color: '#7c3aed' },
  smoothing: { label: 'Smoothing', color: '#0891b2' },
  'machine learning': { label: 'Machine learning', color: '#d97706' },
  ceiling: { label: 'Hindsight', color: '#059669' },
}
// Reference rows say what they are: MTA's real result is the $0 baseline; perfect foresight knows the future (a ceiling, not a strategy).
// Downside vs MTA from a method's monthly savings (MTA = 0 every month).
export function riskOf(months, saved) {
  if (!saved) return null
  const yr = {}
  saved.forEach((v, i) => { const y = months[i].slice(0, 4); yr[y] = (yr[y] || 0) + v })
  const worstY = Object.entries(yr).reduce((a, e) => (e[1] < a[1] ? e : a))
  const tot = saved.reduce((a, v) => a + v, 0)
  return { worstMonth: Math.min(...saved), worstYear: worstY[1], worstYearLabel: worstY[0], lost: saved.filter((v) => v < -5e3).length, n: saved.length,
    verdict: tot < -5e4 ? 'Worse overall' : worstY[1] < -5e4 ? `Lost in ’${worstY[0].slice(2)}` : 'No losing year' }
}
export const VERDICT_COLOR = (v) => (v.startsWith('Worse') ? 'var(--bad, #dc2626)' : v.startsWith('Lost') ? '#d97706' : '#059669')
export const refName = (m) => ({ 'MTA as reported': 'MTA reported ($0)', Unhedged: 'Unhedged', 'Perfect foresight': 'Perfect foresight (ceiling)', 'Fixed +20% margin': 'Fixed 70% target' }[m] || m.replace('cheapest on average', 'cheapest').replace(' (12 months)', ''))
const PALETTE = ['#2563eb', '#db2777', '#d97706', '#0891b2', '#7c3aed', '#16a34a']
const SHOW = [{ value: 'result', label: 'Picked' }, { value: 'optimization', label: 'Optimization' }, { value: 'smoothing', label: 'Smoothing' }, { value: 'machine learning', label: 'ML' }]
// Plain-language description of every method (shown on hover and under the chart).
export const PLAIN = {
  ...MODEL_PLAIN,
  'Flat 50%': 'MTA’s stated policy: always hedge half',
  'Fixed +5% margin': 'always 5% more than MTA’s 50%, no forecast',
  'Fixed +20% margin': 'always 20% more than MTA’s 50%, no forecast (the margin that did best on 2021–24)',
  'Optimization: cheapest on average': 'the risk-aware optimization on futures scenarios, tuned for the lowest average bill',
  'Optimization: balanced': 'the risk-aware optimization, halfway between cheapest and safest',
  'Optimization: safest': 'the risk-aware optimization, tuned to protect against a bad year',
  'Futures tilt: neutral': 'margin = how far the futures price scenarios sit above today’s hedge price',
  'Futures tilt: fear of a spike': 'the same, with a price spike weighted more',
  'Futures tilt: fear of a fall': 'the same, with a price fall weighted more',
  'Perfect foresight': 'knows the future; a ceiling, not a real choice',
}

const TRACKS = {
  A: { page: 'trackA', short: 'free hedge', what: 'each method picks the whole coverage, 0–95%, with no 50% floor', cover: 'Cover' },
  B: { page: 'trackB', short: '50% + margin', what: 'MTA’s 50% is the floor and each method picks only the extra margin on top, 0% to +20%', cover: 'Cover' },
}

function TrackPage({ track, data, section, total, next, onNext, model, setContext }) {
  const T = data.risk_model.tracks
  const info = TRACKS[track]
  const rows = T.table.filter((r) => r.track === track)
  const series = T.series[track]
  const [fam, setFam] = useState('result')
  const [tab, setTab] = useState('saved')
  const risk = Object.fromEntries(rows.map((r) => [r.method, riskOf(T.months, T.series[track][r.method]?.saved)]))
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

  // Picked method: its hedge each month vs MTA's, the monthly win or loss, and the running total.
  const chosen = pick && series[pick] ? pick : T.best[track]
  const cs = series[chosen], mta = series['MTA as reported'].coverage
  const won = cs.saved.filter((v) => v > 0).length
  const cRow = rows.find((r) => r.method === chosen)
  const ax = { gridcolor: INK.grid, zeroline: true, zerolinecolor: INK.line, linecolor: 'rgba(0,0,0,0)', automargin: true }
  const lbl = (y, t) => ({ xref: 'paper', yref: 'paper', x: 0, y, text: t, showarrow: false, xanchor: 'left', yanchor: 'bottom', font: { size: 10.5, color: INK.text } })
  const result = {
    data: [
      { x, y: mta, type: 'scatter', mode: 'lines', name: 'MTA reported', line: { color: INK.muted, width: 1.6, dash: 'dot' }, yaxis: 'y', hovertemplate: 'MTA %{y:.0%}<extra></extra>' },
      { x, y: cs.coverage, type: 'scatter', mode: 'lines', name: chosen, line: { color: FAMILY[cRow.family].color, width: 2.2, shape: 'hv' }, yaxis: 'y', hovertemplate: 'method %{y:.0%}<extra></extra>' },
      { x, y: cs.saved.map((v) => v / 1e6), type: 'bar', name: 'Saved that month', marker: { color: cs.saved.map((v) => (v >= 0 ? '#059669' : '#dc2626')) }, yaxis: 'y2', hovertemplate: '%{y:$,.2f}M that month<extra></extra>' },
      { x, y: cum(cs.saved), type: 'scatter', mode: 'lines', name: 'Running', line: { color: INK.text, width: 2 }, fill: 'tozeroy', fillcolor: 'rgba(37,99,235,0.08)', yaxis: 'y3', hovertemplate: '%{y:$,.1f}M so far<extra></extra>' },
    ],
    layout: { hovermode: 'x unified', margin: { t: 16 }, xaxis: { anchor: 'y3' },
      yaxis: { domain: [0.7, 0.97], tickformat: '.0%', range: [0, 1] },
      yaxis2: { ...ax, domain: [0.36, 0.63], tickprefix: '$', ticksuffix: 'M' },
      yaxis3: { ...ax, domain: [0, 0.29], tickprefix: '$', ticksuffix: 'M' },
      shapes: [{ type: 'rect', xref: 'x', yref: 'paper', x0: testAt, x1: x.at(-1), y0: 0, y1: 1, fillcolor: INK.faint, opacity: 0.18, line: { width: 0 } }],
      annotations: [lbl(0.975, '<b>Hedge %</b> · method (solid) vs MTA reported (dotted)'), lbl(0.635, '<b>Saved vs MTA each month</b> · green = beat MTA, red = lost'), lbl(0.295, '<b>Running savings vs MTA</b>'),
        { xref: 'x', yref: 'paper', x: testAt, y: 0.97, text: '2026', showarrow: false, xanchor: 'left', yanchor: 'top', font: { size: 10, color: INK.muted } }] },
  }

  const views = usePageViews({ setContext, page: info.page, names: { replay: 'Running savings against MTA', board: 'Every method, scored' } })
  const focus = views.focus
  const order = ['reference', 'optimization', 'smoothing', 'machine learning', 'ceiling']
  const key = (r) => (tab === 'risk' ? (risk[r.method] ? risk[r.method].worstYear : -1e12) : r['saved total'])
  const sorted = [...rows].sort((a, b) => key(b) - key(a))
  const rank = (r) => (['reference', 'ceiling'].includes(r.family) ? '' : contenders.filter((c) => key(c) > key(r)).length + 1)
  const cards = {
    replay: (
      <Card key="replay" {...views.card('replay')} title={fam === 'result' ? `Results: ${chosen}` : 'Running savings against what MTA reportedly paid'}
        sub={fam === 'result' ? `${PLAIN[chosen] ? PLAIN[chosen] + ' · ' : ''}beat MTA in ${won} of ${cs.saved.length} months · ${signM(cRow['saved total'])} in total · click a table row to pick another`
          : `Each method decided ~12 months ahead with only what was known then · shaded: 2026 · click a table row to add it`}
        right={<span onClick={(e) => e.stopPropagation()}><Chips value={fam} onChange={(v) => { setFam(v); if (v !== 'result') setPick(null) }} options={SHOW} /></span>}>
        {fam === 'result' ? <Chart fill min={200} data={result.data} layout={result.layout} /> : (<>
        <Legend items={lines.map((l) => ({ label: l.name, color: l.color, dash: l.dash !== 'solid' }))} />
        <Chart fill min={150} data={lines.map((l) => ({ x, y: l.y, type: 'scatter', mode: 'lines', name: l.name,
          line: { color: l.color, width: l.width, dash: l.dash }, hovertemplate: '%{y:$,.1f}M<extra>' + l.name + '</extra>' }))}
          layout={{ yaxis: { tickprefix: '$', ticksuffix: 'M', zeroline: true, zerolinecolor: INK.muted }, hovermode: 'x unified',
            shapes: [{ type: 'rect', xref: 'x', yref: 'paper', x0: testAt, x1: x.at(-1), y0: 0, y1: 1, fillcolor: INK.faint, opacity: 0.18, line: { width: 0 } }],
            annotations: [{ xref: 'x', yref: 'paper', x: testAt, y: 1, text: '2026', showarrow: false, xanchor: 'left', yanchor: 'top', font: { size: 10, color: INK.muted } }] }} />
        </>)}
      </Card>
    ),
    board: (
      <Card key="board" {...views.card('board')} title="Every method, scored"
        sub={tab === 'saved' ? 'Ranked by total saved vs what MTA reportedly paid (MTA = $0) · every method decides without knowing the future, except perfect foresight (a ceiling)' : tab === 'risk' ? 'Downside vs MTA, safest first (ranked by worst calendar year) · worst month, months behind MTA · 2026 = Jan–Oct' : 'Right dir. = called whether locking in paid off · fit = match to its own training data (high fit, low right = overfit)'}
        right={<span onClick={(e) => e.stopPropagation()}><Chips value={tab} onChange={setTab} options={[{ value: 'saved', label: 'Savings' }, { value: 'risk', label: 'Risk' }, { value: 'acc', label: 'Accuracy' }]} /></span>}>
        <div className="scroll">
          <table className="t tight numnowrap">
            <thead>{tab === 'risk'
              ? <tr><th className="num">#</th><th>Method</th><th className="num">Worst month</th><th className="num">Worst year</th><th className="num">Behind</th><th>Verdict</th></tr>
              : tab === 'saved'
              ? <tr><th className="num">#</th><th>Method</th><th className="num">2021–24</th><th className="num">2026</th><th className="num">Total</th><th className="num">Swing</th><th className="num">{info.cover}</th></tr>
              : <tr><th className="num">#</th><th>Method</th><th className="num">Right dir.</th><th className="num">Fit</th><th className="num">Worst month</th><th className="num">Avg $/gal</th></tr>}</thead>
            <tbody>{sorted.map((r) => (
              <tr key={r.method} className={r.method === (fam === 'result' ? chosen : T.best[track]) ? 'hl' : ''} style={{ cursor: 'pointer', fontWeight: pick === r.method ? 700 : undefined }}
                title={PLAIN[r.method] || r.note} onClick={() => setPick(pick === r.method && fam !== 'result' ? null : r.method)}>
                <td className="num" style={{ color: INK.muted }}>{rank(r)}</td>
                <td style={{ whiteSpace: 'nowrap', fontStyle: r.family === 'ceiling' ? 'italic' : undefined, fontWeight: r.method === 'MTA as reported' ? 700 : undefined }}><span className="fdot" style={{ background: FAMILY[r.family].color }} />{refName(r.method)}</td>
                {tab === 'risk' ? (() => { const k = risk[r.method]; return k ? (<>
                  <td className="num" style={{ color: k.worstMonth < -5e4 ? 'var(--bad, #dc2626)' : undefined }}>{signM(k.worstMonth)}</td>
                  <td className="num" style={{ fontWeight: 700, color: k.worstYear < -5e4 ? 'var(--bad, #dc2626)' : undefined }}>{signM(k.worstYear)} <span style={{ color: INK.muted, fontWeight: 400 }}>{k.worstYearLabel.slice(2)}</span></td>
                  <td className="num">{k.lost} / {k.n}</td>
                  <td style={{ color: r.method === 'MTA as reported' ? INK.muted : VERDICT_COLOR(k.verdict), whiteSpace: 'nowrap' }}>{r.method === 'MTA as reported' ? 'baseline' : k.verdict}</td>
                </>) : <><td className="num">–</td><td className="num" style={{ color: 'var(--bad, #dc2626)' }}>{signM(r['saved total'])}</td><td className="num">–</td><td style={{ color: 'var(--bad, #dc2626)' }}>Worse overall</td></> })() : tab === 'saved' ? (<>
                  <td className="num">{signM(r['saved 2021-24'])}</td>
                  <td className="num" style={{ color: r['saved 2026'] < 0 ? 'var(--bad, #dc2626)' : undefined }}>{signM(r['saved 2026'])}</td>
                  <td className="num" style={{ fontWeight: 700 }}>{signM(r['saved total'])}</td>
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
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook Section 10 · validation 2021–24</span>}
        lede={`Optimization vs prediction, in dollars. Track ${track}, ${info.short}: ${info.what}. Every method acts on the validation months and is scored against what MTA reportedly paid.`}
        right={<span className="pill">{monthLong(T.months[0])} – {monthLong(T.months.at(-1))} · {T.months.length} months</span>} />
      <div className="kpis">
        <Kpi label="Best method, 2021–2026" value={signM(best['saved total'])} foot={`${best.method} · ${signM(best['saved 2026'])} in 2026`} color={FAMILY[best.family].color} highlight />
        <Kpi label="Best in 2026" value={signM(best26['saved 2026'])} foot={best26.method} color={FAMILY[best26.family].color} />
        <Kpi label="Best machine learning" value={signM(bestMl['saved total'])} foot={`${bestMl.method} · ${signM(bestMl['saved 2026'])} in 2026`} color={FAMILY['machine learning'].color} />
        <Kpi label="Lost money in 2026" value={`${lostOn26} of ${contenders.length}`} foot={`methods · flat 50%: ${signM(flat['saved 2026'])}`} />
        <Kpi label="Perfect foresight" value={signM(ceiling['saved total'])} foot="hindsight ceiling, not reachable" color={FAMILY.ceiling.color} />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1.2fr) minmax(0,1fr)' }}>{cards.replay}{cards.board}</div>
      )}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> Best overall in Track {track}: {best.method} ({signM(best['saved total'])}, {signM(best['saved 2026'])} in 2026). {bestMl.method} was the best machine-learning model at {signM(bestMl['saved total'])}, but {lostOn26} of {contenders.length} methods lost money in 2026. {track === 'A'
          ? 'Freeing the hedge widens both the wins and the losses.'
          : 'Keeping the 50% floor shrinks every method’s wins and losses, so mistakes cost less.'}
      </Takeaway>
    </>
  )
}

export const TrackA = (props) => <TrackPage track="A" {...props} />
export const TrackB = (props) => <TrackPage track="B" {...props} />
