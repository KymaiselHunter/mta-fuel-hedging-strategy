import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, SectionHead, Takeaway } from '../components/ui'
import { POLICY, SCENARIO, INK, rgba } from '../theme'
import { pct, monthLabel, toDate } from '../format'
import { SCEN, SCEN_KEY, fmtM, planAt, stops, stopIndex, perfectInfo, totals } from '../riskModel'
import { usePageViews } from '../components/Filters'

// 05 · Decision. We never know which scenario is coming, so each one is asked which plans it can live with.
// Left: each scenario's price over the plan months, best case to worst case. Right: for each scenario, every
// solved plan whose average bill there is at most the chosen amount above the best plan had you known that
// scenario (today.best_if_known), drawn as a vertical line; the corridor is where all shown scenarios agree.
// Tightening the amount until the corridor is a single plan gives the minimax-regret ("balanced") plan.
// A Tree view lays the same choice out as a decision tree (decision, chance at 25% each, payoff).
const col = (n) => SCENARIO[SCEN_KEY[n]].color

function Tree({ rm, branches, mine }) {
  const W = 540, rowH = 21, gap = 14
  const p = rm.settings.weights
  let y = 22
  const rows = branches.map((b) => {
    const ys = SCEN.map((_, k) => y + k * rowH)
    const r = { ...b, ys, mid: (ys[0] + ys.at(-1)) / 2 }
    y += SCEN.length * rowH + gap
    return r
  })
  const fy = y + 4
  const dy = (rows[0].mid + fy) / 2
  const H = fy + 24
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style={{ position: 'absolute', inset: 0, display: 'block', fontFamily: 'inherit' }}>
      <text x={4} y={11} fontSize={10} fill={INK.faint}>DECIDE NOW</text>
      <text x={236} y={11} fontSize={10} fill={INK.faint}>CHANCE</text>
      <text x={W - 4} y={11} fontSize={10} fill={INK.faint} textAnchor="end">AVG BILL · OVERPAY</text>
      {rows.map((r) => {
        const on = r.key === mine
        const stroke = on ? POLICY.risk.color : INK.line
        return (
          <g key={r.key}>
            <path d={`M26 ${dy} H40 V${r.mid} H232`} fill="none" stroke={stroke} strokeWidth={on ? 2.5 : 1.2} />
            <text x={46} y={r.mid - 6} fontSize={12} fontWeight={on ? 700 : 500} fill={INK.text}>{r.label}</text>
            <text x={46} y={r.mid + 13} fontSize={10.5} fill={on ? POLICY.risk.color : INK.muted}>avg {fmtM(r.g.expected)} · worst mistake {fmtM(r.worst)}</text>
            <circle cx={240} cy={r.mid} r={7} fill={on ? POLICY.risk.color : INK.card} stroke={stroke} strokeWidth={1.5} />
            {SCEN.map((n, k) => {
              const o = r.by[n], bad = n === r.worstOf && o > 0.5e6
              return (
                <g key={n}>
                  <path d={`M247 ${r.mid} H256 V${r.ys[k]} H276`} fill="none" stroke={INK.line} strokeWidth={1} />
                  <circle cx={279} cy={r.ys[k]} r={3} fill={col(n)} />
                  <text x={286} y={r.ys[k] + 4} fontSize={11} fill={INK.text}>{n} <tspan fill={INK.faint}>{Math.round(p[n] * 100)}%</tspan></text>
                  <text x={W - 62} y={r.ys[k] + 4} fontSize={11} textAnchor="end" fill={INK.text}>{fmtM(r.g.by_scenario[n].expected)}</text>
                  <text x={W - 4} y={r.ys[k] + 4} fontSize={10.5} textAnchor="end" fontWeight={bad ? 700 : 400} fill={bad ? col(n) : INK.faint}>{o < 0.05e6 ? '—' : `+${fmtM(o)}`}</text>
                </g>
              )
            })}
          </g>
        )
      })}
      <path d={`M26 ${dy} H40 V${fy} H232`} fill="none" stroke={INK.faint} strokeWidth={1.2} strokeDasharray="4 3" />
      <text x={46} y={fy - 5} fontSize={12} fill={INK.text}>Wait for a perfect forecast</text>
      <text x={46} y={fy + 13} fontSize={10.5} fill={INK.muted}>avg {fmtM(branches.perfect)}</text>
      <circle cx={240} cy={fy} r={7} fill={INK.card} stroke={INK.faint} strokeWidth={1.5} strokeDasharray="2 2" />
      <text x={256} y={fy + 4} fontSize={11} fill={INK.muted}>then pick that scenario’s best plan</text>
      <rect x={4} y={dy - 11} width={22} height={22} rx={3} fill={POLICY.risk.color} />
    </svg>
  )
}

// Which plans each scenario accepts at a tolerance: every solved plan whose average bill in that scenario is at
// most `tol` above the best plan had you known it. The safe corridor is where all chosen scenarios agree.
function accepted(list, n, tol) {
  const ok = list.filter((p) => p.by[n] <= tol + 1)
  return ok.length ? { lo: Math.min(...ok.map((p) => p.coverage)), hi: Math.max(...ok.map((p) => p.coverage)), plans: ok } : null
}

export default function Decision({ data, section, total, next, onNext, model, setModel, strip, setContext }) {
  const rm = data.risk_model
  const s = rm.settings
  const sc = rm.scenarios
  const list = stops(rm)
  const i = stopIndex(list, model)
  const st = list[i], bear = list[0], bull = list.at(-1), bal = list.find((x) => x.balanced)
  const g = planAt(rm, { ...model, band: false }) || st.g
  const none = rm.today.benchmarks['No new hedges']
  const perfect = perfectInfo(rm)
  const existing = totals(rm, rm.months.map((m) => m.hedged / m.expected)).coverage
  const pick = (k) => setModel({ ...model, dial: list[k].dial, regret: list[k].regret, band: false })

  const [shown, setShown] = useState(SCEN)
  const [mode, setMode] = useState('pct')
  const minTol = Math.ceil(bal.worst / 1e5) / 10 // $M, one decimal, the tightest tolerance that still has a corridor
  const [tolM, setTolM] = useState(Math.max(15, minTol))
  const tol = tolM * 1e6
  const sel = SCEN.filter((n) => shown.includes(n))
  const toggle = (n) => setShown(shown.includes(n) ? (shown.length > 1 ? shown.filter((x) => x !== n) : shown) : [...shown, n])
  const ranges = Object.fromEntries(sel.map((n) => [n, accepted(list, n, tol)]))
  const okAll = sel.every((n) => ranges[n])
  const cLo = okAll ? Math.max(...sel.map((n) => ranges[n].lo)) : null, cHi = okAll ? Math.min(...sel.map((n) => ranges[n].hi)) : null
  const corridor = okAll && cLo <= cHi + 1e-9 ? [cLo, cHi] : null
  const inside = corridor && st.coverage >= corridor[0] - 1e-9 && st.coverage <= corridor[1] + 1e-9
  const inCorr = corridor ? list.filter((p) => p.coverage >= corridor[0] - 1e-9 && p.coverage <= corridor[1] + 1e-9) : []
  const middle = inCorr.length ? inCorr.reduce((b, p) => (Math.abs(p.coverage - (corridor[0] + corridor[1]) / 2) < Math.abs(b.coverage - (corridor[0] + corridor[1]) / 2) ? p : b)) : null

  // Left: each scenario's price over the plan months, best case (5th percentile) to worst case (95th) shaded.
  const idx = rm.months.map((m) => sc.months.indexOf(m.month)).filter((k) => k >= 0)
  const px = idx.map((k) => toDate(sc.months[k]))
  const priceTraces = []
  sel.forEach((n) => {
    const lo = idx.map((k) => sc.p05[n][k]), hi = idx.map((k) => sc.p95[n][k]), c = idx.map((k) => sc.centres[n][k])
    priceTraces.push({ x: [...px, ...[...px].reverse()], y: [...hi, ...[...lo].reverse()], type: 'scatter', fill: 'toself', fillcolor: rgba(col(n), 0.12), line: { width: 0 }, hoverinfo: 'skip', name: `${n} range` })
    priceTraces.push({ x: px, y: hi, type: 'scatter', mode: 'lines', line: { color: col(n), width: 1, dash: 'dot' }, name: `${n} worst case`, hovertemplate: `${n} worst case %{y:$.2f}<extra></extra>` })
    priceTraces.push({ x: px, y: lo, type: 'scatter', mode: 'lines', line: { color: col(n), width: 1, dash: 'dot' }, name: `${n} best case`, hovertemplate: `${n} best case %{y:$.2f}<extra></extra>` })
    priceTraces.push({ x: px, y: c, type: 'scatter', mode: 'lines', line: { color: col(n), width: 2.5 }, name: n, hovertemplate: `${n} %{y:$.2f}<extra></extra>` })
  })

  // Right: the hedge level (or bill) each scenario accepts, as vertical lines, with the corridor shaded across.
  const xs = sel
  const rangeTraces = []
  if (mode === 'pct') {
    sel.forEach((n) => {
      const r = ranges[n]
      if (!r) return
      rangeTraces.push({ x: [n, n], y: [r.lo, r.hi], type: 'scatter', mode: 'lines+markers+text', line: { color: col(n), width: 9 }, marker: { size: 13, color: col(n), line: { color: INK.card, width: 2 } },
        text: [pct(r.lo), pct(r.hi)], textposition: ['bottom center', 'top center'], textfont: { size: 11, color: col(n) }, cliponaxis: false, name: n,
        hovertemplate: `${n} accepts ${pct(r.lo)}–${pct(r.hi)}<extra></extra>` })
    })
  } else {
    sel.forEach((n) => {
      const r = ranges[n]
      if (!r) return
      const bills = r.plans.map((p) => p.g.by_scenario[n].expected / 1e6)
      const best = rm.today.best_if_known[n].expected / 1e6
      rangeTraces.push({ x: [n, n], y: [Math.min(...bills), Math.max(...bills)], type: 'scatter', mode: 'lines+markers', line: { color: col(n), width: 9 }, marker: { size: 13, color: col(n), line: { color: INK.card, width: 2 } }, name: n,
        hovertemplate: `${n}: $%{y:.1f}M<extra></extra>` })
      rangeTraces.push({ x: [n], y: [best], type: 'scatter', mode: 'markers+text', marker: { symbol: 'diamond', size: 10, color: INK.text }, text: [`best if known $${best.toFixed(1)}M`], textposition: 'middle right', textfont: { size: 10 }, cliponaxis: false, name: 'best', hovertemplate: `best if ${n} known $%{y:.1f}M<extra></extra>` })
    })
    rangeTraces.push({ x: sel, y: sel.map((n) => st.g.by_scenario[n].expected / 1e6), type: 'scatter', mode: 'markers', marker: { symbol: 'line-ew-open', size: 34, line: { width: 3, color: POLICY.risk.color } }, name: 'Your plan', hovertemplate: 'Your plan $%{y:.1f}M<extra></extra>' })
  }

  const views = usePageViews({ setContext, page: 'decision', names: { prices: 'Price scenarios: best and worst case', range: 'How much each scenario says to hedge' } })
  const focus = views.focus
  const stop = (el) => <span onClick={(e) => e.stopPropagation()}>{el}</span>
  const filter = (
    <div className="scen-filter">
      {SCEN.map((n) => (
        <button key={n} className={shown.includes(n) ? 'on' : ''} style={{ '--c': col(n) }} onClick={(e) => { e.stopPropagation(); toggle(n) }} aria-pressed={shown.includes(n)}>{n}</button>
      ))}
    </div>
  )
  const cards = {
    prices: (
      <Card key="prices" {...views.card('prices')} title="1 · Price: best case to worst case"
        sub={`Next ${s.horizon_months} months · solid: the scenario · dotted: its best case (cheapest 1 in 20 paths) and worst case (dearest 1 in 20) · click a name to hide or show it`}
        right={stop(filter)}>
        <Chart fill min={170} data={priceTraces} layout={{ hovermode: 'x unified', showlegend: false, yaxis: { tickprefix: '$', tickformat: '.2f' }, xaxis: { tickformat: '%b ’%y' } }} />
      </Card>
    ),
    range: (
      <Card key="range" {...views.card('range')} title={mode === 'pct' ? '2 · How much each scenario says to hedge' : mode === 'bill' ? '2 · What each scenario’s accepted plans cost' : 'The decision as a tree'}
        sub={mode === 'tree' ? 'Square = your choice now · circle = chance (each scenario 25%) · right = average 12-month bill and what it overpays against knowing'
          : `Each line: every plan that costs at most ${fmtM(tol)} more than the best plan had you known that scenario${mode === 'pct' ? ' · shaded: the corridor where all shown scenarios agree' : ' · diamond: best if known · purple: your plan'}`}
        right={stop(<Chips value={mode} onChange={setMode} options={[{ value: 'pct', label: '% hedged' }, { value: 'bill', label: '$ bill' }, { value: 'tree', label: 'Tree' }]} />)}>
        {mode === 'tree' ? (
          <div style={{ flex: '1 1 0', minHeight: 200, position: 'relative' }}><Tree rm={rm} branches={Object.assign([
            { key: 'bear', label: `Bear plan · lock in ${pct(bear.coverage)}`, ...bear },
            ...(i > 0 && i < list.length - 1 ? [{ key: 'mine', label: `Your plan · ${pct(st.coverage)}${st.balanced ? ' (balanced)' : ''}`, ...st }] : []),
            { key: 'bull', label: `Bull plan · lock in ${pct(bull.coverage)}`, ...bull },
          ], { perfect })} mine={i === 0 ? 'bear' : i === list.length - 1 ? 'bull' : 'mine'} /></div>
        ) : (<>
          <div className="tol-row">
            <span>Extra cost you’ll accept in any scenario</span>
            <input type="range" min={minTol} max={60} step={0.5} value={tolM} onChange={(e) => setTolM(+e.target.value)} aria-label="Extra cost you will accept in any scenario" style={{ accentColor: POLICY.risk.color }} />
            <b>{fmtM(tol)}</b>
            {middle && !inside && <button className="tol-go" onClick={() => pick(middle.i)}>Move my plan into the corridor</button>}
          </div>
          <Chart fill min={150} data={rangeTraces} layout={{ hovermode: 'closest', showlegend: false, margin: { t: 22, r: mode === 'bill' ? 120 : 16 },
            xaxis: { type: 'category', categoryarray: xs, tickfont: { size: 12 } },
            yaxis: mode === 'pct' ? { tickformat: '.0%', range: [bear.coverage - 0.06, bull.coverage + 0.06] } : { tickprefix: '$', ticksuffix: 'M' },
            shapes: mode === 'pct' ? [
              ...(corridor ? [{ type: 'rect', xref: 'paper', x0: 0, x1: 1, y0: corridor[0] - 0.004, y1: corridor[1] + 0.004, fillcolor: INK.highlight, line: { width: 0 }, layer: 'below' }] : []),
              { type: 'line', xref: 'paper', x0: 0, x1: 1, y0: st.coverage, y1: st.coverage, line: { color: POLICY.risk.color, width: 2, dash: 'dash' } },
            ] : [],
            annotations: mode === 'pct' ? [
              { xref: 'paper', x: 0.5, y: st.coverage, text: `<b>Your plan ${pct(st.coverage)}</b>`, showarrow: false, xanchor: 'center', yanchor: 'bottom', font: { size: 11, color: POLICY.risk.color } },
              ...(corridor ? [] : [{ xref: 'paper', yref: 'paper', x: 0.5, y: 1, text: 'No plan works for every scenario at this amount: raise it', showarrow: false, yanchor: 'bottom', font: { size: 11, color: INK.text } }]),
            ] : [] }} />
        </>)}
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook numbers</span>}
        lede="We never know which scenario is coming. Each one says how much to hedge; the plan should sit where they all agree."
        right={<span className="pill">Next {s.horizon_months} months · {monthLabel(rm.months[0].month)} – {monthLabel(rm.months.at(-1).month)}</span>} />
      {strip}
      <div className="kpis">
        <Kpi label="Safe corridor" value={corridor ? `${pct(corridor[0])}–${pct(corridor[1])}` : 'none'} foot={`every shown scenario within ${fmtM(tol)}`} color={POLICY.risk.color} highlight />
        <Kpi label="Your plan locks in" value={pct(st.coverage)} foot={corridor ? (inside ? 'inside the corridor' : 'outside the corridor') : `${pct(existing)} held today`} />
        <Kpi label="Worst mistake" value={fmtM(st.worst)} foot={`if ${st.worstOf} happens · smallest possible: ${fmtM(bal.worst)}`} />
        <Kpi label="Average bill" value={fmtM(g.expected, 0)} foot={`vs ${fmtM(none.expected, 0)} with no new hedges`} />
        <Kpi label="A perfect forecast is worth" value={fmtM(g.expected - perfect)} foot="at most, against your plan" />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>{cards.prices}{cards.range}</div>
      )}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> {corridor
          ? <>Accepting up to {fmtM(tol)} extra in any scenario, the scenarios agree on locking in {pct(corridor[0])}–{pct(corridor[1])}. Your plan, {pct(st.coverage)}, is {inside ? 'inside' : 'outside'} that corridor.</>
          : <>At {fmtM(tol)} no single plan satisfies every shown scenario; Bull wants more hedged than Bear will accept.</>}{' '}
        The corridor shrinks to one plan, {pct(bal.coverage)}, at {fmtM(bal.worst)}: the smallest worst mistake possible.
      </Takeaway>
    </>
  )
}
