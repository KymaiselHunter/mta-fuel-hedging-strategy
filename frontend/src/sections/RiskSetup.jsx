import { useMemo, useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { INK, SCENARIO, rgba } from '../theme'
import { pct, usd, toDate, monthLabel, monthLong } from '../format'
import { SCEN, SCEN_KEY } from '../riskModel'
import { column } from '../riskPrefs'
import { usePageViews } from '../components/Filters'

// 06 · Risk set-up (notebook Part 4): where the uncertainty comes from and how it becomes the S column of the
// model on page 07. Step 1: the four market conditions (what is historical observation, what is assumption).
// Step 2: 500 simulated price paths per condition, 2,000 in all. Step 3: the simulated price matrix itself
// (2,000 paths x 12 delivery months, the notebook's own numbers) next to F, the price to lock in today.
const color = (n) => SCENARIO[SCEN_KEY[n]].color
const bins = (v, size, lo) => { const c = new Map(); v.forEach((x) => { const k = lo + size * Math.floor((x - lo) / size); c.set(k, (c.get(k) || 0) + 1) }); const ks = [...c.keys()].sort((a, b) => a - b); return { x: ks.map((k) => k + size / 2), y: ks.map((k) => c.get(k)) } }
const PAGE = 12

export default function RiskSetup({ data, section, total, next, onNext, setContext }) {
  const rm = data.risk_model
  const sc = rm.scenarios, past = sc.past, B = rm.build, s = rm.settings, spot = s.spot
  const X = rm.explorer, nPaths = X.S.length, N = nPaths.toLocaleString(), per = B.paths_per_scenario
  const endStep = rm.scenarios.months.indexOf(rm.months.at(-1).month) + 1
  const [h, setH] = useState(endStep)
  const [scen, setScen] = useState('Bull')
  const [mi, setMi] = useState(0)
  const [filt, setFilt] = useState('All')
  const [page, setPage] = useState(0)
  const [fullOpen, setFullOpen] = useState(false)
  const [histOpen, setHistOpen] = useState(false)
  const views = usePageViews({ setContext, page: 'risksetup', label: monthLong(rm.months[mi].month), extra: [mi],
    names: { conds: 'Step 1 · Four market conditions', hist: 'Bear and Bull from history', paths: 'Step 2 · 500 paths per condition', sample: 'Step 3 · The S matrix, an example', matrix: 'The full simulated price matrix (S)' } })
  const focus = views.focus
  const stop = (el) => <span onClick={(e) => e.stopPropagation()}>{el}</span>
  const k = h - 1
  const outcomes = past.ratios.map((r) => r[k] * spot)
  const at = (n) => sc.centres[n][k]
  const xm = [toDate(s.spot_month), ...sc.months.map(toDate)]
  const H_OPTS = [{ value: 6, label: '6 months ahead' }, { value: endStep, label: `${monthLabel(rm.months.at(-1).month)} (${endStep} months)` }]
  const end = (n) => sc.centres[n][sc.months.indexOf(rm.months.at(-1).month)]

  // ---------- Step 1 ----------
  const COND = [
    { n: 'Hedge price', plain: 'Future diesel prices follow the estimated prices available for locking in today (F).', basis: 'Market estimate', how: 'MTA’s own recent hedge purchases (implied layer prices); near months interpolated toward today’s spot', tag: 'est' },
    { n: 'Bear', plain: 'Diesel prices decline, as they did in the lower-price outcomes of the past.', basis: 'Historical observation', how: `10th percentile of what diesel did after ${past.ratios.length} past high-price months, scaled to today`, tag: 'hist' },
    { n: 'Bull', plain: 'Diesel prices increase, as they did in the higher-price outcomes of the past.', basis: 'Historical observation', how: `90th percentile of the same ${past.ratios.length} past outcomes, scaled to today`, tag: 'hist' },
    { n: 'Flat', plain: 'Diesel prices stay around today’s level.', basis: 'Modeling assumption', how: `Today’s ${usd(spot)}/gal every month`, tag: 'assume' },
  ]
  const condCard = (
    <Card key="conds" {...views.card('conds')} title="Step 1 · Four possible market conditions"
      sub={`Four assumed conditions: rising prices (Bull), falling prices (Bear), flat prices and the hedge-price path · each a line of monthly prices for the next ${s.horizon_months} months · equal 25% weights (an assumption)`}>
      <div className="scroll">
        <table className="t conds">
          <thead><tr><th>Condition</th><th>In plain English</th><th>Based on</th><th>{monthLabel(rm.months.at(-1).month)} price</th><th>Weight</th></tr></thead>
          <tbody>
            {COND.map((c) => (
              <tr key={c.n}>
                <td><b style={{ color: color(c.n) }}>{c.n === 'Hedge price' ? 'Hedge price' : `${c.n} market`}</b></td>
                <td>{c.plain}</td>
                <td><span className={`basis ${c.tag}`}>{c.basis}</span><span className="fine">{c.how}</span></td>
                <td className="num">{usd(end(c.n))}</td>
                <td className="num">{pct(s.weights[c.n])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
  const histCard = (
    <Card key="hist" {...views.card('hist')} title="Where Bear and Bull come from: what diesel actually did"
      sub={`Gray bars (historical observation): each of the ${past.ratios.length} past months diesel cost over ${usd(past.threshold)}/gal (${past.history_from.slice(0, 4)}–${past.history_to.slice(0, 4)}), its price ${h} months later ÷ its starting price × today’s ${usd(spot)}`}
      right={stop(<Chips value={h} onChange={setH} options={H_OPTS} />)}>
      <Legend items={[{ label: 'Past outcomes, scaled to today', color: INK.faint, box: true }, ...SCEN.map((n) => ({ label: `${n} ${usd(at(n))}`, color: color(n), dash: n === 'Hedge price' || n === 'Flat' }))]} />
      <Chart fill min={110} data={[
        { ...bins(outcomes, 0.25, 0), type: 'bar', width: 0.23, marker: { color: rgba(INK.muted, 0.45) }, hovertemplate: '%{y} past months ended near %{x:$.2f}<extra></extra>' },
      ]} layout={{ bargap: 0.05, hovermode: 'closest', margin: { t: 26 },
        xaxis: { tickprefix: '$', tickformat: '.2f', title: { text: `diesel price ${h} months from now ($/gal)`, font: { size: 11 } } },
        yaxis: { nticks: 3, title: { text: 'past months', font: { size: 10 } } },
        shapes: SCEN.map((n) => ({ type: 'line', x0: at(n), x1: at(n), yref: 'paper', y0: 0, y1: 1, line: { color: color(n), width: 2.5, dash: n === 'Hedge price' || n === 'Flat' ? 'dot' : 'solid' } })),
        annotations: ['Bear', 'Bull'].map((n) => ({ x: at(n), yref: 'paper', y: 1, yanchor: 'bottom', text: `<b>${n}</b> = ${n === 'Bull' ? '90th' : '10th'} percentile`, showarrow: false, font: { size: 11, color: color(n) } })) }} />
    </Card>
  )

  // ---------- Step 2 ----------
  const pathsCard = (
    <Card key="paths" {...views.card('paths')} title={`Step 2 · ${per} paths per condition`}
      sub={`Showing ${scen}: ${B.samples[scen].length} of its ${per} simulated paths · shaded: where 90% of them fall · each path = one possible sequence of monthly prices for the whole plan`}
      right={stop(<span className="chip-group"><span className="chip-lbl">Scenario shown</span><Chips value={scen} onChange={setScen} options={SCEN.map((n) => ({ value: n, label: n }))} /></span>)}>
      <Legend items={[{ label: `${scen} line (the paths average to it)`, color: color(scen) }, { label: 'Simulated paths', color: rgba(color(scen), 0.5) }, { label: '90% of paths', color: rgba(color(scen), 0.2), box: true }]} />
      <Chart fill min={110} data={[
        { x: [...xm, ...[...xm].reverse()], y: [spot, ...sc.p95[scen], ...[...sc.p05[scen]].reverse(), spot], type: 'scatter', fill: 'toself', fillcolor: rgba(color(scen), 0.12), line: { width: 0 }, hoverinfo: 'skip' },
        ...B.samples[scen].map((p) => ({ x: xm, y: [spot, ...p], type: 'scatter', mode: 'lines', line: { color: rgba(color(scen), 0.35), width: 1 }, hoverinfo: 'skip' })),
        { x: xm, y: [spot, ...sc.centres[scen]], type: 'scatter', mode: 'lines', line: { color: color(scen), width: 3 }, hovertemplate: `${scen} %{y:$.2f}<extra></extra>` },
      ]} layout={{ hovermode: 'closest', yaxis: { tickprefix: '$', tickformat: '.2f' }, xaxis: { tickformat: '%b ’%y' },
        shapes: [{ type: 'line', x0: toDate(rm.months.at(-1).month), x1: toDate(rm.months.at(-1).month), yref: 'paper', y0: 0, y1: 1, line: { color: INK.muted, dash: 'dot', width: 1 } }],
        annotations: [{ x: toDate(rm.months.at(-1).month), yref: 'paper', y: 1, text: '12-month plan ends', showarrow: false, xanchor: 'left', yanchor: 'top', xshift: 3, font: { size: 10 } }] }} />
      <div className="note paths-note" style={{ marginTop: 4 }}>4 conditions × {per} paths = <b>{N} simulated futures</b>. They describe the uncertainty: they are <b>not</b> {N} forecasts and none is a guaranteed outcome. The wiggle around each line reuses real 2006–26 month-to-month moves at half size (a modeling assumption).</div>
    </Card>
  )

  // ---------- Step 3: the matrix ----------
  // Rows shown interleaved across the four conditions so every page mixes them; the number is the path's row in
  // the notebook's matrix. Nothing is sampled or invented: each cell is S[path][month] from the payload.
  const order = useMemo(() => {
    const idx = []
    const lab = B.labels
    const groups = SCEN.map((_, j) => lab.map((l, i) => (l === j ? i : -1)).filter((i) => i >= 0))
    if (filt === 'All') { for (let r = 0; r < per; r++) groups.forEach((g) => { if (g[r] !== undefined) idx.push(g[r]) }) } else idx.push(...groups[SCEN.indexOf(filt)])
    return idx
  }, [filt, B.labels, per])
  const pages = Math.ceil(order.length / PAGE)
  const pg = Math.min(page, pages - 1)
  const shown = order.slice(pg * PAGE, pg * PAGE + PAGE)
  const m = rm.months[mi], F = m.new_hedge_price
  const colAll = column(rm, mi)
  const colF = filt === 'All' ? colAll : colAll.filter((_, i) => B.labels[i] === SCEN.indexOf(filt))
  const sorted = [...colF].sort((a, b) => a - b)
  const mean = colF.reduce((a, v) => a + v, 0) / colF.length
  const above = colF.filter((v) => v > F).length / colF.length
  const p05 = sorted[Math.round(0.05 * (sorted.length - 1))], p95 = sorted[Math.round(0.95 * (sorted.length - 1))]
  const lo = sorted[0], hi = sorted.at(-1)
  const posn = (v) => `${((v - lo) / (hi - lo)) * 100}%`
  const matrixCard = (
    <Card key="matrix" {...views.card('matrix')} title={`All ${N} rows of the simulated price matrix`}
      sub={`The notebook’s simulated price matrix: ${N} possible futures × ${rm.months.length} delivery months ($/gal). Click a month to inspect it.`}
      right={stop(<span className="chip-group"><span className="chip-lbl">Rows from</span><Chips value={filt} onChange={(v) => { setFilt(v); setPage(0) }} options={['All', ...SCEN].map((n) => ({ value: n, label: n }))} /></span>)}>
      <div className="mstats">
        <div className="mstat-h">{monthLong(m.month)}{filt !== 'All' ? ` · ${filt} only` : ''}</div>
        <div><span>Lock in today (F)</span><b>{usd(F)}</b></div>
        <div><span>Average simulated S</span><b>{usd(mean)}</b></div>
        <div><span>Range of S</span><b>{usd(lo)} – {usd(hi)}</b></div>
        <div><span>Locking in is cheaper in</span><b className="good">{pct(above)} <small>of {colF.length.toLocaleString()} futures</small></b></div>
        <div className="mstrip" title={`middle 90%: ${usd(p05)} – ${usd(p95)}`}>
          <i className="r90" style={{ left: posn(p05), width: `calc(${posn(p95)} - ${posn(p05)})` }} />
          <i className="mk avg" style={{ left: posn(mean) }} />
          <i className="mk f" style={{ left: posn(Math.min(hi, Math.max(lo, F))) }} />
          <span className="lab" style={{ left: posn(Math.min(hi, Math.max(lo, F))) }}>F</span>
        </div>
      </div>
      <div className="sheet-scroll">
        <table className="sheet smatrix">
          <thead>
            <tr><th>Possible future</th>{rm.months.map((x, i) => <th key={x.month} className={i === mi ? 'on' : ''} onClick={(e) => { e.stopPropagation(); setMi(i) }}>{monthLabel(x.month)}</th>)}</tr>
            <tr className="frow"><td>F · lock in today</td>{rm.months.map((x, i) => <td key={x.month} className={`c-input${i === mi ? ' on' : ''}`} onClick={(e) => { e.stopPropagation(); setMi(i) }}>{usd(x.new_hedge_price)}</td>)}</tr>
          </thead>
          <tbody>
            {shown.map((p) => (
              <tr key={p}>
                <td><span className="dot" style={{ background: color(SCEN[B.labels[p]]) }} />Simulation {(p + 1).toLocaleString()}<span className="fine"> {SCEN[B.labels[p]]}</span></td>
                {X.S[p].map((v, i) => <td key={i} className={`${i === mi ? 'on' : ''}${v > rm.months[i].new_hedge_price ? ' hi' : ' lo'}`} onClick={(e) => { e.stopPropagation(); setMi(i) }}>{usd(v)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="pager">
        <button disabled={pg === 0} onClick={(e) => { e.stopPropagation(); setPage(pg - 1) }}>‹</button>
        <span>Rows {(pg * PAGE + 1).toLocaleString()}–{Math.min(order.length, pg * PAGE + PAGE).toLocaleString()} of {order.length.toLocaleString()}</span>
        <button disabled={pg >= pages - 1} onClick={(e) => { e.stopPropagation(); setPage(pg + 1) }}>›</button>
        <span className="fine">Bold red: S above F (waiting would have cost more) · the solver evaluates every row; page 07’s “average S” is only a summary of this column.</span>
      </div>
    </Card>
  )

  // One real row per scenario (the first path of each in the notebook's matrix) and the selected month over all 2,000.
  const firstOf = SCEN.map((_, j) => B.labels.findIndex((l) => l === j))
  const sAll = [...colAll].sort((a, b) => a - b), meanAll = colAll.reduce((a, v) => a + v, 0) / colAll.length
  const aboveAll = colAll.filter((v) => v > F).length / colAll.length
  const sampleCard = (
    <Card key="sample" {...views.card('sample')} title="Step 3 · What enters the optimization: the S matrix (an example)"
      sub={`Each row is one possible year; each column is one delivery month. One row from each scenario is shown, out of ${N} (${per} per scenario). Click a month to compare F with all ${N} values of S for it.`}>
      <div className="fs-def">
        <div><span className="cellchip c-input">F</span> <b>Price we can lock in today</b> for that delivery month (one number)</div>
        <div><span className="cellchip c-input">S</span> <b>Possible market price we would pay later</b> if we wait ({N} numbers per month)</div>
      </div>
      <div className="hscroll">
        <table className="sheet smatrix">
          <thead>
            <tr><th>Row</th>{rm.months.map((x, i) => <th key={x.month} className={i === mi ? 'on' : ''} onClick={(e) => { e.stopPropagation(); setMi(i) }}>{monthLabel(x.month)}</th>)}</tr>
            <tr className="frow"><td>F · lock in today</td>{rm.months.map((x, i) => <td key={x.month} className={`c-input${i === mi ? ' on' : ''}`} onClick={(e) => { e.stopPropagation(); setMi(i) }}>{usd(x.new_hedge_price)}</td>)}</tr>
          </thead>
          <tbody>
            {firstOf.map((p) => (
              <tr key={p}>
                <td><span className="dot" style={{ background: color(SCEN[B.labels[p]]) }} />{SCEN[B.labels[p]]} · simulation {(p + 1).toLocaleString()}</td>
                {X.S[p].map((v, i) => <td key={i} className={`${i === mi ? 'on' : ''}${v > rm.months[i].new_hedge_price ? ' hi' : ' lo'}`} onClick={(e) => { e.stopPropagation(); setMi(i) }}>{usd(v)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mstats">
        <div className="mstat-h">{monthLong(m.month)} · all {N}</div>
        <div><span>Lock in today (F)</span><b>{usd(F)}</b></div>
        <div><span>Average S</span><b>{usd(meanAll)}</b></div>
        <div><span>Range of S</span><b>{usd(sAll[0])} – {usd(sAll.at(-1))}</b></div>
        <div><span>Locking in is cheaper in</span><b className="good">{pct(aboveAll)} <small>of {N} futures</small></b></div>
      </div>
      <p className="fine-print sub" style={{ margin: '4px 0 0' }}>Bold red: S above F (waiting would have cost more). The solver evaluates all {N} rows, not just these four.</p>
    </Card>
  )
  const cards = { conds: condCard, hist: histCard, paths: pathsCard, sample: sampleCard, matrix: matrixCard }
  const fold = (open, setOpen, title, note, body) => (
    <details className="fold" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary><b>{title}</b><span>{note}</span></summary>
      {open && <div className="fold-body">{body}</div>}
    </details>
  )
  const bull12 = end('Bull'), bear12 = end('Bear')
  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook Section 6</span>}
        lede="We do not know what diesel will cost. So one hedging decision is tested against 2,000 possible futures, built in three steps."
        right={<span className="pill">Next 12 months · {monthLabel(rm.months[0].month)} – {monthLabel(rm.months.at(-1).month)}</span>} />
      {focus ? <div className="grid fill">{cards[focus]}</div> : (<>
        <div className="grid fill setup-top">{condCard}{pathsCard}</div>
        <div className="grid natural">{sampleCard}</div>
        <div className="fold-row">{fold(fullOpen, setFullOpen, `Full simulated price matrix · all ${N} futures × ${rm.months.length} months`, 'every row the solver reads',
          <div className="grid natural fold-matrix">{matrixCard}</div>)}
        {fold(histOpen, setHistOpen, 'Where Bear and Bull come from', `${past.ratios.length} past high-price months`,
          <div className="grid natural fold-hist">{histCard}</div>)}</div>
      </>)}
      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> We do not know what diesel will cost, so one hedging decision is evaluated against {N} possible futures: four market conditions ({monthLabel(rm.months.at(-1).month)} from {usd(bear12)} in a Bear market to {usd(bull12)} in a Bull market) with {per} paths each. For {monthLong(m.month)}, locking in at {usd(F)} is cheaper than waiting in {pct(colAll.filter((v) => v > F).length / colAll.length)} of them. These prices are the S column the solver reads on the next page.
      </Takeaway>
    </>
  )
}
