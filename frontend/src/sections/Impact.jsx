import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, SERIES, INK, GOOD, BAD, rgba } from '../theme'
import { usd, pct, mgal, monthLabel } from '../format'
import { fmtM, SCEN } from '../riskModel'
import { usePageViews } from '../components/Filters'
import { refName, PLAIN } from './Tracks'
import { TRACK_NAME } from './Scoreboard'

// Result for MTA's budget: any Scoreboard method (default: the winner) turned into MTA's numbers.
// Top left: its target coverage for every fuel month in MTA's latest report, split into the next 12 months
// (lock in now) and later months (built up report by report). Top right: the budget the next 12 months need
// in a bad year, per price scenario. Bottom: MTA's fuel bill each year 2021-26 with the method.
const COL = '#7c3aed'
const MTA = 'MTA as reported'
const signM = (v) => `${v >= 0 ? '+' : '−'}${fmtM(Math.abs(v))}`
const nm = (k) => (k === MTA ? 'MTA’s usual buying' : refName(k))

export default function Impact({ data, section, total, setContext, onRestart }) {
  const rm = data.risk_model
  const T = rm.tracks, past = rm.margin.past, I = rm.impact
  const [track, setTrack] = useState('B')
  const [pick, setPick] = useState(T.best.B)
  const views = usePageViews({ setContext, page: 'impact', names: { plan: 'What to lock in, month by month', budget: 'Budget by scenario', books: '2021–26 in MTA’s books' } })
  const focus = views.focus
  if (!I) return <div className="loading">Rerun the notebook to load the Impact page.</div>

  const row = (k) => T.table.find((r) => r.track === track && r.method === k)
  const list = Object.keys(I.methods[track]).filter((k) => row(k)).sort((a, b) => row(b)['saved total'] - row(a)['saved total'])
  const m = list.includes(pick) ? pick : T.best[track]
  const M = I.methods[track][m], base = I.methods[track][MTA], none = rm.today.benchmarks['No new hedges']
  const months = I.months, n12 = I.horizon, N = months.length
  const existing = months.map((v) => v.hedged / v.expected)
  const target = M.coverage
  const now = target.map((c, i) => (i < n12 ? Math.max(0, c - existing[i]) : 0))
  const later = target.map((c, i) => (i >= n12 ? Math.max(0, c - existing[i]) : 0))
  const gal = (a, from, to) => a.slice(from, to).reduce((s, v, i) => s + v * months[from + i].expected, 0)
  const avgCov = (c, from, to) => gal(c, from, to) / months.slice(from, to).reduce((s, v) => s + v.expected, 0)
  const x = months.map((v) => monthLabel(v.month))
  const hp = months.map((v) => usd(v.new_hedge_price))
  const p = I.p?.[m]
  const fam = row(m)?.family
  const name = nm(m)

  // 2021-26 per year: MTA paid, and the same year with the method (MTA paid − what the method saved).
  const years = [...new Set(T.months.map((v) => v.slice(0, 4)))]
  const sv = T.series[track][m]?.saved || T.months.map(() => 0)
  const paid = past.cost_reported.map((c, i) => c * past.gallons[i])
  const yr = (a) => years.map((y) => T.months.reduce((acc, v, i) => acc + (v.startsWith(y) ? a[i] : 0), 0))
  const mtaY = yr(paid), savY = yr(sv), winY = mtaY.map((v, i) => v - savY[i])
  const totSaved = sv.reduce((a, v) => a + v, 0)
  const yl = years.map((y) => (y === '2026' ? '2026 (Jan–Oct)' : y))
  const plans = [
    { name: 'No new hedges', color: POLICY.unhedged.color, v: (s) => none.by_scenario[s].cvar },
    { name: 'MTA’s usual buying', color: POLICY.constant_50.color, v: (s) => base.by_scenario[s].cvar },
    ...(m === MTA ? [] : [{ name, color: COL, v: (s) => M.by_scenario[s].cvar }]),
    { name: 'Best if this scenario were known', color: POLICY.optimum.color, v: (s) => rm.today.best_if_known[s].cvar },
  ]
  const top = Math.max(...plans.flatMap((q) => SCEN.map((s) => q.v(s)))) / 1e6
  const stop = (el) => <span onClick={(e) => e.stopPropagation()}>{el}</span>
  const how = fam === 'machine learning' || fam === 'smoothing' ? 'run forward on today’s prices' : (PLAIN[m] || 'as on the Scoreboard')

  const cards = {
    plan: (
      <Card key="plan" {...views.card('plan')} title={`What to lock in, ${monthLabel(months[0].month)} – ${monthLabel(months.at(-1).month)}`}
        sub={`Every fuel month in MTA’s latest report · hover a month for the price of a new hedge today · later months are topped up report by report, as MTA does now`}>
        <Legend items={[{ label: 'Already hedged', color: SERIES.budget, box: true }, { label: 'Lock in now', color: COL, box: true }, { label: 'Target, bought later', color: rgba(COL, 0.3), box: true }, { label: 'MTA’s usual buying', color: POLICY.constant_50.color }]} />
        <Chart fill min={130} data={[
          { x, y: existing, type: 'bar', marker: { color: SERIES.budget }, customdata: hp, hovertemplate: '%{y:.0%} already hedged · new hedge %{customdata}/gal<extra></extra>' },
          { x, y: now, base: existing, type: 'bar', marker: { color: COL }, customdata: target, hovertemplate: '+%{y:.0%} now → %{customdata:.0%}<extra></extra>' },
          { x, y: later, base: existing, type: 'bar', marker: { color: rgba(COL, 0.22), line: { color: COL, width: 1 } }, customdata: target, hovertemplate: 'target %{customdata:.0%}, bought later<extra></extra>' },
          { x, y: base.coverage, type: 'scatter', mode: 'markers', marker: { symbol: 'line-ew-open', size: 12, line: { width: 3, color: POLICY.constant_50.color } }, hovertemplate: '%{y:.0%} with MTA’s usual buying<extra></extra>' },
        ]} layout={{ barmode: 'overlay', bargap: 0.18, hovermode: 'x unified', showlegend: false, xaxis: { tickfont: { size: 10 }, type: 'category', tickangle: 0, tickvals: x.filter((_, i) => i % 3 === 0) }, yaxis: { tickformat: '.0%', range: [0, 1.1] },
          shapes: [
            { type: 'rect', xref: 'x', yref: 'paper', x0: n12 - 0.5, x1: N - 0.5, y0: 0, y1: 1, fillcolor: rgba(INK.muted, 0.08), line: { width: 0 } },
            { type: 'line', xref: 'paper', x0: 0, x1: 1, y0: 0.5, y1: 0.5, line: { color: INK.muted, dash: 'dash', width: 1 } },
          ],
          annotations: [
            { x: (n12 - 1) / 2, y: 1.05, text: `<b>Next ${n12} months</b> · lock in now`, showarrow: false, font: { size: 10.5 } },
            { x: (n12 + N - 1) / 2, y: 1.05, text: `<b>Later ${N - n12} months</b> · too early to buy it all`, showarrow: false, font: { size: 10.5 } },
          ] }} />
      </Card>
    ),
    budget: (
      <Card key="budget" {...views.card('budget')} title="Budget the next 12 months need"
        sub="Bad-year bill (worst 1 in 20) if that scenario happens · dashed line = MTA’s adopted fuel budget">
        <Legend items={plans.map((q) => ({ label: q.name, color: q.color, box: true }))} />
        <Chart fill min={120} data={plans.map((q) => ({ x: SCEN, y: SCEN.map((s) => q.v(s) / 1e6), type: 'bar', name: q.name, marker: { color: q.color },
          text: SCEN.map((s) => `$${(q.v(s) / 1e6).toFixed(0)}`), textposition: 'outside', cliponaxis: false, textfont: { size: 9 }, hovertemplate: `${q.name}: $%{y:,.0f}M<extra></extra>` }))}
          layout={{ barmode: 'group', hovermode: 'closest', bargroupgap: 0.08, showlegend: false, yaxis: { tickprefix: '$', ticksuffix: 'M', range: [0, top * 1.15] },
            shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: rm.mta_budget / 1e6, y1: rm.mta_budget / 1e6, line: { color: INK.text, dash: 'dash', width: 1.2 } }],
            annotations: [{ xref: 'paper', x: 1, y: rm.mta_budget / 1e6, text: `MTA adopted budget ${fmtM(rm.mta_budget, 0)}`, showarrow: false, xanchor: 'right', yshift: -9, bgcolor: INK.card, font: { size: 10, color: INK.text } }] }} />
      </Card>
    ),
    books: (
      <Card key="books" {...views.card('books')} title="2021–26 in MTA’s books: the fuel bill each year"
        sub={`What MTA actually paid for diesel vs the same years with ${name} (${TRACK_NAME[track]}) · label = saved that year`}>
        <Legend items={[{ label: 'MTA actual', color: INK.muted, box: true }, { label: `With ${name}`, color: COL, box: true }]} />
        <Chart fill min={110} data={[
          { x: yl, y: mtaY.map((v) => v / 1e6), type: 'bar', marker: { color: rgba(INK.muted, 0.55) }, hovertemplate: 'MTA paid %{y:$,.1f}M<extra></extra>' },
          { x: yl, y: winY.map((v) => v / 1e6), type: 'bar', marker: { color: COL },
            text: savY.map((v) => `${v >= 0 ? '+' : '−'}$${Math.abs(v / 1e6).toFixed(1)}M`), textposition: 'outside', cliponaxis: false,
            textfont: { size: 11, color: savY.map((v) => (v >= 0 ? GOOD : BAD)) }, hovertemplate: `with ${name} %{y:$,.1f}M<extra></extra>` },
        ]} layout={{ barmode: 'group', bargap: 0.25, hovermode: 'x unified', showlegend: false, xaxis: { type: 'category' }, yaxis: { tickprefix: '$', ticksuffix: 'M', range: [0, Math.max(...mtaY) / 1e6 * 1.2] } }} />
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook numbers · MTA’s budget</span>}
        lede="Pick any Scoreboard method to see what it means for MTA: what to lock in, the budget a price spike would need, and MTA’s 2021–26 fuel bill with it. It starts on the winner (★)."
        right={stop(<span className="imp-pick">
          <Chips value={track} onChange={setTrack} options={[{ value: 'A', label: 'Free hedge' }, { value: 'B', label: '50% floor' }]} />
          <span className="mstep"><select value={m} onChange={(e) => setPick(e.target.value)} aria-label="Method">
            {list.map((k) => <option key={k} value={k}>{`${nm(k)}  ${k === MTA ? '$0' : signM(row(k)['saved total'])}${k === T.best[track] ? ' ★' : ''}`}</option>)}
          </select></span></span>)} />
      <div className="kpis">
        <Kpi label="Lock in now, next 12 months" value={`${mgal(gal(now, 0, n12))} gal`} foot={`at ${usd(Math.min(...months.slice(0, n12).map((v) => v.new_hedge_price)))}–${usd(Math.max(...months.slice(0, n12).map((v) => v.new_hedge_price)))}/gal`} color={COL} highlight />
        <Kpi label="Locked in, next 12 months" value={`${pct(avgCov(existing, 0, n12))} → ${pct(avgCov(target, 0, n12))}`} foot="today → with this method" />
        <Kpi label={`The ${N - n12} months after`} value={`${pct(avgCov(existing, n12, N))} → ${pct(avgCov(target, n12, N))}`} foot="held today → target, bought later" />
        <Kpi label="Bull year · budget needed" value={fmtM(M.by_scenario.Bull.cvar, 0)} foot={`${fmtM(none.by_scenario.Bull.cvar, 0)} with no new hedges · MTA budget ${fmtM(rm.mta_budget, 0)}`} color={BAD} />
        <Kpi label="2021–26 vs what MTA paid" value={signM(totSaved)} foot={p ? `model today: ${pct(p.slice(0, n12).reduce((a, v) => a + v, 0) / n12)} chance locking in pays off` : `of ${fmtM(paid.reduce((a, v) => a + v, 0), 0)} MTA paid`} color={totSaved >= 0 ? GOOD : BAD} />
      </div>
      {focus ? <div className="grid fill">{cards[focus]}</div> : (<>
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1.5fr) minmax(0,1fr)' }}>{cards.plan}{cards.budget}</div>
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1fr)', flexGrow: 0.8 }}>{cards.books}</div>
      </>)}
      <Takeaway next={null} onNext={onRestart} label="Back to the start ↺">
        <b>Takeaway.</b> {name} ({how}) would lock in {pct(avgCov(target, 0, n12))} of the next 12 months, up from {pct(avgCov(existing, 0, n12))}, by adding {mgal(gal(now, 0, n12))} gallons now; the {N - n12} months after that would be built up to {pct(avgCov(target, n12, N))} over the coming reports. A bull year would need {fmtM(M.by_scenario.Bull.cvar, 0)} instead of {fmtM(none.by_scenario.Bull.cvar, 0)} with no new hedges. Over 2021–26 it {totSaved >= 0 ? 'cut' : 'raised'} MTA’s fuel bill by {fmtM(Math.abs(totSaved))}.
      </Takeaway>
    </>
  )
}
