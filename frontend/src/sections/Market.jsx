import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, SERIES, SCENARIO, INK, rgba } from '../theme'
import { usd, pct, mgal, monthLabel, monthLong, toDate } from '../format'
import { SCEN, SCEN_KEY, fmtM, totals } from '../riskModel'
import { usePageViews } from '../components/Filters'

// 05 · Market today. Facts only, no model: what MTA already holds, the price of existing vs new hedges, where prices
// could go (how the scenarios are built is page 06), and the no-new-hedges baseline. All numbers are notebook output.
const color = (n) => SCENARIO[SCEN_KEY[n]].color
const nextMonth = (m) => { const [y, mo] = m.split('-').map(Number); return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}` }

// End-of-line labels that do not sit on top of each other: nudge apart to at least `gap` (data units).
function spread(ys, gap) {
  const order = ys.map((y, i) => [y, i]).sort((a, b) => a[0] - b[0])
  const out = [...ys]
  for (let k = 1; k < order.length; k++) {
    const i = order[k][1], j = order[k - 1][1]
    if (out[i] - out[j] < gap) out[i] = out[j] + gap
  }
  return out
}

export default function Market({ data, section, total, next, onNext, setContext }) {
  const rm = data.risk_model
  const { positions } = data.exposure
  const s = rm.settings
  const t = totals(rm, rm.months.map((m) => m.hedged / m.expected))
  const none = rm.today.benchmarks['No new hedges']
  const prices = rm.months.map((m) => m.new_hedge_price)
  const sc = rm.scenarios
  const lastIdx = sc.months.length - 1
  const ends = SCEN.map((n) => sc.centres[n][lastIdx])
  const [unit, setUnit] = useState('pct')
  const [bands, setBands] = useState(false)

  // 1 · Holdings: share of each delivery month already locked in, plus the first month with nothing locked.
  const empty = nextMonth(positions.at(-1).month)
  const pctView = unit === 'pct'
  const hx = [...positions.map((p) => toDate(p.month)), ...(pctView ? [toDate(empty)] : [])]
  const fyEnd = positions.findIndex((p) => p.month === '2027-12')
  const hedgedY = pctView ? [...positions.map((p) => p.hedged / p.expected), 0] : positions.map((p) => p.hedged)
  const openY = pctView ? [...positions.map((p) => p.open / p.expected), 1] : positions.map((p) => p.open)
  const custom = [...positions.map((p) => [p.hedge, p.hedged / p.expected, p.hedged]), [0, 0, 0]]

  // 2 · Futures: two years of real prices, then each future's centre path from today's spot.
  const cut = `${+s.spot_month.slice(0, 4) - 2}${s.spot_month.slice(4)}`
  const hist = data.explore.fred_history.filter((h) => h.month >= cut)
  const sx = [toDate(s.spot_month), ...sc.months.map(toDate)]
  const fut = []
  if (bands) SCEN.forEach((n) => {
    const hi = [s.spot, ...sc.p95[n]], lo = [s.spot, ...sc.p05[n]]
    fut.push({ x: [...sx, ...[...sx].reverse()], y: [...hi, ...[...lo].reverse()], type: 'scatter', fill: 'toself', fillcolor: rgba(color(n), 0.1), line: { width: 0 }, hoverinfo: 'skip', name: `${n} range` })
  })
  fut.push({ x: hist.map((h) => toDate(h.month)), y: hist.map((h) => h.spot), type: 'scatter', mode: 'lines', name: 'Real spot price', line: { color: SERIES.spot, width: 2 }, hovertemplate: 'Real %{y:$.2f}<extra></extra>' })
  const marks = [5, 11, lastIdx] // 6 and 12 months ahead, and the end
  SCEN.forEach((n) => {
    const y = [s.spot, ...sc.centres[n]]
    fut.push({ x: sx, y, type: 'scatter', mode: 'lines', name: n, line: { color: color(n), width: 3 }, hovertemplate: `${n} %{y:$.2f}<extra></extra>` })
    fut.push({ x: marks.map((i) => sx[i + 1]), y: marks.map((i) => y[i + 1]), type: 'scatter', mode: 'markers', marker: { color: color(n), size: 8, line: { color: INK.card, width: 1.5 } }, hoverinfo: 'skip', name: `${n} marks` })
  })
  const all = [s.spot, ...hist.map((h) => h.spot), ...SCEN.flatMap((n) => sc.centres[n])]
  const lineMax = Math.max(...all), lineMin = Math.min(...all)
  const yr = bands ? [Math.min(...SCEN.flatMap((n) => sc.p05[n])) * 0.95, Math.max(...SCEN.flatMap((n) => sc.p95[n])) * 1.03]
    : [lineMin - (lineMax - lineMin) * 0.08, lineMax + (lineMax - lineMin) * 0.08]
  const labelY = spread(ends, (yr[1] - yr[0]) * 0.075)
  const planEnd = toDate(rm.months.at(-1).month)

  // 3 · The bill for the next 12 months with no new hedges, per scenario.
  const bills = SCEN.map((n) => none.by_scenario[n])

  const nInterp = rm.months.filter((m) => m.price_source === 'interpolated').length
  const views = usePageViews({ setContext, page: 'market', names: { held: 'What MTA already holds', futures: 'Where prices could go', prices: 'Existing vs new hedge prices', bill: 'Baseline: no new hedges' } })
  const focus = views.focus
  const stop = (el) => <span onClick={(e) => e.stopPropagation()}>{el}</span>

  const cards = {
    held: (
      <Card key="held" {...views.card('held')} title={`What MTA already holds · ${positions.length} delivery months`}
        sub={pctView ? `Share of each month’s expected fuel already locked in · dashed line = MTA’s 50% target · ${monthLabel(empty)} is the first month with nothing locked` : 'Gallons per month · expected gallons estimated from hedged ÷ coverage'}
        right={stop(<Chips value={unit} onChange={setUnit} options={[{ value: 'pct', label: '% of fuel' }, { value: 'gal', label: 'Gallons' }]} />)}>
        <Legend items={[{ label: 'Locked in (hedged)', color: POLICY.reported.color, box: true }, { label: 'Open: bought at the market price', color: SERIES.open, box: true }, ...(pctView ? [{ label: '50% target', color: INK.text, dash: true }] : [])]} />
        <Chart fill min={140} data={[
          { x: hx, y: hedgedY, name: 'Locked in', type: 'bar', marker: { color: POLICY.reported.color }, customdata: custom,
            hovertemplate: pctView ? '%{y:.0%} locked in at %{customdata[0]:$.2f}/gal · %{customdata[2]:,.0f} gal<extra></extra>' : '%{y:,.0f} gal locked in at %{customdata[0]:$.2f} (%{customdata[1]:.0%})<extra></extra>',
            text: pctView ? hedgedY.map((v) => (v >= 0.06 ? pct(v) : '')) : undefined, textposition: 'inside', insidetextanchor: 'end', textfont: { size: 10, color: '#fff' } },
          { x: hx, y: openY, name: 'Open', type: 'bar', marker: { color: SERIES.open },
            hovertemplate: pctView ? '%{y:.0%} open<extra></extra>' : '%{y:,.0f} gal open<extra></extra>' },
        ]} layout={{ barmode: 'stack', bargap: 0.18, hovermode: 'x unified',
          yaxis: pctView ? { tickformat: '.0%', range: [0, 1], dtick: 0.25 } : { tickformat: '.2s', ticksuffix: ' gal' },
          shapes: [
            ...(fyEnd >= 0 ? [{ type: 'line', x0: hx[fyEnd], x1: hx[fyEnd], yref: 'paper', y0: 0, y1: 1, line: { color: INK.muted, dash: 'dot', width: 1 } }] : []),
            ...(pctView ? [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: 0.5, y1: 0.5, line: { color: INK.text, dash: 'dash', width: 1.2 } }] : []),
          ],
          annotations: [
            ...(fyEnd >= 0 ? [{ x: hx[fyEnd], yref: 'paper', y: 1, text: 'FY 2027 ends', showarrow: false, xanchor: 'left', yanchor: 'bottom', font: { size: 10 } }] : []),
            ...(pctView ? [{ x: toDate(empty), y: 0.78, text: 'nothing<br>hedged yet', showarrow: false, font: { size: 10, color: INK.text }, bgcolor: INK.card }] : []),
          ] }} />
      </Card>
    ),
    bill: (
      <Card key="bill" {...views.card('bill')} title={`Baseline · no new hedges: next ${s.horizon_months} months’ fuel bill`}
        sub={`${pct(t.existing)} is already locked in; the other ${mgal(t.Q - t.H)} gal are bought at whatever spot turns out to be`}>
        <Legend items={[{ label: 'Average year', color: INK.faint, box: true }, { label: 'Bad year (worst 1 in 20)', color: INK.text, box: true }]} />
        <Chart fill min={130} data={[
          { x: SCEN, y: bills.map((b) => b.expected / 1e6), type: 'bar', name: 'Average year', marker: { color: SCEN.map((n) => rgba(color(n), 0.4)) },
            text: bills.map((b) => fmtM(b.expected, 0)), textposition: 'outside', cliponaxis: false, hovertemplate: '%{x} · average year $%{y:.0f}M<extra></extra>' },
          { x: SCEN, y: bills.map((b) => b.cvar / 1e6), type: 'bar', name: 'Bad year', marker: { color: SCEN.map(color) },
            text: bills.map((b) => fmtM(b.cvar, 0)), textposition: 'outside', cliponaxis: false, hovertemplate: '%{x} · bad year $%{y:.0f}M<extra></extra>' },
        ]} layout={{ barmode: 'group', bargap: 0.25, hovermode: 'closest', yaxis: { tickprefix: '$', ticksuffix: 'M', range: [0, Math.max(...bills.map((b) => b.cvar)) / 1e6 * 1.18] } }} />
      </Card>
    ),
    futures: (
      <Card key="scenarios" {...views.card('futures')} title="Where diesel prices could go (how these are built: page 06)"
        sub={`Two years of real NY Harbor prices, then each scenario from today’s ${usd(s.spot)}/gal · dots at 6 and 12 months · the plan covers the next ${s.horizon_months} months`}
        right={stop(<Chips value={bands ? 'on' : 'off'} onChange={(v) => setBands(v === 'on')} options={[{ value: 'off', label: 'Paths' }, { value: 'on', label: 'With ranges' }]} />)}>
        <Legend items={[{ label: 'Real spot price', color: SERIES.spot }, ...SCEN.map((n) => ({ label: n === 'Hedge price' ? 'Hedge price = price to lock in today' : n, color: color(n) })),
          ...(bands ? [{ label: 'shaded: 90% of simulated paths', color: INK.faint, box: true }] : [])]} />
        <Chart fill min={170} data={fut} layout={{ hovermode: 'x unified', showlegend: false, margin: { r: 128 },
          yaxis: { tickprefix: '$', tickformat: '.2f', range: yr }, xaxis: { tickformat: '%b ’%y', range: [toDate(hist[0].month), sx.at(-1)] },
          shapes: [{ type: 'line', x0: planEnd, x1: planEnd, yref: 'paper', y0: 0, y1: 1, line: { color: INK.muted, dash: 'dot', width: 1 } },
            { type: 'line', x0: sx[0], x1: sx[0], yref: 'paper', y0: 0, y1: 1, line: { color: INK.faint, width: 1 } }],
          annotations: [
            { x: sx[0], y: s.spot, text: `Today ${usd(s.spot)}`, showarrow: false, xanchor: 'right', yshift: 12, xshift: -4, font: { size: 11, color: INK.text } },
            { x: planEnd, yref: 'paper', y: 1, text: '12-month plan ends', showarrow: false, xanchor: 'left', yanchor: 'top', xshift: 3, font: { size: 10 } },
            ...SCEN.map((n, i) => ({ x: sx.at(-1), y: labelY[i], text: `<b>${n}</b> ${usd(ends[i])}`, showarrow: false, xanchor: 'left', xshift: 8, font: { size: 11, color: color(n) } })),
          ] }} />
      </Card>
    ),
    prices: (
      <Card key="prices" {...views.card('prices')} title="Prices: what MTA locked in before vs what a new hedge costs today"
        sub="Per delivery month · existing hedge price K = MTA’s average on gallons already held · new hedge price F = estimated price to lock in more today">
        <Legend items={[{ label: 'Existing hedge price (K)', color: POLICY.reported.color }, { label: 'New hedge price (F), estimated', color: INK.text }, { label: `hollow: interpolated toward spot (${nInterp} of ${prices.length})`, color: INK.faint, box: true }]} />
        <Chart fill min={110} data={[
          { x: rm.months.map((m) => monthLabel(m.month)), y: rm.months.map((m) => m.existing_price), type: 'bar', marker: { color: rgba(POLICY.reported.color, 0.75) }, hovertemplate: 'existing hedges %{y:$.2f}/gal<extra></extra>' },
          { x: rm.months.map((m) => monthLabel(m.month)), y: prices, type: 'scatter', mode: 'lines+markers', line: { color: INK.text, width: 2 },
            marker: { size: 8, color: rm.months.map((m) => (m.price_source === 'interpolated' ? INK.card : INK.text)), line: { color: INK.text, width: 2 } },
            customdata: rm.months.map((m) => m.price_source), hovertemplate: 'new hedge %{y:$.2f}/gal (%{customdata})<extra></extra>' },
        ]} layout={{ hovermode: 'x unified', bargap: 0.35, xaxis: { type: 'category', tickvals: rm.months.filter((_, i) => i % 2 === 0).map((m) => monthLabel(m.month)) }, yaxis: { tickprefix: '$', tickformat: '.2f', rangemode: 'tozero' } }} />
        <div className="note" style={{ marginTop: 4 }}>Existing hedges were bought at {usd(Math.min(...rm.months.map((m) => m.existing_price)))}–{usd(Math.max(...rm.months.map((m) => m.existing_price)))}; new ones would cost {usd(Math.min(...prices))}–{usd(Math.max(...prices))}. F is an estimate: {nInterp} months are interpolated toward spot and {prices.length - nInterp} are inferred from MTA’s own recent purchases (no live exchange prices).</div>
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} lede="Where MTA stands today: what it already holds, what it still has to buy, what new hedges cost, and what the next 12 months cost if it adds nothing."
        right={<span className="pill">Next {s.horizon_months} months · {monthLabel(rm.months[0].month)} – {monthLabel(rm.months.at(-1).month)}</span>} />
      <div className="kpis">
        <Kpi label={`Latest spot · ${monthLabel(s.spot_month)}`} value={`${usd(s.spot)}/gal`} foot="NY Harbor ULSD (FRED)" color={SERIES.spot} highlight />
        <Kpi label={`Positions · ${monthLabel(data.meta.latest_report)}`} value={pct(t.existing)} foot={`locked in, next ${s.horizon_months} months · ${mgal(t.Q - t.H)} gal open`} color={POLICY.reported.color} />
        <Kpi label="New hedge price (estimated)" value={`${usd(Math.min(...prices))}–${usd(Math.max(...prices))}`} foot={`per gal · ${nInterp} of ${prices.length} interpolated, ${prices.length - nInterp} from purchases`} />
        <Kpi label="If diesel moves $1.00/gal" value={`±${fmtM(t.Q - t.H)}`} foot={`on the open gallons, next ${s.horizon_months} months`} />
        <Kpi label="No new hedges · bad-year bill" value={fmtM(none.cvar)} foot="worst 1 in 20 years, all four scenarios" />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (<>
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1.9fr) minmax(0,1fr)' }}>{cards.held}{cards.bill}</div>
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1.9fr) minmax(0,1fr)', flexGrow: 1.35 }}>{cards.futures}{cards.prices}</div>
      </>)}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> MTA already has some protection: {pct(t.existing)} of the next {s.horizon_months} months is locked in, mostly at {usd(Math.min(...rm.months.map((m) => m.existing_price)))}–{usd(Math.max(...rm.months.map((m) => m.existing_price)))}/gal. But {mgal(t.Q - t.H)} gallons are still exposed: every $1/gal move in diesel changes the bill by {fmtM(t.Q - t.H)}, and new hedges now cost {usd(Math.min(...prices))}–{usd(Math.max(...prices))}. With no new hedges the next year averages {fmtM(none.expected)} and a bad year {fmtM(none.cvar)}. The business decision: how much additional fuel to lock in today.
      </Takeaway>
    </>
  )
}
