import { useMemo, useState } from 'react'
import Chart from '../components/Chart'
import { Card, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { INK } from '../theme'
import { usd, pct } from '../format'
import { fmtM } from '../riskModel'
import { usePageViews } from '../components/Filters'

// 07 · Verdict: an Analytic Hierarchy Process (AHP) over the strongest strategies from Tracks A and B.
// Criteria weights come from the user's pairwise judgments (Saaty 1-9 scale), recomputed live, with the
// consistency ratio. Each alternative's score on a data criterion comes from the backtest (risk_model.tracks):
// scores are rescaled to 1-9 and compared as ratios (a perfectly consistent matrix). Simplicity is a judgment.
const signM = (v) => `${v >= 0 ? '+' : '−'}${fmtM(Math.abs(v))}`
const SAATY = [1 / 9, 1 / 7, 1 / 5, 1 / 3, 1, 3, 5, 7, 9]
const WORD = { 1: 'equal', 3: 'slightly', 5: 'more', 7: 'much more', 9: 'far more' }
const RI = { 1: 0, 2: 0, 3: 0.58, 4: 0.9, 5: 1.12, 6: 1.24, 7: 1.32 }
const CRIT = [
  { id: 'saved', short: 'Saved', label: 'Savings', long: 'saved vs MTA, 2021–26', get: (r) => r['saved total'], better: 'high', fmt: signM, color: '#2563eb' },
  { id: 'held', short: '2026', label: '2026 test', long: 'saved on the held-out 2026 months', get: (r) => r['saved 2026'], better: 'high', fmt: signM, color: '#0891b2' },
  { id: 'steady', short: 'Swing', label: 'Steadiness', long: 'swing in cost per gallon (lower = steadier budget)', get: (r) => r['swing $/gal'], better: 'low', fmt: (v) => usd(v, 3), color: '#7c3aed' },
  { id: 'worst', short: 'Worst', label: 'Worst month', long: 'highest cost per gallon in any month', get: (r) => r['worst month $/gal'], better: 'low', fmt: (v) => usd(v, 2), color: '#db2777' },
  { id: 'simple', short: 'Simple', label: 'Simplicity', long: 'easy to explain and run (judgment, 1–9)', get: (r) => r.simple, better: 'high', fmt: (v) => `${v}/9`, color: '#d97706' },
]
// Default judgments: a public transit budget values steadiness and bad-month protection most.
const DEFAULT = { 'saved|held': 0, 'saved|steady': -1, 'saved|worst': 0, 'saved|simple': 1, 'held|steady': -1, 'held|worst': 0, 'held|simple': 1, 'steady|worst': 1, 'steady|simple': 2, 'worst|simple': 1 }
const SIMPLE = { reference: 9, fixed: 8, tilt: 5, optimization: 4, smoothing: 6, 'machine learning': 2 }

function priorities(M) {
  const n = M.length
  let w = Array(n).fill(1 / n)
  for (let it = 0; it < 100; it++) {
    const v = M.map((row) => row.reduce((s, a, j) => s + a * w[j], 0))
    const t = v.reduce((a, b) => a + b, 0)
    w = v.map((x) => x / t)
  }
  const Aw = M.map((row) => row.reduce((s, a, j) => s + a * w[j], 0))
  const lmax = Aw.reduce((s, x, i) => s + x / w[i], 0) / n
  const ci = n > 2 ? (lmax - n) / (n - 1) : 0
  return { w, lmax, ci, cr: RI[n] ? ci / RI[n] : 0 }
}

export default function Verdict({ data, section, total, next, onNext, setContext }) {
  const T = data.risk_model.tracks
  const [judg, setJudg] = useState(DEFAULT)

  // The alternatives: the strongest strategy of each kind from the two backtest pages, plus MTA today.
  const alts = useMemo(() => {
    const rows = T.table
    const top = (f) => rows.filter(f).reduce((a, r) => (r['saved total'] > a['saved total'] ? r : a))
    const pick = [
      { r: rows.find((r) => r.track === 'A' && r.method === 'MTA as reported'), name: 'MTA as it is', kind: 'reference' },
      { r: rows.find((r) => r.track === 'B' && r.method.startsWith('Fixed')), name: `50% + fixed margin`, kind: 'fixed' },
      { r: top((r) => r.track === 'B' && r.family === 'optimization'), name: null, kind: 'tilt', track: 'B' },
      { r: top((r) => r.track === 'A' && r.family === 'optimization'), name: null, kind: 'optimization', track: 'A' },
      { r: top((r) => r.family === 'machine learning'), name: null, kind: 'machine learning' },
    ]
    const SHORT = { reference: 'MTA as is', fixed: `50% + ${pct(data.risk_model.margin.default)}`, tilt: 'Futures tilt', optimization: 'Optimization' }
    return pick.map((p) => ({ ...p.r, simple: SIMPLE[p.kind], label: p.name || `${p.r.method} (Track ${p.r.track})`, short: SHORT[p.kind] || p.r.method.replace(' regression', '') }))
  }, [T, data])

  const pairs = []
  CRIT.forEach((a, i) => CRIT.slice(i + 1).forEach((b) => pairs.push([a, b])))
  const crit = useMemo(() => {
    const M = CRIT.map((a) => CRIT.map((b) => {
      if (a.id === b.id) return 1
      const k = judg[`${a.id}|${b.id}`]
      return k != null ? SAATY[k + 4] : 1 / SAATY[judg[`${b.id}|${a.id}`] + 4]
    }))
    return priorities(M)
  }, [judg])
  const local = useMemo(() => CRIT.map((c) => {
    const v = alts.map((a) => c.get(a))
    const lo = Math.min(...v), hi = Math.max(...v)
    const s = v.map((x) => (hi === lo ? 5 : c.better === 'high' ? 1 + 8 * (x - lo) / (hi - lo) : 1 + 8 * (hi - x) / (hi - lo)))
    return priorities(s.map((si) => s.map((sj) => si / sj)))
  }), [alts])
  const scores = alts.map((_, i) => CRIT.reduce((s, c, k) => s + crit.w[k] * local[k].w[i], 0))
  const order = alts.map((a, i) => i).sort((i, j) => scores[j] - scores[i])
  const win = alts[order[0]], second = alts[order[1]]
  const topCrit = CRIT[crit.w.indexOf(Math.max(...crit.w))]

  const views = usePageViews({ setContext, page: 'verdict', names: { judge: 'Your comparisons', rank: 'The ranking' } })
  const focus = views.focus
  const set = (key, v) => setJudg({ ...judg, [key]: v })
  const cards = {
    judge: (
      <Card key="judge" {...views.card('judge')} title="Your comparisons: which matters more?"
        sub="Slide toward the criterion that matters more for MTA (Saaty scale: 1 equal … 9 far more) · weights and ranking update live"
        right={<button className="chip" onClick={(e) => { e.stopPropagation(); setJudg(DEFAULT) }}>Reset</button>}>
        <div className="ahp-pairs">
          {pairs.map(([a, b]) => {
            const key = `${a.id}|${b.id}`, k = judg[key], v = SAATY[k + 4]
            const txt = k === 0 ? 'equal' : k > 0 ? `← ${v}× ${WORD[v]}` : `${WORD[Math.round(1 / v)]} ${Math.round(1 / v)}× →`
            return (
              <div key={key} className="ahp-row">
                <span className="l" style={{ fontWeight: k > 0 ? 700 : 400 }}>{a.label}</span>
                <input type="range" min={-4} max={4} step={1} value={-k} onChange={(e) => set(key, -+e.target.value)} aria-label={`${a.label} versus ${b.label}`} />
                <span className="r" style={{ fontWeight: k < 0 ? 700 : 400 }}>{b.label}</span>
                <span className="v">{txt}</span>
              </div>
            )
          })}
        </div>
        <div className="ahp-weights">
          {CRIT.map((c, k) => <div key={c.id} style={{ flex: crit.w[k], background: c.color }} title={`${c.label} ${pct(crit.w[k])}`}><span>{crit.w[k] > 0.2 ? `${c.label} ${pct(crit.w[k])}` : crit.w[k] > 0.07 ? pct(crit.w[k]) : ''}</span></div>)}
        </div>
        <div className="note" style={{ marginTop: 6, color: crit.cr > 0.1 ? 'var(--bad, #dc2626)' : undefined }}>
          Consistency ratio {crit.cr.toFixed(2)} {crit.cr > 0.1 ? '— above 0.10: some comparisons contradict each other; adjust them' : '(≤ 0.10 = consistent)'} · λmax {crit.lmax.toFixed(2)}
        </div>
      </Card>
    ),
    rank: (
      <Card key="rank" {...views.card('rank')} title="The ranking"
        sub="Overall AHP score = Σ criterion weight × how the strategy compares on it · bar segments show where each score comes from">
        <Legend items={CRIT.map((c) => ({ label: c.label, color: c.color, box: true }))} />
        <Chart min={140} data={CRIT.map((c, k) => ({ type: 'bar', orientation: 'h', name: c.label, marker: { color: c.color },
          y: order.map((i) => alts[i].label).reverse(), x: order.map((i) => crit.w[k] * local[k].w[i]).reverse(),
          hovertemplate: `${c.label}: %{x:.3f}<extra></extra>` }))}
          layout={{ barmode: 'stack', xaxis: { tickformat: '.2f', title: { text: 'AHP score' } }, yaxis: { automargin: true }, showlegend: false, margin: { l: 10, r: 10, t: 6, b: 36 } }} />
        <div className="scroll">
          <table className="t tight numnowrap">
            <thead><tr><th>Strategy</th>{CRIT.map((c) => <th key={c.id} className="num" title={c.long}>{c.short}</th>)}<th className="num">Score</th></tr></thead>
            <tbody>{order.map((i) => (
              <tr key={alts[i].label} className={i === order[0] ? 'hl' : ''}>
                <td style={{ minWidth: 0 }}>{alts[i].label.replace('Futures tilt: ', 'Tilt: ').replace('Optimization: ', 'Optim.: ').replace(' (Track ', ' (')}</td>
                {CRIT.map((c) => <td key={c.id} className="num">{alts[i].method === 'MTA as reported' && (c.id === 'saved' || c.id === 'held') ? '–' : c.fmt(c.get(alts[i]))}</td>)}
                <td className="num" style={{ fontWeight: 700 }}>{scores[i].toFixed(3)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">AHP · live</span>}
        lede="Cost is not the only goal. Rank the strongest strategies from Tracks A and B on five criteria, weighted by your own pairwise comparisons."
        right={<span className="pill">{alts.length} strategies · {CRIT.length} criteria</span>} />
      <div className="kpis">
        <Kpi label="AHP picks" value={win.short} foot={`score ${scores[order[0]].toFixed(3)}${win.track ? ` · Track ${win.track}` : ''}`} highlight />
        <Kpi label="Runner-up" value={second.short} foot={`score ${scores[order[1]].toFixed(3)}`} />
        <Kpi label="Heaviest criterion" value={topCrit.label} foot={`${pct(Math.max(...crit.w))} of the weight`} color={topCrit.color} />
        <Kpi label="Consistency ratio" value={crit.cr.toFixed(2)} foot={crit.cr > 0.1 ? 'above 0.10: revisit comparisons' : 'consistent (≤ 0.10)'} color={crit.cr > 0.1 ? '#dc2626' : '#059669'} />
        <Kpi label="Winner's 2026 test" value={win.method === 'MTA as reported' ? '$0' : signM(win['saved 2026'])} foot={`${signM(win['saved total'])} over 2021–26`} />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,0.85fr) minmax(0,1.2fr)' }}>{cards.judge}{cards.rank}</div>
      )}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> With these comparisons ({topCrit.label.toLowerCase()} weighted most), AHP picks <b>{win.label}</b> ({scores[order[0]].toFixed(3)}), ahead of {second.label} ({scores[order[1]].toFixed(3)}). Consistency ratio {crit.cr.toFixed(2)}{crit.cr > 0.1 ? ', which is too high to trust; adjust the comparisons' : ''}. Move the sliders to see how the choice depends on what MTA values.
      </Takeaway>
    </>
  )
}
