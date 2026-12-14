import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Kpi, Legend, SectionHead, Takeaway, Chips } from '../components/ui'
import { PrefStrip } from '../components/PrefPanel'
import { INK, BAD, GOOD, SCENARIO, rgba } from '../theme'
import { pct, mgal, monthLabel } from '../format'
import { fmtM, SCEN, SCEN_KEY } from '../riskModel'
import { planFor, prefLabel, prefTech, REF_LAMBDAS, LAMBDAS, regretOpt, DEFAULT_PREF } from '../riskPrefs'
import { usePageViews } from '../components/Filters'

// 08 · Risk-aware result: the consequences of the decision made on 07, kept in two clearly separate parts.
//   Future simulation: the selected plan against the alternatives on the same 2,000 simulated futures
//     (notebook Part 5: dial_grid + benchmarks), every comparison at the user's own regret setting.
//   Historical performance: the same decision method replayed on MTA's 2021-26 delivery months, one month at a
//     time with only what was known at each decision report (notebook Part 6: backtest_grid).
// All numbers are notebook output; nothing is re-solved here.
const near = (a, b) => Math.abs(a - b) < 1e-6
const signM = (v, d = 1) => `${v >= 0 ? '+' : '−'}${fmtM(Math.abs(v), d)}`
// A cost difference in words: negative = the plan is cheaper.
const delta = (v, d = 1) => (Math.abs(v) < 5e4 ? 'no change' : v < 0 ? `saves ${fmtM(-v, d)}` : `costs ${fmtM(v, d)} more`)
const SHADE = { 0: '#a78bfa', 0.5: '#7c3aed', 1: '#4c1d95' }
const YOU = '#FCCC0A'

export default function RiskResult({ data, section, total, next, onNext, setContext, pref: prefIn, setPref }) {
  const rm = data.risk_model, T = rm.tracks, P = rm.margin.past
  const pref = prefIn || DEFAULT_PREF
  const [allOpen, setAllOpen] = useState(false)
  const [histOpen, setHistOpen] = useState(false)
  const [base, setBase] = useState('none')
  const views = usePageViews({ setContext, page: 'riskresult', label: `vs ${base === 'none' ? 'existing hedges only' : 'MTA’s usual approach'} · ${prefTech(pref)}`, extra: [base, pref.dial, pref.regret],
    names: { table: 'Compare all plans', hero: 'What are we gaining, and what are we giving up?', compact: 'Your plan vs the baseline', trade: 'What are we gaining, and what are we giving up?', curve: 'How risk preference changes the recommended hedge', years: 'Saved vs MTA each year', running: 'Running total vs MTA', how: 'How the replay differs' } })
  const focus = views.focus
  const stop = (el) => <span onClick={(e) => e.stopPropagation()}>{el}</span>

  const Q = rm.months.reduce((a, m) => a + m.expected, 0), H = rm.months.reduce((a, m) => a + m.hedged, 0)
  const sum = (x) => x.reduce((a, v) => a + v, 0)
  const regretName = regretOpt(pref.regret).label.toLowerCase()
  // ---------- Future: every plan on the same 2,000 futures ----------
  const optRow = (d, label, you = false) => {
    const g = planFor(rm, { dial: d, regret: pref.regret })
    const add = sum(g.x)
    return { label, tech: `λ ${d} · regret ${pref.regret}`, you, dial: d, cov: (H + add) / Q, add, open: Q - H - add, expected: g.expected, cvar: g.cvar, by: g.by_scenario }
  }
  const benchRow = (name, label, tech) => {
    const b = rm.today.benchmarks[name], add = sum(rm.explorer.benchmarks[name].x)
    return { label, tech, cov: (H + add) / Q, add, open: Q - H - add, expected: b.expected, cvar: b.cvar, by: b.by_scenario }
  }
  const mine = optRow(pref.dial, 'Your selected plan', true)
  const none = benchRow('No new hedges', 'Existing hedges only', 'no new hedges')
  const usual = benchRow("MTA's usual buying", 'MTA’s usual purchasing approach', '~4% per report, stop near 49%')
  const refs = REF_LAMBDAS.map((r) => ({ ...optRow(r.value, `${r.label} optimization`), same: near(r.value, pref.dial) }))
  const table = [mine, none, usual, ...refs.filter((r) => !r.same)]
  const baseRow = base === 'none' ? none : usual

  const tableCard = (
    <Card key="table" {...views.card('table')} title="All plans on the same 2,000 simulated futures, next 12 months"
      sub={`Average cost in each market condition = the plan’s average bill over that scenario’s 500 futures · optimizations shown at your regret setting (${regretName}) so only the risk preference changes`}>
      <div className="hscroll">
        <table className="t cmp">
          <thead>
            <tr><th>Plan</th><th>Hedged</th><th>Additional gallons</th><th>Exposure per $1/gal</th><th>Expected annual cost</th><th>Worst-5% average</th>
              {SCEN.map((n) => <th key={n} style={{ color: SCENARIO[SCEN_KEY[n]].color }}>{n === 'Hedge price' ? 'Hedge-price market' : `${n} market`}</th>)}</tr>
          </thead>
          <tbody>
            {table.map((r) => (
              <tr key={r.label} className={r.you ? 'you' : r.same ? 'same' : ''}>
                <td><b>{r.label}</b><span className="fine">{r.tech}</span></td>
                <td>{pct(r.cov)}</td>
                <td>{mgal(r.add)}</td>
                <td>{fmtM(r.open)}</td>
                <td>{fmtM(r.expected)}</td>
                <td>{fmtM(r.cvar)}</td>
                {SCEN.map((n) => <td key={n}>{fmtM(r.by[n].expected)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )

  const L = LAMBDAS.map((o) => optRow(o.value, o.short.replace(' ', '<br>')))
  const youX = L.find((r) => near(r.dial, pref.dial)).label
  const curveCard = (
    <Card key="curve" {...views.card('curve')} title="How risk preference changes the recommended hedge"
      sub={`Each point: the notebook’s solved plan at that risk preference, regret ${regretName} · label = share hedged · yellow: your plan`}>
      <Legend items={[{ label: 'Expected annual cost', color: INK.muted }, { label: 'Bad-year bill (worst 5%)', color: BAD }, { label: 'Your plan', color: YOU, box: true }]} />
      <Chart fill min={120} data={[
        { x: L.map((r) => r.label), y: L.map((r) => r.expected / 1e6), type: 'scatter', mode: 'lines+markers+text', line: { color: INK.muted, width: 2 }, text: L.map((r) => pct(r.cov)), textposition: 'bottom center', textfont: { size: 11, color: INK.text }, hovertemplate: 'expected %{y:$,.1f}M<extra></extra>' },
        { x: L.map((r) => r.label), y: L.map((r) => r.cvar / 1e6), type: 'scatter', mode: 'lines+markers', line: { color: BAD, width: 2 }, hovertemplate: 'bad year %{y:$,.1f}M<extra></extra>' },
        { x: [youX, youX], y: [mine.expected / 1e6, mine.cvar / 1e6], type: 'scatter', mode: 'markers', marker: { color: YOU, size: 14, line: { color: INK.text, width: 1.5 } }, hoverinfo: 'skip' },
      ]} layout={{ hovermode: 'x unified', margin: { t: 8, b: 40 }, xaxis: { type: 'category', tickfont: { size: 11.5 }, tickangle: 0 }, yaxis: { tickprefix: '$', ticksuffix: 'M' } }} />
    </Card>
  )

  // ---------- History: the same method replayed on MTA's past months ----------
  const years = [...new Set(P.months.map((m) => m.slice(0, 4)))]
  const bt = (d) => rm.backtest_grid.find((g) => near(g.dial, d) && near(g.regret, pref.regret))
  const savedOf = (d) => bt(d).cost.map((c, i) => (P.cost_reported[i] - c) * P.gallons[i])
  const byYear = (sv) => years.map((y) => P.months.reduce((s, m, i) => s + (m.startsWith(y) ? sv[i] : 0), 0))
  const cum = (sv) => sv.reduce((a, v) => { a.push((a.at(-1) || 0) + v); return a }, [])
  const hist = [
    ...REF_LAMBDAS.map((r) => ({ label: r.label, d: r.value, color: SHADE[r.value], you: near(r.value, pref.dial) })),
    ...(REF_LAMBDAS.some((r) => near(r.value, pref.dial)) ? [] : [{ label: 'Your plan', d: pref.dial, color: YOU, you: true }]),
  ].map((h) => ({ ...h, saved: savedOf(h.d), bt: bt(h.d) }))
  const refs2 = [{ m: 'Flat 50%', label: 'Flat 50%', color: INK.muted, dash: 'dash' }, { m: 'Unhedged', label: 'Unhedged', color: INK.faint, dash: 'dot' }]
  const xm = P.months.map((m) => `${m}-01`)
  const myHist = { saved: savedOf(pref.dial), bt: bt(pref.dial) }
  const yearsCard = (
    <Card key="years" {...views.card('years')} title="Saved (+) or cost (−) against what MTA actually paid, each year"
      sub={`Each delivery month decided at the MTA report about 12 months before, with only the prices known then · regret ${regretName} · 2026 = Jan–Oct (test year)`}>
      <Legend items={hist.map((h) => ({ label: `${h.label}${h.you ? ' (your plan)' : ''} · ${signM(sum(h.saved))}`, color: h.color, box: true }))} />
      <Chart fill min={140} data={hist.map((h) => ({ x: years.map((y) => (y === '2026' ? '2026 (test)' : y)), y: byYear(h.saved).map((v) => v / 1e6), type: 'bar', name: h.label,
        marker: { color: h.color, line: h.you ? { color: INK.text, width: 2 } : undefined }, hovertemplate: `${h.label} %{y:+$,.1f}M<extra></extra>` }))}
        layout={{ barmode: 'group', hovermode: 'x unified', xaxis: { type: 'category' }, yaxis: { tickprefix: '$', ticksuffix: 'M', zeroline: true, zerolinecolor: INK.text } }} />
    </Card>
  )
  const runningCard = (
    <Card key="running" {...views.card('running')} title="Running total against MTA" sub={`MTA itself = $0 · ${P.months.length} delivery months, ${P.months[0].slice(0, 4)}–${P.months.at(-1).slice(0, 4)}`}>
      <Legend items={[...hist.map((h) => ({ label: h.label, color: h.color })), ...refs2.map((r) => ({ label: `${r.label} ${signM(sum(T.series.A[r.m].saved))}`, color: r.color, dash: true }))]} />
      <Chart fill min={140} data={[
        ...refs2.map((r) => ({ x: xm, y: cum(T.series.A[r.m].saved).map((v) => v / 1e6), type: 'scatter', mode: 'lines', line: { color: r.color, width: 1.5, dash: r.dash }, hovertemplate: `${r.label} %{y:+$,.0f}M<extra></extra>` })),
        ...hist.map((h) => ({ x: xm, y: cum(h.saved).map((v) => v / 1e6), type: 'scatter', mode: 'lines', line: { color: h.color, width: h.you ? 3.5 : 2 }, hovertemplate: `${h.label} %{y:+$,.0f}M<extra></extra>` })),
      ]} layout={{ hovermode: 'x unified', xaxis: { tickformat: '%Y' }, yaxis: { tickprefix: '$', ticksuffix: 'M', zeroline: true, zerolinecolor: INK.text } }} />
    </Card>
  )
  const howCard = (
    <Card key="how" {...views.card('how')} title="Historical replay vs future simulation: not the same calculation">
      <table className="t howtbl">
        <thead><tr><th /><th>Future simulation (this plan)</th><th>Historical replay (this block)</th></tr></thead>
        <tbody>
          <tr><td>Months</td><td>Next 12 months, {monthLabel(rm.months[0].month)} – {monthLabel(rm.months.at(-1).month)}</td><td>{P.months.length} past delivery months, {monthLabel(P.months[0])} – {monthLabel(P.months.at(-1))}</td></tr>
          <tr><td>Solved</td><td>All 12 months together, one portfolio</td><td>One delivery month at a time</td></tr>
          <tr><td>Decided at</td><td>MTA’s November 2026 report</td><td>The MTA report ~12 months before each month, with only prices published before it</td></tr>
          <tr><td>Prices</td><td>2,000 simulated futures</td><td>Scored at the price that actually happened</td></tr>
          <tr><td>Starts from</td><td>Hedges MTA holds today</td><td>Hedges MTA held at that report; new gallons at that report’s hedge price</td></tr>
        </tbody>
      </table>
      <p className="note" style={{ margin: '6px 0 0' }}>2021–24 is validation, 2025 is scored but never used to pick, 2026 is the untouched test year. 2021–26 included two price spikes, which reward locking in more; a falling market would favour average-cost plans.</p>
    </Card>
  )

  const controls = setPref ? <PrefStrip pref={pref} setPref={setPref} F0={rm.months[0].new_hedge_price} /> : null
  const histTotal = sum(myHist.saved)
  const savedIn = (f) => sum(myHist.saved.filter((_, i) => f(P.months[i])))
  const nIn = (f) => P.months.filter(f).length

  // ---------- Headline: the trade-off against a named baseline ----------
  const bull = mine.by.Bull.expected - baseRow.by.Bull.expected, bear = mine.by.Bear.expected - baseRow.by.Bear.expected
  const amt = (v) => `${fmtM(Math.abs(v))} ${v <= 0 ? 'less' : 'more'}`
  const heroCard = (
    <Card key="hero" {...views.card('hero')} className="hero" title="What are we gaining, and what are we giving up?"
      sub={`Your plan (${prefTech(pref)}) compared with ${baseRow.label.toLowerCase()} on the same ${rm.explorer.S.length.toLocaleString()} simulated futures, next 12 months`}
      right={stop(<Chips value={base} onChange={setBase} options={[{ value: 'none', label: 'Existing hedges only' }, { value: 'usual', label: 'MTA’s usual approach' }]} />)}>
      <div className="hero-main">
        <div className={`hero-big ${bull <= 0 ? 'good' : 'bad'}`}><span>If a Bull market comes (prices rise)</span><b>{amt(bull)}</b><em>average over the Bull scenario’s 500 futures</em></div>
        <div className="hero-vs">vs</div>
        <div className={`hero-big ${bear <= 0 ? 'good' : 'bad'}`}><span>If a Bear market comes (prices fall)</span><b>{amt(bear)}</b><em>average over the Bear scenario’s 500 futures</em></div>
      </div>
      <div className="hero-stats">
        <div><span>Hedged, next 12 months</span><b>{pct(baseRow.cov)} → {pct(mine.cov)}</b></div>
        <div><span>Expected annual bill</span><b>{amt(mine.expected - baseRow.expected)}</b><em>{fmtM(baseRow.expected)} → {fmtM(mine.expected)}</em></div>
        <div><span>Average of the most expensive 5% of years</span><b>{amt(mine.cvar - baseRow.cvar)}</b><em>{fmtM(baseRow.cvar)} → {fmtM(mine.cvar)}</em></div>
        <div><span>Left open to the market price</span><b>{mgal(mine.open)} gal</b><em>vs {mgal(baseRow.open)} · each $1/gal move = {fmtM(mine.open)}</em></div>
      </div>
    </Card>
  )
  const compactCard = (
    <Card key="compact" {...views.card('compact')} title={`Your plan vs ${baseRow.label.toLowerCase()}`}
      sub="Average bill within each market condition (500 futures each); expected = average of all 2,000">
      <div className="hscroll">
        <table className="t cmp small">
          <thead><tr><th>Plan</th><th>Hedged</th><th>Expected</th><th>Worst-5% avg</th>{SCEN.map((n) => <th key={n} style={{ color: SCENARIO[SCEN_KEY[n]].color }}>{n === 'Hedge price' ? 'Hedge-price' : n}</th>)}</tr></thead>
          <tbody>
            {[baseRow, mine].map((r) => (
              <tr key={r.label} className={r.you ? 'you' : ''}><td><b>{r.label}</b></td><td>{pct(r.cov)}</td><td>{fmtM(r.expected)}</td><td>{fmtM(r.cvar)}</td>{SCEN.map((n) => <td key={n}>{fmtM(r.by[n].expected)}</td>)}</tr>
            ))}
            <tr className="diff"><td><b>Difference</b></td><td>{mine.cov >= baseRow.cov ? '+' : '−'}{Math.round(Math.abs(mine.cov - baseRow.cov) * 100)} pts</td>
              {[mine.expected - baseRow.expected, mine.cvar - baseRow.cvar, ...SCEN.map((n) => mine.by[n].expected - baseRow.by[n].expected)].map((v, i) => <td key={i} className={Math.abs(v) < 5e4 ? '' : v < 0 ? 'good' : 'bad'}>{Math.abs(v) < 5e4 ? '—' : signM(v)}</td>)}</tr>
          </tbody>
        </table>
      </div>
    </Card>
  )
  const cards = { hero: heroCard, compact: compactCard, table: tableCard, curve: curveCard, years: yearsCard, running: runningCard, how: howCard }
  const fold = (open, setOpen, title, note, body) => (
    <details className="fold" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary><b>{title}</b><span>{note}</span></summary>
      {open && <div className="fold-body">{body}</div>}
    </details>
  )

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook Parts 5–6</span>}
        lede="Pick the two risk preferences (purple): the solved plan’s protection and its cost against a named baseline."
        right={controls} />
      {focus ? <div className="grid fill">{cards[focus]}</div> : <>
        <div className="grid natural">{heroCard}</div>
        <div className="grid natural">{compactCard}</div>
        <div className="fold-row">{fold(allOpen, setAllOpen, 'Compare all plans', `five plans, regret ${regretName}`,
          <><div className="grid natural">{tableCard}</div><div className="grid natural fold-curve">{curveCard}</div></>)}
        {fold(histOpen, setHistOpen, 'Historical replay · month by month, 2021–26', `2021–26 vs what MTA paid · ${signM(histTotal)}`,
          <>
            <p className="fold-note">A different question from the plan above: the plan optimizes the next 12 months together on simulated futures; the replay asks how the same method would have done month by month on prices that actually happened.</p>
            <div className="kpis">
              <Kpi label="All 70 months, 2021–26" value={signM(histTotal)} foot={`${P.months.length} months incl. 2025 · ${prefTech(pref)}`} highlight color={histTotal >= 0 ? GOOD : BAD} />
              <Kpi label="Validation 2021–24" value={signM(savedIn((m) => m < '2025'))} foot={`${nIn((m) => m < '2025')} months · used to select methods`} />
              <Kpi label="2025" value={signM(savedIn((m) => m.startsWith('2025')))} foot="scored, not used to select: 2026 decisions started in Jan 2025" />
              <Kpi label="Test Jan–Oct 2026" value={signM(savedIn((m) => m >= '2026'))} foot="never used to select" />
              <Kpi label="Months cheaper than MTA" value={`${myHist.bt.beating_mta} of ${P.months.length}`} foot={`average coverage ${pct(myHist.bt.avg_coverage)}`} />
            </div>
            <div className="grid fold-grid">{yearsCard}{runningCard}</div>
            <div className="grid natural">{howCard}</div>
          </>)}</div>
      </>}
      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> Your plan ({prefLabel(pref).toLowerCase()}) hedges {pct(mine.cov)} of the next 12 months. Against existing hedges only it costs {amt(mine.by.Bull.expected - none.by.Bull.expected)} on average if a Bull market comes and {amt(mine.by.Bear.expected - none.by.Bear.expected)} if a Bear market comes; the average of the most expensive 5% of years is {amt(mine.cvar - none.cvar)}. Replayed month by month on 2021–26 the same method comes out {signM(histTotal)} against what MTA paid. Next: can forecasting models do better by predicting the price?
      </Takeaway>
    </>
  )
}
