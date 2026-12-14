import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { INK, GOOD, BAD } from '../theme'
import { usd, pct } from '../format'
import { fmtM } from '../riskModel'
import { usePageViews } from '../components/Filters'
import { PLAIN, refName, riskOf, VERDICT_COLOR } from './Tracks'

// Scoreboard: optimization vs prediction on one yardstick (notebook Part 8). Every method acts on MTA's
// 2021-2026 months and is scored against modeled MTA coverage. One split, same as the forecasts: methods are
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

// The Scoreboard's period key -> the Head-to-head period preset (page 11).
export const PERIOD_KEY = { 'saved 2021-24': 'val', 'saved 2025': '2025', 'saved 2026': 'test', 'saved total': 'all' }

export default function Scoreboard({ data, section, total, next, onNext, setContext, openCompare }) {
  const T = data.risk_model.tracks
  const perf = Object.fromEntries(T.perf.table.map((r) => [r.model, r]))
  const [track, setTrack] = useState('B')
  const [period, setPeriod] = useState('saved 2021-24')
  const [scoring, setScoring] = useState('plain')
  const down = scoring === 'down'
  const metric = down ? `${period} (2x down)` : period
  const fallN = (T.falling || []).filter(Boolean).length
  const [view, setView] = useState('money')
  const [shown, setShown] = useState(null)
  const [sortBy, setSortBy] = useState({ key: 'rank', dir: 1 })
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
  const views = usePageViews({ setContext, page: 'scoreboard', names: { bars: 'Saved vs MTA, every method', table: 'Financial comparison of every method' } })
  const focus = views.focus
  const mLabel = { 'saved total': 'saved 2021–2026', 'saved 2021-24': 'validation 2021–24', 'saved 2025': '2025 (not used to pick)', 'saved 2026': 'test Jan–Oct 2026' }[period] + (down ? ', weighted score (falling-price losses ×2)' : '')
  // Bars clicked on the left are outlined there and highlighted in the table on the right (two at most): the two
  // methods "Compare methods" opens on page 11. One pick is compared with MTA as reported.
  const methods = [...sorted.map((r) => r.method), 'Unhedged']
  const picks = (shown || [winner.method]).filter((x) => methods.includes(x))
  const toggle = (x) => setShown((p) => { const cur = (p || [winner.method]).filter((y) => methods.includes(y)); return cur.includes(x) ? cur.filter((y) => y !== x) : [...cur, x].slice(-2) })
  const pair = picks.length >= 2 ? picks.slice(0, 2) : picks.length === 1 ? (picks[0] === 'MTA as reported' ? [picks[0]] : [picks[0], 'MTA as reported']) : []
  const canCompare = pair.length === 2
  const compareNow = () => canCompare && openCompare?.({ a: pair[0], b: pair[1], track: tk, period: PERIOD_KEY[period] })

  // ---------- Financial comparison: every method in the selected period and hedge rule ----------
  // Monthly notebook values (Part 8): each method's cost per gallon, MTA's reported and the unhedged cost, × gallons.
  // Savings vs MTA are the table's 'saved …' figures (actual dollars, never the ×2 score), so they match the bars on the left.
  const past = data.risk_model.margin.past
  const inPer = { 'saved 2021-24': (m) => m < '2025', 'saved 2025': (m) => m.startsWith('2025'), 'saved 2026': (m) => m >= '2026', 'saved total': () => true }[period]
  const idx = T.months.map((m, i) => (inPer(m) ? i : -1)).filter((i) => i >= 0)
  const gal = idx.reduce((a, i) => a + past.gallons[i], 0)
  const usdOf = (perGal) => idx.reduce((a, i) => a + perGal[i] * past.gallons[i], 0)
  const mtaCost = usdOf(past.cost_reported), unhCost = usdOf(past.cost_unhedged)
  const finOf = (r) => {
    const sr = T.series[tk][r.method]
    const cost = mtaCost - (r[period] || 0) // = Σ gallons × the method's cost per gallon (to rounding); uses the table's exact savings
    const cov = sr ? idx.reduce((a, i) => a + sr.coverage[i] * past.gallons[i], 0) / gal : null
    return { ...r, cost, vsUnh: unhCost - cost, vsMta: mtaCost - cost, cov, score: r[metric] }
  }
  const fin = [...all.filter((r) => r.method !== 'Unhedged').map(finOf),
    { method: 'Unhedged', family: 'reference', cost: unhCost, vsUnh: 0, vsMta: mtaCost - unhCost, cov: 0, score: null }]
  const finRank = (r) => (['reference', 'ceiling'].includes(r.family) ? null : contenders.filter((c) => c[metric] > r.score).length + 1)
  const SORT = { rank: (r) => finRank(r) ?? 1e9, method: (r) => nice(r.method), cost: (r) => r.cost, vsUnh: (r) => -r.vsUnh, vsMta: (r) => -r.vsMta, cov: (r) => -(r.cov ?? -1) }
  const finRows = [...fin].sort((a, b) => { const x = SORT[sortBy.key](a), y = SORT[sortBy.key](b); return (x < y ? -1 : x > y ? 1 : 0) * sortBy.dir })
  const span = (k) => { const v = fin.map((r) => r[k]); return [Math.min(0, ...v), Math.max(0, ...v)] }
  const bar = (v, [lo, hi], color) => {
    const w = hi > lo ? (Math.abs(v) / (hi - lo)) * 100 : 0, z = hi > lo ? (-lo / (hi - lo)) * 100 : 0
    return <span className="dtrack"><i className="dbar" style={{ left: `${v >= 0 ? z : z - w}%`, width: `${w}%`, background: color }} />{lo < 0 && <i className="dzero" style={{ left: `${z}%` }} />}</span>
  }
  const sUnh = span('vsUnh'), sMta = span('vsMta')
  const th = (key, label, cls = 'num') => (
    <th className={`${cls} sortable${sortBy.key === key ? ' on' : ''}`} onClick={(e) => { e.stopPropagation(); setSortBy((p) => ({ key, dir: p.key === key ? -p.dir : 1 })) }}>
      {label}{sortBy.key === key ? (sortBy.dir > 0 ? ' ▾' : ' ▴') : ''}
    </th>
  )
  const rowOf = (tr, m) => T.table.find((r) => r.track === tr && r.method === m)

  const cards = {
    bars: (
      <Card key="bars" {...views.card('bars')} title="Saved vs modeled MTA coverage"
        sub={`${both ? 'Free hedge (0–95%) vs 50% floor + up to 20%, side by side' : track === 'A' ? 'Free hedge: each method picks any coverage from 0% to 95%' : '50% floor: MTA’s 50% kept, each method adds 0 to 20% on top'} · modeled MTA = $0 · green = beat MTA, red = worse · striped = perfect foresight (benchmark, unranked) · click two bars or table rows to pick methods to compare`}>
        <div onClick={(e) => e.stopPropagation()} style={{ margin: '0 0 4px', display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><span className="chip-lbl">Rule</span><Chips value={track} onChange={setTrack} options={[{ value: 'A', label: 'Free hedge' }, { value: 'B', label: '50% floor' }, { value: 'AB', label: 'Compare' }]} /></span>
          <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><span className="chip-lbl">Period</span><Chips value={period} onChange={setPeriod} options={[{ value: 'saved 2021-24', label: 'Validation 21–24' }, { value: 'saved 2025', label: '2025' }, { value: 'saved 2026', label: 'Test Jan–Oct 26' }, { value: 'saved total', label: 'All' }]} /></span>
          <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><span className="chip-lbl" title={`Optional: a loss against MTA in a month when diesel ended below the hedge price (${fallN} of ${T.months.length} months, none in 2026) counts ${T.down_weight || 2}×. Gains count once.`}>Score</span><Chips value={scoring} onChange={setScoring} options={[{ value: 'plain', label: 'Plain' }, { value: 'down', label: 'Weighted score' }]} /></span>
        </div>
        {both ? (() => {
          const ms = sorted.map((r) => r.method).filter((m) => rowOf('A', m))
          const tr = (t, c) => ({ type: 'bar', orientation: 'h', name: TRACK_NAME[t], y: ms.map(nice), x: ms.map((m) => rowOf(t, m)[metric] / 1e6), marker: { color: c },
            text: ms.map((m) => (m === 'MTA as reported' ? '' : signM(rowOf(t, m)[metric]))), textposition: 'outside', cliponaxis: false, textfont: { size: 10, color: ms.map((m) => (rowOf(t, m)[metric] < -5e4 ? BAD : rowOf(t, m)[metric] > 5e4 ? GOOD : INK.muted)) }, hovertemplate: `${TRACK_NAME[t]}: %{x:$,.1f}M<extra>%{y}</extra>` })
          const v = ms.flatMap((m) => ['A', 'B'].map((t) => rowOf(t, m)[metric] / 1e6)), lo = Math.min(0, ...v), hi = Math.max(0, ...v)
          return (<><Legend items={[{ label: TRACK_NAME.A, color: '#f59e0b', box: true }, { label: TRACK_NAME.B, color: '#7c3aed', box: true }]} />
            <Chart fill min={380} onSelect={(p) => { const m = ms[p.pointIndex]; if (m) toggle(m) }} data={[tr('A', '#f59e0b'), tr('B', '#7c3aed')]}
              layout={{ barmode: 'group', bargap: 0.25, hovermode: 'closest', margin: { l: 170, r: 50 }, yaxis: { autorange: 'reversed', tickfont: { size: 10.5 }, tickmode: 'array', tickvals: ms.map(nice), ticktext: ms.map(nice) },
                xaxis: { range: [lo - (hi - lo) * 0.2, hi + (hi - lo) * 0.18], nticks: 4, tickprefix: '$', ticksuffix: 'M', zeroline: true, zerolinecolor: INK.text } }} /></>)
        })() : (<>
        <Legend items={Object.entries(FAMILY).map(([k, f]) => ({ label: f.label, color: f.color, box: true }))} />
        <Chart fill min={380} onSelect={(p) => { const r = sorted[p.pointIndex]; if (r) toggle(r.method) }} data={[{ type: 'bar', orientation: 'h', y: sorted.map((r) => nice(r.method)), x: sorted.map((r) => r[metric] / 1e6),
          marker: { color: sorted.map((r) => (r.method === 'MTA as reported' ? INK.text : FAMILY[r.family].color)), opacity: sorted.map((r) => (r.family === 'ceiling' ? 0.45 : picks.includes(r.method) ? 1 : 0.8)), line: { color: INK.text, width: sorted.map((r) => (picks.includes(r.method) ? 2 : 0)) }, pattern: { shape: sorted.map((r) => (r.family === 'ceiling' ? '/' : '')) } },
          text: sorted.map((r) => (r.method === 'MTA as reported' ? '$0' : signM(r[metric]))), textposition: 'outside', cliponaxis: false,
          textfont: { color: sorted.map((r) => (r[metric] < -5e4 ? BAD : r[metric] > 5e4 ? GOOD : INK.muted)), size: 11 }, hovertemplate: '%{y}: %{x:$,.1f}M<extra></extra>' }]}
          layout={{ hovermode: 'closest', margin: { l: 170, r: 50 }, yaxis: { autorange: 'reversed', tickfont: { size: 10.5 }, tickmode: 'array', tickvals: sorted.map((r) => nice(r.method)), ticktext: sorted.map((r) => nice(r.method)) }, xaxis: { range: (() => { const v = sorted.map((r) => r[metric] / 1e6), lo = Math.min(0, ...v), hi = Math.max(0, ...v), pad = (hi - lo) * 0.16; return [lo < 0 ? lo - (hi - lo) * 0.26 : -pad * 0.15, hi + pad] })(), nticks: 4, tickprefix: '$', ticksuffix: 'M', zeroline: true, zerolinecolor: INK.text } }} />
        </>)}
        <div className="note" style={{ marginTop: 4 }}>{period === 'saved 2026' ? 'Test = Jan–Oct 2026, decided about 12 months earlier and scored once. Nothing was picked on it. All ten months favoured hedging more, so it says little about falling prices.' : period === 'saved 2021-24' ? 'Validation = 2021–24: prices published before the first 2026 decision (Jan 2025 report). The margin and the best method are picked here. Models learned from 2012–Nov 2020.' : period === 'saved 2025' ? '2025 deliveries: their prices arrived while the 2026 decisions were being made, so they are scored but never used to pick.' : 'All = 2021–26. Use Validation to pick, Test to judge.'} Every policy starts from what MTA held at its decision report and buys only the extra.{down ? ` Falling losses ×2: losses vs MTA in the ${fallN} months diesel ended below the hedge price count twice (2026 has none, so Test is unchanged). A weighted sensitivity score, not dollars: the KPIs show dollars too.` : ''}</div>
      </Card>
    ),
    table: (
      <Card key="table" {...views.card('table')} title={view === 'money' ? 'Financial comparison: every method' : view === 'risk' ? 'Downside risk vs MTA' : 'Forecast skill vs decision skill'}
        right={<span onClick={(e) => e.stopPropagation()}><Chips value={view} onChange={setView} options={[{ value: 'money', label: 'Financials' }, { value: 'risk', label: 'Risk' }, { value: 'skill', label: 'Skill' }]} /></span>}
        sub={view === 'money' ? `${TRACK_NAME[tk]}${both ? ' (Compare shows this rule here)' : ''} · ${mLabel.split(',')[0]} · bars show savings, scaled within each column · click two rows or bars to compare them on page 11` : view === 'risk' ? 'Safest first, ranked by worst calendar year vs MTA (2026 = Jan–Oct) · red = lost money against MTA' : '# = adaptive rank · every method decides without knowing the future except perfect foresight · optimization makes no price forecast, so it has no price miss'}>
        {view === 'money' ? (<>
        <div className="scroll fin-scroll">
          <table className="t tight numnowrap fin">
            <thead><tr>{th('rank', <>Adaptive<br />rank</>)}{th('method', 'Method', '')}{th('cost', 'Total fuel cost')}{th('vsUnh', 'Saved vs unhedged')}{th('vsMta', 'Saved vs MTA')}{th('cov', 'Avg coverage')}{down && <th className="num" title="Sensitivity score: losses vs MTA in falling-price months count twice. Not dollars.">Weighted score</th>}</tr></thead>
            <tbody>{finRows.map((r) => (
              <tr key={r.method} data-method={r.method} className={`${picks.includes(r.method) ? 'hl' : ''}${r.method === 'MTA as reported' ? ' mta' : ''}`} title={PLAIN[r.method] || r.note}
                onClick={(e) => { e.stopPropagation(); if (methods.includes(r.method)) toggle(r.method) }}>
                <td className="num" style={{ color: INK.muted }}>{finRank(r) ?? ''}</td>
                <td style={{ whiteSpace: 'nowrap', fontStyle: r.family === 'ceiling' ? 'italic' : undefined, fontWeight: r.method === 'MTA as reported' ? 700 : undefined }}><span className="fdot" style={{ background: r.method === 'MTA as reported' ? INK.text : FAMILY[r.family].color }} />{nice(r.method)}<span className="fam">{r.family === 'ceiling' ? 'hindsight' : r.family === 'reference' ? (r.method === 'MTA as reported' || r.method === 'Unhedged' ? 'baseline' : 'fixed rule') : 'adaptive'}</span></td>
                <td className="num">{fmtM(r.cost)}</td>
                <td className="num dcell"><div>{bar(r.vsUnh, sUnh, r.vsUnh >= 0 ? 'var(--good)' : 'var(--bad)')}<span className="dval" style={{ color: gr(r.vsUnh) }}>{r.method === 'Unhedged' ? '$0' : signM(r.vsUnh)}</span></div></td>
                <td className="num dcell"><div>{bar(r.vsMta, sMta, r.vsMta >= 0 ? 'var(--good)' : 'var(--bad)')}<span className="dval" style={{ color: gr(r.vsMta), fontWeight: 700 }}>{r.method === 'MTA as reported' ? '$0' : signM(r.vsMta)}</span></div></td>
                <td className="num">{r.cov == null ? '–' : pct(r.cov)}</td>
                {down && <td className="num" style={{ color: INK.muted }}>{r.score == null || r.method === 'MTA as reported' ? '–' : signM(r.score)}</td>}
              </tr>
            ))}</tbody>
          </table>
        </div>
        <div className="note" style={{ marginTop: 6 }}>{mLabel.split(',')[0]} · {idx.length} months · {(gal / 1e6).toFixed(1)}M gallons. Total fuel cost = gallons × each month’s cost per gallon (MTA reported: {fmtM(mtaCost)}; unhedged: {fmtM(unhCost)}). Saved columns are dollars{down ? '; the weighted score is a separate sensitivity ranking, not money' : ''}. Adaptive rank orders the adaptive methods by the {down ? 'weighted score' : 'savings vs modeled MTA coverage'}; fixed rules, baselines and perfect foresight are unranked. Click a column to sort.</div>
        </>) : (<>
        <div className="scroll">
          <table className="t tight numnowrap">
            <thead>{view === 'risk' ? <tr><th className="num" title="Adaptive rank">#</th><th>Method</th><th className="num">Worst month</th><th className="num">Worst year</th><th className="num">Behind</th><th>Verdict</th></tr> : <tr><th className="num">#</th><th>Method</th><th className="num">Price miss</th><th className="num">Right dir.</th><th className="num">2021–24</th><th className="num">Test 2026</th><th className="num">Swing</th></tr>}</thead>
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
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook Section 10 · validation 2021–24 · test Jan–Oct 2026</span>}
        lede="Optimization vs prediction on one yardstick: every method makes MTA’s hedging decisions on months it never trained on, is picked on 2021–24 and judged once on Jan–Oct 2026, in dollars against modeled MTA coverage. Every policy starts from MTA’s holdings at the decision report."
        right={<div className="sb-right">
          <span className="pill">{(T.select || []).filter(Boolean).length} validation · {T.months.filter((m) => m >= T.test_from).length} test months</span>
          <div className="cmp-go">
            <span className="cmp-pair" title="Click two bars or table rows to choose the methods">{canCompare ? <><b>{nice(pair[0]).replace(' ($0)', '')}</b> vs <b>{nice(pair[1]).replace(' ($0)', '')}</b></> : 'Pick two methods in the chart or table'}</span>
            <button className="next" disabled={!canCompare} onClick={compareNow} title={`Opens 11 Head-to-head with these two methods, the ${TRACK_NAME[tk].toLowerCase()} rule and the same period`}>Compare methods →</button>
          </div>
        </div>} />
      <div className="kpis">
        <Kpi label="Best fixed rule" value={signM(fixed[metric])} foot={`${nice(fixed.method)} · ${mLabel}${actual(fixed)}`} color={INK.muted} highlight />
        <Kpi label="Best adaptive method" value={signM(winner[metric])} foot={`${nice(winner.method)}${winner.method.startsWith('Futures tilt') ? ' (scenario rule, not the LP)' : ''}${actual(winner)}`} color={FAMILY[winner.family].color} highlight />
        <Kpi label="Best machine learning" value={signM(bm[metric])} foot={`${nice(bm.method)}${actual(bm)}`} color={FAMILY['machine learning'].color} />
        <Kpi label="Ended behind MTA" value={`${worse} of ${contenders.length}`} foot={`lost money vs MTA, ${mLabel} · ${lostYear} had a losing year`} color="#dc2626" />
        <Kpi label="Perfect foresight (ceiling)" value={signM(rows.find((r) => r.family === 'ceiling')[metric])} foot={`benchmark, unranked · ${beat} of ${contenders.length} methods beat MTA`} color={FAMILY.ceiling.color} />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill sb-grid" style={{ gridTemplateColumns: 'minmax(0,0.8fr) minmax(0,1.2fr)' }}>{cards.bars}{cards.table}</div>
      )}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> {both ? TRACK_NAME.B : TRACK_NAME[track]}, {mLabel}: best fixed rule ({nice(fixed.method)}) {signM(fixed[metric])}, best adaptive method ({nice(winner.method)}) {signM(winner[metric])}{down ? ' (weighted score)' : ''}.{period === 'saved 2021-24' ? <> On the Jan–Oct 2026 test: {signM(fixed['saved 2026'])} and {signM(winner['saved 2026'])}.</> : ''} Both scored periods were mostly rising prices.
      </Takeaway>
    </>
  )
}
