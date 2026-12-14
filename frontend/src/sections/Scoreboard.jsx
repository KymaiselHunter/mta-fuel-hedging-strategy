import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { INK, GOOD, BAD, rgba } from '../theme'
import { usd, pct, toDate, monthLabel } from '../format'
import { fmtM } from '../riskModel'
import { usePageViews } from '../components/Filters'
import { PLAIN, refName, riskOf, VERDICT_COLOR } from './Tracks'
import { backdrop } from './backdrop'

// Scoreboard: optimization vs prediction on one yardstick (notebook Part 8). Every method acts on MTA's
// 2021-2026 months and is scored against what MTA actually paid. One split, same as the forecasts: methods are
// compared and picked on validation (2021-24, prices published before the first 2026 decision) and scored once on
// test (2026); 2025 is scored but not used to pick. Every policy starts from MTA's holdings at the decision report. Optional: losses vs MTA in
// falling-price months (diesel ended below the hedge price) count twice. Forecast columns (price miss,
// right direction) come from the prediction pages; optimization has no price forecast, so only its decisions
// are scored. Track A = free hedge 0-95%; Track B = MTA's 50% floor + a margin of 0 to +20%.
const FAMILY = { optimization: { label: 'Optimization & scenario rules', color: '#7c3aed' }, smoothing: { label: 'Smoothing', color: '#0891b2' }, 'machine learning': { label: 'Machine learning', color: '#d97706' }, reference: { label: 'Reference', color: INK.muted }, ceiling: { label: 'Hindsight', color: '#059669' } }
const signM = (v) => (v == null ? '–' : `${v >= 0 ? '+' : '−'}${fmtM(Math.abs(v))}`)
const nice = refName
export const TRACK_NAME = { A: 'Free hedge (0–95%)', B: '50% floor + up to 20%' }
const gr = (v) => (v == null || Math.abs(v) < 5e4 ? undefined : v > 0 ? 'var(--good)' : 'var(--bad)')

export default function Scoreboard({ data, section, total, next, onNext, setContext }) {
  const T = data.risk_model.tracks
  const perf = Object.fromEntries(T.perf.table.map((r) => [r.model, r]))
  const [track, setTrack] = useState('B')
  const [period, setPeriod] = useState('saved 2021-24')
  const [scoring, setScoring] = useState('plain')
  const down = scoring === 'down'
  const metric = down ? `${period} (2x down)` : period
  const fallN = (T.falling || []).filter(Boolean).length
  const [view, setView] = useState('lines')
  const [shown, setShown] = useState(null)
  const [allLines, setAllLines] = useState(false)
  const [bg, setBg] = useState('off')
  const both = track === 'AB'
  const tk = both ? 'B' : track
  const all = T.table.filter((r) => r.track === tk)
  const rows = all.filter((r) => r.method !== 'Unhedged')
  const contenders = rows.filter((r) => !['reference', 'ceiling'].includes(r.family))
  const rank = (r) => (['reference', 'ceiling'].includes(r.family) ? '' : view === 'risk' ? contenders.filter((c) => wy(c) > wy(r)).length + 1 : contenders.filter((c) => c[metric] > r[metric]).length + 1)
  const best = (fam) => contenders.filter((r) => r.family === fam).reduce((a, r) => (r[metric] > a[metric] ? r : a))
  const bo = best('optimization'), bm = best('machine learning'), bs = best('smoothing')
  const winner = [bo, bm, bs].reduce((a, r) => (r[metric] > a[metric] ? r : a))
  // Best fixed rule (no forecast; Fixed +20% margin's 20% was itself picked on 2021-24) next to the best adaptive method.
  const fixed = rows.filter((r) => r.family === 'reference' && r.method !== 'MTA as reported').reduce((a, r) => (r[metric] > a[metric] ? r : a))
  const actual = (r) => (down ? ` · actual ${signM(r[period])}` : '')
  const beat = contenders.filter((r) => r[metric] > 0).length
  const sorted = [...rows].sort((a, b) => b[metric] - a[metric])
  const risk = Object.fromEntries(all.map((r) => [r.method, riskOf(T.months, T.series[tk][r.method]?.saved)]))
  const wy = (r) => (risk[r.method] ? risk[r.method].worstYear : -1e12)
  const tableRows = [...all].sort((a, b) => (view === 'risk' ? wy(b) - wy(a) : b[metric] - a[metric]))
  const worse = contenders.filter((r) => r[metric] < -5e4).length, lostYear = contenders.filter((r) => wy(r) < -5e4).length
  const views = usePageViews({ setContext, page: 'scoreboard', names: { bars: 'Saved vs MTA, every method', table: 'How much each method locked in' } })
  const focus = views.focus
  const mLabel = { 'saved total': 'saved 2021–2026', 'saved 2021-24': 'validation 2021–24', 'saved 2025': '2025 (not used to pick)', 'saved 2026': 'test 2026' }[period] + (down ? ', falling-price losses ×2' : '')
  // How much each method locked in: MTA's line vs up to three picked methods (or every method at once).
  const methods = sorted.filter((r) => r.method !== 'MTA as reported').map((r) => r.method)
  const LINE = ['#7c3aed', '#d97706', '#0891b2']
  const picks = (shown || [winner.method]).filter((x) => methods.includes(x))
  const sel = picks[0] || winner.method
  const toggle = (x) => { setShown((p) => { const cur = (p || [winner.method]).filter((y) => methods.includes(y)); return cur.includes(x) ? cur.filter((y) => y !== x) : [...cur, x].slice(-3) }); setView('lines') }
  const xm = T.months.map(toDate)
  const mtaCov = T.series.A['MTA as reported'].coverage
  const past = data.risk_model.margin.past
  const back = bg === 'market' ? backdrop('market', { x: xm, past }) : { traces: [], legend: [], y2: {} }
  // Running total vs MTA: savings so far ÷ what MTA had paid so far, in %. 0 = level with MTA.
  const mtaPaid = past.cost_reported.map((c, i) => c * past.gallons[i])
  const runPct = (sv) => { let s = 0, p = 0; return sv.map((v, i) => { s += v; p += mtaPaid[i]; return p ? (100 * s) / p : 0 }) }
  const runs = picks.map((x) => runPct(T.series[tk][x].saved))
  const one = runs.length === 1
  const rowOf = (tr, m) => T.table.find((r) => r.track === tr && r.method === m)

  const cards = {
    bars: (
      <Card key="bars" {...views.card('bars')} title="Saved vs MTA"
        sub={`${both ? 'Free hedge (0–95%) vs 50% floor + up to 20%, side by side' : track === 'A' ? 'Free hedge: each method picks any coverage from 0% to 95%' : '50% floor: MTA’s 50% kept, each method adds 0 to 20% on top'} · MTA actual = $0 · green = beat MTA, red = worse · striped = knows the future (ceiling) · click bars to compare their hedging on the right`}>
        <div onClick={(e) => e.stopPropagation()} style={{ margin: '0 0 4px', display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><span className="chip-lbl">Rule</span><Chips value={track} onChange={setTrack} options={[{ value: 'A', label: 'Free hedge' }, { value: 'B', label: '50% floor' }, { value: 'AB', label: 'Compare' }]} /></span>
          <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><span className="chip-lbl">Period</span><Chips value={period} onChange={setPeriod} options={[{ value: 'saved 2021-24', label: 'Validation 21–24' }, { value: 'saved 2025', label: '2025' }, { value: 'saved 2026', label: 'Test 2026' }, { value: 'saved total', label: 'All' }]} /></span>
          <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><span className="chip-lbl" title={`Optional: a loss against MTA in a month when diesel ended below the hedge price (${fallN} of ${T.months.length} months, none in 2026) counts ${T.down_weight || 2}×. Gains count once.`}>Score</span><Chips value={scoring} onChange={setScoring} options={[{ value: 'plain', label: 'Plain' }, { value: 'down', label: 'Falling losses ×2' }]} /></span>
        </div>
        {both ? (() => {
          const ms = sorted.map((r) => r.method).filter((m) => rowOf('A', m))
          const tr = (t, c) => ({ type: 'bar', orientation: 'h', name: TRACK_NAME[t], y: ms.map(nice), x: ms.map((m) => rowOf(t, m)[metric] / 1e6), marker: { color: c },
            text: ms.map((m) => (m === 'MTA as reported' ? '' : signM(rowOf(t, m)[metric]))), textposition: 'outside', cliponaxis: false, textfont: { size: 10, color: ms.map((m) => (rowOf(t, m)[metric] < -5e4 ? BAD : rowOf(t, m)[metric] > 5e4 ? GOOD : INK.muted)) }, hovertemplate: `${TRACK_NAME[t]}: %{x:$,.1f}M<extra>%{y}</extra>` })
          const v = ms.flatMap((m) => ['A', 'B'].map((t) => rowOf(t, m)[metric] / 1e6)), lo = Math.min(0, ...v), hi = Math.max(0, ...v)
          return (<><Legend items={[{ label: TRACK_NAME.A, color: '#f59e0b', box: true }, { label: TRACK_NAME.B, color: '#7c3aed', box: true }]} />
            <Chart fill min={180} onSelect={(p) => { const m = ms[p.pointIndex]; if (m && m !== "MTA as reported") toggle(m) }} data={[tr('A', '#f59e0b'), tr('B', '#7c3aed')]}
              layout={{ barmode: 'group', bargap: 0.25, hovermode: 'closest', margin: { l: 170, r: 50 }, yaxis: { autorange: 'reversed', tickfont: { size: 10.5 } },
                xaxis: { range: [lo - (hi - lo) * 0.2, hi + (hi - lo) * 0.18], nticks: 4, tickprefix: '$', ticksuffix: 'M', zeroline: true, zerolinecolor: INK.text } }} /></>)
        })() : (<>
        <Legend items={Object.entries(FAMILY).map(([k, f]) => ({ label: f.label, color: f.color, box: true }))} />
        <Chart fill min={180} onSelect={(p) => { const r = sorted[p.pointIndex]; if (r && r.method !== "MTA as reported") toggle(r.method) }} data={[{ type: 'bar', orientation: 'h', y: sorted.map((r) => nice(r.method)), x: sorted.map((r) => r[metric] / 1e6),
          marker: { color: sorted.map((r) => (r.method === 'MTA as reported' ? INK.text : FAMILY[r.family].color)), opacity: sorted.map((r) => (r.family === 'ceiling' ? 0.45 : picks.includes(r.method) ? 1 : 0.8)), line: { color: INK.text, width: sorted.map((r) => (picks.includes(r.method) ? 2 : 0)) }, pattern: { shape: sorted.map((r) => (r.family === 'ceiling' ? '/' : '')) } },
          text: sorted.map((r) => (r.method === 'MTA as reported' ? '$0' : signM(r[metric]))), textposition: 'outside', cliponaxis: false,
          textfont: { color: sorted.map((r) => (r[metric] < -5e4 ? BAD : r[metric] > 5e4 ? GOOD : INK.muted)), size: 11 }, hovertemplate: '%{y}: %{x:$,.1f}M<extra></extra>' }]}
          layout={{ hovermode: 'closest', margin: { l: 170, r: 50 }, yaxis: { autorange: 'reversed', tickfont: { size: 10.5 } }, xaxis: { range: (() => { const v = sorted.map((r) => r[metric] / 1e6), lo = Math.min(0, ...v), hi = Math.max(0, ...v), pad = (hi - lo) * 0.16; return [lo < 0 ? lo - (hi - lo) * 0.26 : -pad * 0.15, hi + pad] })(), nticks: 4, tickprefix: '$', ticksuffix: 'M', zeroline: true, zerolinecolor: INK.text } }} />
        </>)}
        <div className="note" style={{ marginTop: 4 }}>{period === 'saved 2026' ? 'Test = Jan–Oct 2026 (decided Jan–Oct 2025), scored once. Nothing was picked on it. All ten months favoured hedging more, so it says little about falling prices.' : period === 'saved 2021-24' ? 'Validation = 2021–24: prices published before the first 2026 decision (Jan 2025 report). The margin and the best method are picked here. Models learned from 2012–Nov 2020.' : period === 'saved 2025' ? '2025 deliveries: their prices arrived while the 2026 decisions were being made, so they are scored but never used to pick.' : 'All = 2021–26. Use Validation to pick, Test to judge.'} Every policy starts from what MTA held at its decision report and buys only the extra.{down ? ` Falling losses ×2: losses vs MTA in the ${fallN} months diesel ended below the hedge price count twice (2026 has none, so Test is unchanged). A sensitivity score, not dollars: the KPIs show actual dollars too.` : ''}</div>
      </Card>
    ),
    table: (
      <Card key="table" {...views.card('table')} title={view === 'lines' ? 'How much each method locked in vs MTA' : view === 'risk' ? 'Downside risk vs MTA' : 'Forecast skill vs decision skill'}
        right={<span onClick={(e) => e.stopPropagation()}><Chips value={view} onChange={setView} options={[{ value: 'lines', label: 'Hedging' }, { value: 'risk', label: 'Risk' }, { value: 'skill', label: 'Skill' }]} /></span>}
        sub={view === 'lines' ? `${TRACK_NAME[tk]} · lines = share of each month’s fuel locked in · click up to 3 bars on the left to compare · bottom = running total, how far ahead of (green) or behind (red) what MTA paid so far` : view === 'risk' ? 'Safest first, ranked by worst calendar year vs MTA (2026 = Jan–Oct) · red = lost money against MTA' : '# = rank among real strategies · every method decides without knowing the future except perfect foresight · optimization makes no price forecast, so it has no price miss'}>
        {view === 'lines' ? (<>
          <div className="mstep" onClick={(e) => e.stopPropagation()}>
            <span className="chip-lbl">Lines</span><Chips value={allLines ? 'all' : 'picked'} onChange={(v) => setAllLines(v === 'all')} options={[{ value: 'picked', label: 'Picked' }, { value: 'all', label: 'All methods' }]} />
            <span className="chip-lbl">Bars</span><Chips value={bg} onChange={setBg} options={[{ value: 'off', label: 'None' }, { value: 'market', label: 'Market vs hedge' }]} />
          </div>
          <Legend items={[{ label: 'MTA actual', color: INK.text }, ...back.legend, ...(one ? [{ label: 'Ahead of MTA so far', color: GOOD, box: true }, { label: 'Behind', color: BAD, box: true }] : [])]} />
          <div className="mstep" style={{ marginTop: 0 }}>
            <span className="mstep-sum">{picks.map((x, i) => <span key={x} style={{ marginRight: 10 }}><span className="fdot" style={{ background: LINE[i] }} /><b>{nice(x)}</b> <span style={{ color: gr(rowOf(tk, x)[metric]) }}>{signM(rowOf(tk, x)[metric])}</span></span>)}</span>
          </div>
          <Chart fill min={150} data={[
            ...back.traces,
            ...(one ? [
              { x: xm, y: runs[0].map((v) => Math.max(v, 0)), yaxis: 'y3', type: 'scatter', mode: 'none', fill: 'tozeroy', fillcolor: rgba(GOOD, 0.3), hoverinfo: 'skip', line: { shape: 'hv' } },
              { x: xm, y: runs[0].map((v) => Math.min(v, 0)), yaxis: 'y3', type: 'scatter', mode: 'none', fill: 'tozeroy', fillcolor: rgba(BAD, 0.3), hoverinfo: 'skip', line: { shape: 'hv' } },
            ] : []),
            { x: xm, y: xm.map(() => 0), yaxis: 'y3', type: 'scatter', mode: 'lines', line: { color: INK.text, width: 2 }, hoverinfo: 'skip' },
            ...runs.map((r, i) => ({ x: xm, y: r, yaxis: 'y3', type: 'scatter', mode: 'lines', line: { color: LINE[i], width: 2, shape: 'hv' }, name: `${nice(picks[i])} so far`, hovertemplate: `${nice(picks[i])} so far %{y:+.1f}% vs MTA<extra></extra>` })),
            ...(allLines ? methods.filter((x) => !picks.includes(x) && T.series[tk][x]).map((x) => ({ x: xm, y: T.series[tk][x].coverage, type: 'scatter', mode: 'lines', line: { color: rgba(FAMILY[rowOf(tk, x).family].color, 0.35), width: 1, shape: 'hv' }, name: nice(x), hovertemplate: `${nice(x)} %{y:.0%}<extra></extra>` })) : []),
            { x: xm, y: mtaCov, type: 'scatter', mode: 'lines', line: { color: INK.text, width: 2.5, shape: 'hv' }, name: 'MTA', hovertemplate: 'MTA %{y:.0%}<extra></extra>' },
            ...picks.map((x, i) => ({ x: xm, y: T.series[tk][x].coverage, type: 'scatter', mode: 'lines', line: { color: LINE[i], width: 2.2, shape: 'hv' }, name: nice(x), hovertemplate: `${nice(x)} %{y:.0%}<extra></extra>` })),
          ]} layout={{ hovermode: 'x unified', showlegend: false, barmode: 'group', bargap: 0.1, margin: { r: 56 }, yaxis: { tickformat: '.0%', range: [0, 1], domain: [0.4, 1], title: { text: 'locked in', font: { size: 10 } } }, xaxis: { tickformat: '%Y' },
            yaxis3: { domain: [0, 0.3], ticksuffix: '%', zeroline: false, title: { text: 'running total vs MTA', font: { size: 10 } } },
            yaxis2: { overlaying: 'y', side: 'right', showgrid: false, zeroline: true, zerolinecolor: INK.faint, visible: bg === 'market', ...back.y2 },
            shapes: [{ type: 'rect', xref: 'x', yref: 'paper', x0: toDate('2026-01'), x1: xm.at(-1), y0: 0, y1: 1, fillcolor: rgba(INK.muted, 0.08), line: { width: 0 } }],
            annotations: [{ x: toDate('2026-01'), yref: 'paper', y: 1, text: '2026 test', showarrow: false, xanchor: 'left', yanchor: 'top', font: { size: 10 } }] }} />
          <div className="note" style={{ marginTop: 4 }}><b>{nice(sel)}</b>: {PLAIN[sel] || T.table.find((r) => r.method === sel)?.note}.</div>
        </>) : (<>
        <div className="scroll">
          <table className="t tight numnowrap">
            <thead>{view === 'risk' ? <tr><th className="num">#</th><th>Method</th><th className="num">Worst month</th><th className="num">Worst year</th><th className="num">Behind</th><th>Verdict</th></tr> : <tr><th className="num">#</th><th>Method</th><th className="num">Price miss</th><th className="num">Right dir.</th><th className="num">2021–24</th><th className="num">2026</th><th className="num">Swing</th></tr>}</thead>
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
                  <td className="num" style={{ color: gr(r['saved 2021-24']) }}>{signM(r['saved 2021-24'])}</td>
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
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook Part 8 · validation 2021–24 · test 2026</span>}
        lede="Optimization vs prediction on one yardstick: every method makes MTA’s hedging decisions on months it never trained on, is picked on 2021–24 and judged once on 2026, in dollars against what MTA actually paid. Every policy starts from MTA’s holdings at the decision report."
        right={<span className="pill">{(T.select || []).filter(Boolean).length} validation · {T.months.filter((m) => m >= T.test_from).length} test months</span>} />
      <div className="kpis">
        <Kpi label="Best fixed rule" value={signM(fixed[metric])} foot={`${nice(fixed.method)} · ${mLabel}${actual(fixed)}`} color={INK.muted} highlight />
        <Kpi label="Best adaptive method" value={signM(winner[metric])} foot={`${nice(winner.method)}${winner.method.startsWith('Futures tilt') ? ' (scenario rule, not the LP)' : ''}${actual(winner)}`} color={FAMILY[winner.family].color} highlight />
        <Kpi label="Best machine learning" value={signM(bm[metric])} foot={`${nice(bm.method)}${actual(bm)}`} color={FAMILY['machine learning'].color} />
        <Kpi label="Ended behind MTA" value={`${worse} of ${contenders.length}`} foot={`lost money vs MTA, ${mLabel} · ${lostYear} had a losing year`} color="#dc2626" />
        <Kpi label="Perfect foresight (ceiling)" value={signM(rows.find((r) => r.family === 'ceiling')[metric])} foot={`knows the future · ${beat} of ${contenders.length} methods beat MTA`} color={FAMILY.ceiling.color} />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,0.8fr) minmax(0,1.2fr)' }}>{cards.bars}{cards.table}</div>
      )}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> With {both ? `the ${TRACK_NAME.B.toLowerCase()} rule` : `the ${TRACK_NAME[track].toLowerCase()} rule`}, the best fixed rule ({nice(fixed.method)}) saved {signM(fixed[metric])} and the best adaptive method ({nice(winner.method)}{winner.method.startsWith('Futures tilt') ? ', a scenario-weighted rule, not the LP' : ''}) {signM(winner[metric])}; the best machine-learning model {signM(bm[metric])}. {period === 'saved 2021-24' ? <> Picked on validation, then judged once on the 2026 test: {nice(fixed.method)} {signM(fixed['saved 2026'])}, {nice(winner.method)} {signM(winner['saved 2026'])}.</> : ''} No method wins in every period and metric, and both scored periods were mostly rising prices.
      </Takeaway>
    </>
  )
}
