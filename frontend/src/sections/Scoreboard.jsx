import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { INK, GOOD, BAD, rgba } from '../theme'
import { usd, pct, toDate, monthLabel } from '../format'
import { fmtM } from '../riskModel'
import { usePageViews } from '../components/Filters'
import { PLAIN, refName, riskOf, VERDICT_COLOR } from './Tracks'

// Scoreboard: optimization vs prediction on one yardstick (notebook Part 8). Every method acts on MTA's
// 2021-2026 validation months and is scored against what MTA actually paid. Forecast columns (price miss,
// right direction) come from the prediction pages; optimization has no price forecast, so only its decisions
// are scored. Track A = free hedge 0-95%; Track B = MTA's 50% floor + a margin of 0 to +20%.
const FAMILY = { optimization: { label: 'Optimization', color: '#7c3aed' }, smoothing: { label: 'Smoothing', color: '#0891b2' }, 'machine learning': { label: 'Machine learning', color: '#d97706' }, reference: { label: 'Reference', color: INK.muted }, ceiling: { label: 'Hindsight', color: '#059669' } }
const signM = (v) => (v == null ? '–' : `${v >= 0 ? '+' : '−'}${fmtM(Math.abs(v))}`)
const nice = refName
export const TRACK_NAME = { A: 'Free hedge (0–95%)', B: '50% floor + up to 20%' }
const gr = (v) => (v == null || Math.abs(v) < 5e4 ? undefined : v > 0 ? 'var(--good)' : 'var(--bad)')

export default function Scoreboard({ data, section, total, next, onNext, setContext }) {
  const T = data.risk_model.tracks
  const perf = Object.fromEntries(T.perf.table.map((r) => [r.model, r]))
  const [track, setTrack] = useState('B')
  const [metric, setMetric] = useState('saved total')
  const [view, setView] = useState('months')
  const [pick, setPick] = useState(null)
  const both = track === 'AB'
  const tk = both ? 'B' : track
  const all = T.table.filter((r) => r.track === tk)
  const rows = all.filter((r) => r.method !== 'Unhedged')
  const contenders = rows.filter((r) => !['reference', 'ceiling'].includes(r.family))
  const rank = (r) => (['reference', 'ceiling'].includes(r.family) ? '' : view === 'risk' ? contenders.filter((c) => wy(c) > wy(r)).length + 1 : contenders.filter((c) => c[metric] > r[metric]).length + 1)
  const best = (fam) => contenders.filter((r) => r.family === fam).reduce((a, r) => (r[metric] > a[metric] ? r : a))
  const bo = best('optimization'), bm = best('machine learning'), bs = best('smoothing')
  const winner = [bo, bm, bs].reduce((a, r) => (r[metric] > a[metric] ? r : a))
  const beat = contenders.filter((r) => r['saved total'] > 0).length
  const sorted = [...rows].sort((a, b) => b[metric] - a[metric])
  const risk = Object.fromEntries(all.map((r) => [r.method, riskOf(T.months, T.series[tk][r.method]?.saved)]))
  const wy = (r) => (risk[r.method] ? risk[r.method].worstYear : -1e12)
  const tableRows = [...all].sort((a, b) => (view === 'risk' ? wy(b) - wy(a) : b[metric] - a[metric]))
  const worse = contenders.filter((r) => r['saved total'] < -5e4).length, lostYear = contenders.filter((r) => wy(r) < -5e4).length
  const views = usePageViews({ setContext, page: 'scoreboard', names: { bars: 'Saved vs MTA, every method', table: 'When did each method help?' } })
  const focus = views.focus
  const mLabel = { 'saved total': 'saved 2021–2026', 'saved 2021-25': 'saved 2021–25', 'saved 2026': 'saved in 2026' }[metric]
  // Month by month: the picked method's saving vs MTA each validation month (green = helped, red = cost).
  const methods = sorted.filter((r) => r.method !== 'MTA as reported').map((r) => r.method)
  const sel = pick && methods.includes(pick) ? pick : winner.method
  const step = (d) => setPick(methods[(methods.indexOf(sel) + d + methods.length) % methods.length])
  const sv = T.series[tk][sel]?.saved || []
  const xm = T.months.map(toDate)
  let run = 0; const cum = sv.map((v) => (run += v) / 1e6)
  const nHelp = sv.filter((v) => v > 5e3).length, nCost = sv.filter((v) => v < -5e3).length
  const k = risk[sel]
  const rowOf = (tr, m) => T.table.find((r) => r.track === tr && r.method === m)

  const cards = {
    bars: (
      <Card key="bars" {...views.card('bars')} title="Saved vs MTA"
        sub={`${both ? 'Free hedge (0–95%) vs 50% floor + up to 20%, side by side' : track === 'A' ? 'Free hedge: each method picks any coverage from 0% to 95%' : '50% floor: MTA’s 50% kept, each method adds 0 to 20% on top'} · MTA actual = $0 · green = beat MTA, red = worse · striped = knows the future (ceiling) · click a bar to see its months`}>
        <div onClick={(e) => e.stopPropagation()} style={{ margin: '0 0 4px', display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <span className="chip-lbl">Rule</span><Chips value={track} onChange={setTrack} options={[{ value: 'A', label: 'Free hedge' }, { value: 'B', label: '50% floor' }, { value: 'AB', label: 'Compare' }]} />
          <span className="chip-lbl">Period</span><Chips value={metric} onChange={setMetric} options={[{ value: 'saved total', label: '2021–26' }, { value: 'saved 2026', label: '2026 spike' }]} />
        </div>
        {both ? (() => {
          const ms = sorted.map((r) => r.method).filter((m) => rowOf('A', m))
          const tr = (t, c) => ({ type: 'bar', orientation: 'h', name: TRACK_NAME[t], y: ms.map(nice), x: ms.map((m) => rowOf(t, m)[metric] / 1e6), marker: { color: c },
            text: ms.map((m) => (m === 'MTA as reported' ? '' : signM(rowOf(t, m)[metric]))), textposition: 'outside', cliponaxis: false, textfont: { size: 10, color: ms.map((m) => (rowOf(t, m)[metric] < -5e4 ? BAD : rowOf(t, m)[metric] > 5e4 ? GOOD : INK.muted)) }, hovertemplate: `${TRACK_NAME[t]}: %{x:$,.1f}M<extra>%{y}</extra>` })
          const v = ms.flatMap((m) => ['A', 'B'].map((t) => rowOf(t, m)[metric] / 1e6)), lo = Math.min(0, ...v), hi = Math.max(0, ...v)
          return (<><Legend items={[{ label: TRACK_NAME.A, color: '#f59e0b', box: true }, { label: TRACK_NAME.B, color: '#7c3aed', box: true }]} />
            <Chart fill min={180} onSelect={(p) => { const m = ms[p.pointIndex]; if (m && m !== "MTA as reported") setPick(m) }} data={[tr('A', '#f59e0b'), tr('B', '#7c3aed')]}
              layout={{ barmode: 'group', bargap: 0.25, hovermode: 'closest', margin: { l: 170, r: 50 }, yaxis: { autorange: 'reversed', tickfont: { size: 10.5 } },
                xaxis: { range: [lo - (hi - lo) * 0.2, hi + (hi - lo) * 0.18], nticks: 4, tickprefix: '$', ticksuffix: 'M', zeroline: true, zerolinecolor: INK.text } }} /></>)
        })() : (<>
        <Legend items={Object.entries(FAMILY).map(([k, f]) => ({ label: f.label, color: f.color, box: true }))} />
        <Chart fill min={180} onSelect={(p) => { const r = sorted[p.pointIndex]; if (r && r.method !== "MTA as reported") { setPick(r.method); setView("months") } }} data={[{ type: 'bar', orientation: 'h', y: sorted.map((r) => nice(r.method)), x: sorted.map((r) => r[metric] / 1e6),
          marker: { color: sorted.map((r) => (r.method === 'MTA as reported' ? INK.text : FAMILY[r.family].color)), opacity: sorted.map((r) => (r.family === 'ceiling' ? 0.45 : r.method === sel ? 1 : 0.8)), line: { color: INK.text, width: sorted.map((r) => (r.method === sel ? 2 : 0)) }, pattern: { shape: sorted.map((r) => (r.family === 'ceiling' ? '/' : '')) } },
          text: sorted.map((r) => (r.method === 'MTA as reported' ? '$0' : signM(r[metric]))), textposition: 'outside', cliponaxis: false,
          textfont: { color: sorted.map((r) => (r[metric] < -5e4 ? BAD : r[metric] > 5e4 ? GOOD : INK.muted)), size: 11 }, hovertemplate: '%{y}: %{x:$,.1f}M<extra></extra>' }]}
          layout={{ hovermode: 'closest', margin: { l: 170, r: 50 }, yaxis: { autorange: 'reversed', tickfont: { size: 10.5 } }, xaxis: { range: (() => { const v = sorted.map((r) => r[metric] / 1e6), lo = Math.min(0, ...v), hi = Math.max(0, ...v), pad = (hi - lo) * 0.16; return [lo < 0 ? lo - (hi - lo) * 0.26 : -pad * 0.15, hi + pad] })(), nticks: 4, tickprefix: '$', ticksuffix: 'M', zeroline: true, zerolinecolor: INK.text } }} />
        </>)}
        <div className="note" style={{ marginTop: 4 }}>{metric === 'saved 2026' ? '2026 only = Jan–Oct 2026, when diesel spiked. It is part of the validation period, pulled out as a stress test.' : 'All of 2021–26 is validation: no model saw these months while learning (they learned from 2012–2020).'}</div>
      </Card>
    ),
    table: (
      <Card key="table" {...views.card('table')} title={view === 'months' ? `When did it help? ${nice(sel)}` : view === 'risk' ? 'Downside risk vs MTA' : 'Forecast skill vs decision skill'}
        right={<span onClick={(e) => e.stopPropagation()}><Chips value={view} onChange={setView} options={[{ value: 'months', label: 'Month by month' }, { value: 'risk', label: 'Risk' }, { value: 'skill', label: 'Skill' }]} /></span>}
        sub={view === 'months' ? `${TRACK_NAME[tk]} · each bar = what this method saved (green) or cost (red) vs MTA that month · line = running total` : view === 'risk' ? 'Safest first, ranked by worst calendar year vs MTA (2026 = Jan–Oct) · red = lost money against MTA' : '# = rank among real strategies · every method decides without knowing the future except perfect foresight · optimization makes no price forecast, so it has no price miss'}>
        {view === 'months' ? (<>
          <div className="mstep" onClick={(e) => e.stopPropagation()}>
            <button className="chip" onClick={() => step(-1)} aria-label="Previous method">‹</button>
            <select value={sel} onChange={(e) => setPick(e.target.value)} aria-label="Method">{methods.map((m) => <option key={m} value={m}>{nice(m)}</option>)}</select>
            <button className="chip" onClick={() => step(1)} aria-label="Next method">›</button>
            <span className="mstep-sum"><b style={{ color: gr(cum.at(-1) * 1e6) }}>{signM(cum.at(-1) * 1e6)}</b> total · <b style={{ color: 'var(--good)' }}>{nHelp}</b> months helped · <b style={{ color: 'var(--bad)' }}>{nCost}</b> cost{k ? <> · worst year <b style={{ color: gr(k.worstYear) }}>{signM(k.worstYear)}</b> ({k.worstYearLabel})</> : null}</span>
          </div>
          <Chart fill min={170} data={[
            { x: xm, y: sv.map((v) => v / 1e6), type: 'bar', marker: { color: sv.map((v) => (v >= 0 ? GOOD : BAD)) }, name: 'That month', hovertemplate: '%{x|%b %Y}: %{y:$,.2f}M<extra></extra>' },
            { x: xm, y: cum, type: 'scatter', mode: 'lines', yaxis: 'y2', line: { color: INK.text, width: 2 }, name: 'Running total', hovertemplate: 'running %{y:$,.1f}M<extra></extra>' },
          ]} layout={{ hovermode: 'x unified', showlegend: false, margin: { r: 50 }, bargap: 0.15,
            yaxis: { tickprefix: '$', ticksuffix: 'M', zeroline: true, zerolinecolor: INK.text, title: { text: 'that month', font: { size: 10 } } },
            yaxis2: { overlaying: 'y', side: 'right', tickprefix: '$', ticksuffix: 'M', showgrid: false, zeroline: false, title: { text: 'running total', font: { size: 10 } } },
            xaxis: { tickformat: '%Y' },
            shapes: [{ type: 'rect', xref: 'x', yref: 'paper', x0: toDate('2026-01'), x1: xm.at(-1), y0: 0, y1: 1, fillcolor: rgba(INK.muted, 0.08), line: { width: 0 } }],
            annotations: [{ x: toDate('2026-01'), yref: 'paper', y: 1, text: '2026 spike', showarrow: false, xanchor: 'left', yanchor: 'top', font: { size: 10 } }] }} />
          <div className="note" style={{ marginTop: 4 }}><b>{nice(sel)}</b>: {PLAIN[sel] || T.table.find((r) => r.method === sel)?.note}. Click a bar on the left, or step with ‹ ›, to go through every method.</div>
        </>) : (<>
        <div className="scroll">
          <table className="t tight numnowrap">
            <thead>{view === 'risk' ? <tr><th className="num">#</th><th>Method</th><th className="num">Worst month</th><th className="num">Worst year</th><th className="num">Behind</th><th>Verdict</th></tr> : <tr><th className="num">#</th><th>Method</th><th className="num">Price miss</th><th className="num">Right dir.</th><th className="num">2021–25</th><th className="num">2026</th><th className="num">Swing</th></tr>}</thead>
            <tbody>{tableRows.map((r) => {
              const p = perf[r.method]
              return (
                <tr key={r.method} className={r.method === winner.method ? 'hl' : ''} title={PLAIN[r.method] || r.note}>
                  <td className="num" style={{ color: INK.muted }}>{rank(r)}</td>
                  <td style={{ whiteSpace: 'nowrap', fontStyle: r.family === 'ceiling' ? 'italic' : undefined, fontWeight: r.method === 'MTA as reported' ? 700 : undefined }}><span className="fdot" style={{ background: FAMILY[r.family].color }} />{nice(r.method)}</td>
                  {view === 'risk' ? (() => { const k = risk[r.method]; return (<>
                  <td className="num" style={{ color: k && k.worstMonth < -5e4 ? 'var(--bad, #dc2626)' : undefined }}>{k ? signM(k.worstMonth) : '–'}</td>
                  <td className="num" style={{ fontWeight: 700, color: k && k.worstYear < -5e4 ? 'var(--bad, #dc2626)' : undefined }}>{k ? <>{signM(k.worstYear)} <span style={{ color: INK.muted, fontWeight: 400 }}>{k.worstYearLabel.slice(2)}</span></> : '–'}</td>
                  <td className="num">{k ? `${k.lost}/${k.n}` : '–'}</td>
                  <td style={{ whiteSpace: 'nowrap', color: r.method === 'MTA as reported' ? INK.muted : VERDICT_COLOR(k ? k.verdict : 'Worse') }}>{r.method === 'MTA as reported' ? 'baseline' : k ? k.verdict : 'Worse overall'}</td>
                  </>) })() : (<>
                  <td className="num">{p && p['val rmse'] != null ? usd(p['val rmse'], 2) : '–'}</td>
                  <td className="num">{r['right direction'] == null ? '–' : pct(r['right direction'])}</td>
                  <td className="num" style={{ color: gr(r['saved 2021-25']) }}>{signM(r['saved 2021-25'])}</td>
                  <td className="num" style={{ color: gr(r['saved 2026']) }}>{signM(r['saved 2026'])}</td>
                  <td className="num">{usd(r['swing $/gal'], 3)}</td>
                  </>)}
                </tr>
              )
            })}</tbody>
          </table>
        </div>
        <div className="note" style={{ marginTop: 6 }}>Price miss = average $/gal error forecasting the diesel price (the hedge price itself misses {usd(perf['Hedge price is right (baseline)']['val rmse'], 2)}). Swing = month-to-month spread of the cost per gallon, lower = steadier.</div>
        </>)}
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook Part 8 · validation 2021–26</span>}
        lede="Optimization vs prediction on one yardstick: every method makes MTA’s hedging decisions on months it never trained on, and is scored in dollars against what MTA actually paid."
        right={<span className="pill">{T.months.length} validation months</span>} />
      <div className="kpis">
        <Kpi label="Best overall" value={signM(winner[metric])} foot={`${nice(winner.method)} · ${mLabel}`} color={FAMILY[winner.family].color} highlight />
        <Kpi label="Best optimization" value={signM(bo[metric])} foot={nice(bo.method)} color={FAMILY.optimization.color} />
        <Kpi label="Best machine learning" value={signM(bm[metric])} foot={nice(bm.method)} color={FAMILY['machine learning'].color} />
        <Kpi label="Ended behind MTA" value={`${worse} of ${contenders.length}`} foot={`methods that lost money overall · ${lostYear} had at least one losing year`} color="#dc2626" />
        <Kpi label="Perfect foresight (ceiling)" value={signM(rows.find((r) => r.family === 'ceiling')[metric])} foot={`knows the future · ${beat} of ${contenders.length} methods beat MTA`} color={FAMILY.ceiling.color} />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,0.8fr) minmax(0,1.2fr)' }}>{cards.bars}{cards.table}</div>
      )}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> With {both ? `the ${TRACK_NAME.B.toLowerCase()} rule` : `the ${TRACK_NAME[track].toLowerCase()} rule`}, {winner.family === 'optimization' ? `optimization wins: ${nice(bo.method)} saved ${signM(bo[metric])}, ahead of the best machine-learning model (${nice(bm.method)}, ${signM(bm[metric])})` : `${nice(bm.method)} saved the most (${signM(bm[metric])}), ahead of the best optimization (${nice(bo.method)}, ${signM(bo[metric])})`}. Better price forecasts did not mean better decisions: no model beat the hedge price on forecasting, yet several beat MTA in dollars by calling the direction.
      </Takeaway>
    </>
  )
}
