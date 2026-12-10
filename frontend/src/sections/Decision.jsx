import Chart from '../components/Chart'
import { Card, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, SCENARIO, INK } from '../theme'
import { pct, monthLabel } from '../format'
import { SCEN, SCEN_KEY, fmtM, planAt, stops, stopIndex, perfectInfo, totals } from '../riskModel'
import { usePageViews } from '../components/Filters'

// 05 · Decision. The hedging choice laid out like a decision tree from class: a decision now (how much to
// lock in), then chance (which scenario happens, 25% each), then the payoff (the 12-month bill).
// Flipping the tree gives the two bounds: if you knew Bull was coming you would lock in the maximum, if you
// knew Bear was coming you would add as little as possible. Every plan the notebook solved sits between
// them; the chart shows what each mistake costs along that line, and the strip's one slider picks the plan.
// overpay = the plan's average bill in a scenario minus the best plan's had you known it (today.best_if_known).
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

export default function Decision({ data, section, total, next, onNext, model, setModel, strip, setContext }) {
  const rm = data.risk_model
  const s = rm.settings
  const list = stops(rm)
  const i = stopIndex(list, model)
  const st = list[i], bear = list[0], bull = list.at(-1), bal = list.find((x) => x.balanced)
  const g = planAt(rm, { ...model, band: false }) || st.g
  const none = rm.today.benchmarks['No new hedges']
  const perfect = perfectInfo(rm)
  const existing = totals(rm, rm.months.map((m) => m.hedged / m.expected)).coverage
  const pick = (k) => setModel({ ...model, dial: list[k].dial, regret: list[k].regret, band: false })

  const branches = [
    { key: 'bear', label: `Bear plan · lock in ${pct(bear.coverage)}`, ...bear },
    { key: 'mine', label: `Your plan · ${pct(st.coverage)}${st.balanced ? ' (balanced)' : ''}`, ...st },
    { key: 'bull', label: `Bull plan · lock in ${pct(bull.coverage)}`, ...bull },
  ]
  branches.perfect = perfect
  const mine = i === 0 ? 'bear' : i === list.length - 1 ? 'bull' : 'mine'
  const shown = mine === 'mine' ? branches : branches.filter((b) => b.key !== 'mine')

  const x = list.map((p) => p.coverage)
  const lineFor = (n) => ({ x, y: list.map((p) => p.by[n] / 1e6), customdata: list.map((p) => p.i), type: 'scatter', mode: 'lines+markers', name: `If ${n} happens`,
    line: { color: col(n), width: n === 'Flat' ? 1.5 : 2.5 }, marker: { size: 6, color: col(n) }, hovertemplate: `If ${n} happens: overpay $%{y:.1f}M<extra></extra>` })
  const traces = [
    lineFor('Flat'), lineFor('Bear'), lineFor('Bull'),
    { x, y: list.map((p) => p.worst / 1e6), customdata: list.map((p) => p.i), type: 'scatter', mode: 'lines', name: 'Worst mistake', line: { color: INK.text, width: 1.5, dash: 'dot' },
      hovertemplate: 'Worst mistake: $%{y:.1f}M<extra></extra>' },
    { x: [bal.coverage], y: [bal.worst / 1e6], customdata: [bal.i], type: 'scatter', mode: 'markers', name: 'Balanced', marker: { symbol: 'star', size: 14, color: INK.text },
      hovertemplate: `Balanced: worst mistake $%{y:.1f}M at ${pct(bal.coverage)}<extra></extra>` },
  ]
  const top = Math.max(...list.map((p) => p.worst)) / 1e6

  const views = usePageViews({ setContext, page: 'decision', names: { line: 'Between the Bear plan and the Bull plan', tree: 'The decision as a tree' } })
  const focus = views.focus
  const cards = {
    line: (
      <Card key="line" {...views.card('line')} title="Between the Bear plan and the Bull plan: what each mistake costs"
        sub="Each dot is a plan the notebook solved · overpay = its average 12-month bill minus the best plan had you known that scenario · click a dot to pick it">
        <Legend items={[{ label: 'If Bear happens (locked in too much)', color: col('Bear') }, { label: 'If Bull happens (locked in too little)', color: col('Bull') },
          { label: 'If Flat happens', color: col('Flat') }, { label: 'Worst mistake', color: INK.text, dash: true }]} />
        <Chart fill min={180} data={traces} onSelect={(pt) => { const k = pt?.customdata; if (Number.isInteger(k)) pick(k) }}
          layout={{ hovermode: 'x unified', showlegend: false, margin: { t: 22 },
            xaxis: { tickformat: '.0%', title: { text: 'Share of the next 12 months locked in', font: { size: 10 }, standoff: 4 }, range: [bear.coverage - 0.02, bull.coverage + 0.02] },
            yaxis: { tickprefix: '$', ticksuffix: 'M', range: [0, top * 1.12] },
            shapes: [{ type: 'line', x0: st.coverage, x1: st.coverage, yref: 'paper', y0: 0, y1: 1, line: { color: POLICY.risk.color, width: 2 } }],
            annotations: [
              { x: st.coverage, yref: 'paper', y: 1, text: `<b>Your plan ${pct(st.coverage)}</b>`, showarrow: false, yanchor: 'bottom', font: { size: 11, color: POLICY.risk.color } },
              { x: bear.coverage, yref: 'paper', y: 1, text: '← Bear plan', showarrow: false, xanchor: 'left', yanchor: 'bottom', font: { size: 10 } },
              { x: bull.coverage, yref: 'paper', y: 1, text: 'Bull plan →', showarrow: false, xanchor: 'right', yanchor: 'bottom', font: { size: 10 } },
            ] }} />
        <div className="sub fine-print" style={{ margin: 0 }}>Hedge price never costs a mistake: new hedges are priced at it, so every plan pays the same there. Starts from {pct(existing)} already held.</div>
      </Card>
    ),
    tree: (
      <Card key="tree" {...views.card('tree')} title="The decision as a tree"
        sub="Square = your choice now · circle = chance (each scenario 25%) · right = average 12-month bill and what it overpays against knowing">
        <div style={{ flex: "1 1 0", minHeight: 200, position: "relative" }}><Tree rm={rm} branches={Object.assign(shown, { perfect })} mine={mine} /></div>
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook numbers</span>}
        lede="We never know if Bear or Bull is coming. Pick where to land between their two plans; the rest of the pages follow this choice."
        right={<span className="pill">Next {s.horizon_months} months · {monthLabel(rm.months[0].month)} – {monthLabel(rm.months.at(-1).month)}</span>} />
      {strip}
      <div className="kpis">
        <Kpi label="Your plan locks in" value={pct(st.coverage)} foot={`of the next ${s.horizon_months} months · ${pct(existing)} held today`} color={POLICY.risk.color} highlight />
        <Kpi label="Worst mistake" value={fmtM(st.worst)} foot={`if ${st.worstOf} happens · balanced: ${fmtM(bal.worst)}`} />
        <Kpi label="Average bill" value={fmtM(g.expected, 0)} foot={`vs ${fmtM(none.expected, 0)} with no new hedges`} />
        <Kpi label="Bad-year bill" value={fmtM(g.cvar, 0)} foot={`vs ${fmtM(none.cvar, 0)} with no new hedges`} />
        <Kpi label="A perfect forecast is worth" value={fmtM(g.expected - perfect)} foot="at most, against your plan" />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1.25fr) minmax(0,1fr)' }}>{cards.line}{cards.tree}</div>
      )}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> Locking in {pct(st.coverage)} means the worst mistake is {fmtM(st.worst)}, if {st.worstOf} happens. The Bear plan ({pct(bear.coverage)}) risks {fmtM(bear.worst)} if Bull comes; the Bull plan ({pct(bull.coverage)}) risks {fmtM(bull.worst)} if Bear comes. The balanced plan, {pct(bal.coverage)}, keeps the worst mistake to {fmtM(bal.worst)}.
      </Takeaway>
    </>
  )
}
