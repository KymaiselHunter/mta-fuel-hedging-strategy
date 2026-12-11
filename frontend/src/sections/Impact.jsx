import Chart from '../components/Chart'
import { BudgetCard } from './Scenarios'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, SERIES, INK, SCENARIO, GOOD, BAD, rgba } from '../theme'
import { usd, pct, mgal, monthLabel } from '../format'
import { fmtM, planAt, totals, pickMargin, signPct } from '../riskModel'
import { usePageViews } from '../components/Filters'
import { refName } from './Tracks'

// Result for MTA: what the Scoreboard's winning rule (MTA's 50% + the futures-tilt margin) means in dollars.
// Next 12 months: what to lock in, the budget it needs in each price scenario vs MTA's adopted budget.
// 2021-26: MTA's fuel bill each year as it happened vs with the winning rule.
export default function Impact({ data, section, total, model, setModel, setContext, onRestart }) {
  const rm = data.risk_model
  const T = rm.tracks, past = rm.margin.past
  const s = rm.settings
  const g = planAt(rm, model)
  const t = totals(rm, g.coverage)
  const existing = rm.months.map((m) => m.hedged / m.expected)
  const none = rm.today.benchmarks['No new hedges']
  const prices = rm.months.map((m) => m.new_hedge_price)
  const win = T.best.B, rec = pickMargin(rm)
  const x = rm.months.map((m) => `${monthLabel(m.month)}<br><span style="font-size:10px">${usd(m.new_hedge_price)}</span>`)
  const views = usePageViews({ setContext, page: 'impact', names: { plan: 'Next 12 months: what to lock in', budget: 'Budget by scenario', books: '2021–26 in MTA’s books' } })
  const focus = views.focus
  const margins = rm.margin.grid.filter((m) => m.margin >= -1e-9)

  // 2021-26: what MTA paid each year, and the same year with the winning rule (MTA paid − what the rule saved).
  const years = [...new Set(T.months.map((m) => m.slice(0, 4)))]
  const sv = T.series.B[win].saved
  const paid = past.cost_reported.map((c, i) => c * past.gallons[i])
  const yr = (a) => years.map((y) => T.months.reduce((acc, m, i) => acc + (m.startsWith(y) ? a[i] : 0), 0))
  const mtaY = yr(paid), savY = yr(sv), winY = mtaY.map((v, i) => v - savY[i])
  const totSaved = sv.reduce((a, v) => a + v, 0)
  const yl = years.map((y) => (y === '2026' ? '2026 (Jan–Oct)' : y))

  const cards = {
    plan: (
      <Card key="plan" {...views.card('plan')} title="Next 12 months: what to lock in"
        sub={`Already hedged + what MTA would add now with a ${signPct(g.margin)} margin · price under each month = a new hedge today`}>
        <Legend items={[{ label: 'Already hedged', color: SERIES.budget, box: true }, { label: 'Add now', color: POLICY.risk.color, box: true }, { label: 'MTA’s usual buying', color: POLICY.constant_50.color }, { label: '50%', color: INK.muted, dash: true }]} />
        <Chart fill min={130} data={[
          { x, y: existing, type: 'bar', name: 'Already hedged', marker: { color: SERIES.budget }, width: 0.6, hovertemplate: '%{y:.0%} already hedged<extra></extra>' },
          { x, y: g.coverage.map((c, i) => Math.max(0, c - existing[i])), base: existing, type: 'bar', name: 'Add now', marker: { color: POLICY.risk.color }, width: 0.6,
            customdata: g.coverage, hovertemplate: '+%{y:.0%} new → %{customdata:.0%} total<extra></extra>' },
          { x, y: rm.today.plans["MTA's usual buying"], type: 'scatter', mode: 'markers', name: 'MTA’s usual buying', marker: { symbol: 'line-ew-open', size: 26, line: { width: 3, color: POLICY.constant_50.color } }, hovertemplate: '%{y:.0%} with MTA’s usual buying<extra></extra>' },
        ]} layout={{ barmode: 'overlay', hovermode: 'x unified', showlegend: false, xaxis: { tickfont: { size: 10 } }, yaxis: { tickformat: '.0%', range: [0, 1.02] },
          shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: 0.5, y1: 0.5, line: { color: INK.muted, dash: 'dash', width: 1 } }] }} />
      </Card>
    ),
    budget: <BudgetCard key="budget" data={data} model={model} cardProps={views.card('budget')} />,
    books: (
      <Card key="books" {...views.card('books')} title="2021–26 in MTA’s books: the fuel bill each year"
        sub={`What MTA actually paid for diesel vs the same years with ${refName(win).toLowerCase()} (MTA’s 50% + 0 to +20%) · label = saved that year`}>
        <Legend items={[{ label: 'MTA actual', color: INK.muted, box: true }, { label: `With ${refName(win).toLowerCase()}`, color: POLICY.risk.color, box: true }]} />
        <Chart fill min={120} data={[
          { x: yl, y: mtaY.map((v) => v / 1e6), type: 'bar', name: 'MTA actual', marker: { color: rgba(INK.muted, 0.55) }, hovertemplate: 'MTA paid %{y:$,.1f}M<extra></extra>' },
          { x: yl, y: winY.map((v) => v / 1e6), type: 'bar', name: 'With the rule', marker: { color: POLICY.risk.color },
            text: savY.map((v) => `${v >= 0 ? '+' : '−'}$${Math.abs(v / 1e6).toFixed(1)}M`), textposition: 'outside', cliponaxis: false,
            textfont: { size: 11, color: savY.map((v) => (v >= 0 ? GOOD : BAD)) }, hovertemplate: 'with the rule %{y:$,.1f}M<extra></extra>' },
        ]} layout={{ barmode: 'group', bargap: 0.25, hovermode: 'x unified', showlegend: false, xaxis: { type: 'category' }, yaxis: { tickprefix: '$', ticksuffix: 'M', range: [0, Math.max(...mtaY) / 1e6 * 1.18] } }} />
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook numbers · MTA’s budget</span>}
        lede={`The Scoreboard’s winner in MTA’s dollars: keep the 50% and add a margin (today the tilt says ${signPct(rec)}). What to lock in next year, the budget a spike would need, and 2021–26.`}
        right={<span onClick={(e) => e.stopPropagation()}><Chips value={g.margin} onChange={(v) => setModel({ ...model, margin: v })} options={margins.map((m) => ({ value: m.margin, label: Math.abs(m.margin - rec) < 1e-9 ? `${signPct(m.margin)} ★` : signPct(m.margin) }))} /></span>} />
      <div className="kpis">
        <Kpi label="New gallons to lock in" value={`${mgal(t.newGallons)} gal`} foot={`next ${s.horizon_months} months · at ${usd(Math.min(...prices))}–${usd(Math.max(...prices))}/gal`} color={POLICY.risk.color} highlight />
        <Kpi label={`Locked in, next ${s.horizon_months} months`} value={`${pct(t.existing)} → ${pct(t.coverage)}`} foot="today → with this margin" />
        <Kpi label="If diesel moves ±$1.00/gal" value={`${fmtM(t.Q - t.H, 0)} → ${fmtM(t.open, 0)}`} foot="budget swing today → with the plan" />
        <Kpi label="Bull year · budget needed" value={fmtM(g.by_scenario.Bull.cvar, 0)} foot={`${fmtM(none.by_scenario.Bull.cvar, 0)} with no new hedges · MTA budget ${fmtM(rm.mta_budget, 0)}`} color={SCENARIO.bull?.color} />
        <Kpi label="2021–26 with the winner" value={`${totSaved >= 0 ? '+' : '−'}${fmtM(Math.abs(totSaved))}`} foot={`saved vs what MTA paid (${fmtM(paid.reduce((a, v) => a + v, 0), 0)})`} color={GOOD} />
      </div>
      {focus ? <div className="grid fill">{cards[focus]}</div> : (<>
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1.25fr) minmax(0,1fr)' }}>{cards.plan}{cards.budget}</div>
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1fr)', flexGrow: 0.85 }}>{cards.books}</div>
      </>)}
      <Takeaway next={null} onNext={onRestart} label="Back to the start ↺">
        <b>Takeaway.</b> With a {signPct(g.margin)} margin MTA would add {mgal(t.newGallons)} gallons now, taking the next 12 months from {pct(t.existing)} to {pct(t.coverage)} locked in. A $1/gal move in diesel would then swing the budget by {fmtM(t.open, 0)} instead of {fmtM(t.Q - t.H, 0)}, and a bull year would need {fmtM(g.by_scenario.Bull.cvar, 0)} instead of {fmtM(none.by_scenario.Bull.cvar, 0)}. Over 2021–26 the futures tilt rule would have cut MTA’s fuel bill by {fmtM(Math.abs(totSaved))}.
      </Takeaway>
    </>
  )
}
