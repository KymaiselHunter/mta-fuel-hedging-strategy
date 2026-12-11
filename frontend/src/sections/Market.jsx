import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, SERIES, SCENARIO, INK, rgba } from '../theme'
import { usd, pct, mgal, monthLabel, monthLong, toDate } from '../format'
import { SCEN, SCEN_KEY, fmtM, totals } from '../riskModel'
import { usePageViews } from '../components/Filters'

// 04 · Market today. Facts only, no model, in three steps: what MTA already holds, what prices could do
// (the four scenarios the model is tested on, and how they were made), and what the next 12 months would
// cost if MTA locked in nothing more. All numbers are notebook output.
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

  // 2b · How Bear and Bull were made: every past high-price month's later path, scaled to today's spot.
  const past = sc.past
  const steps = sc.months.map((_, i) => i + 1)
  const pastX = [], pastY = []
  if (past) past.ratios.forEach((r) => { pastX.push(0, ...steps, null); pastY.push(s.spot, ...r.map((v) => v * s.spot), null) })

  // 3 · The bill for the next 12 months with no new hedges, per scenario.
  const bills = SCEN.map((n) => none.by_scenario[n])

  const views = usePageViews({ setContext, page: 'market', names: { held: 'What MTA already holds', futures: 'Four price scenarios', made: 'How the scenarios were made', bill: 'The bill if MTA adds nothing' } })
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
      <Card key="bill" {...views.card('bill')} title={`If MTA adds no new hedges: next ${s.horizon_months} months’ fuel bill`}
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
      <Card key="scenarios" {...views.card('futures')} title="Four price scenarios for the diesel price"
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
    made: (
      <Card key="made" {...views.card('made')} title="How the scenarios were made"
        sub={past ? `Gray: what diesel did after each of the ${past.ratios.length} past months it cost over ${usd(past.threshold)}/gal (${past.history_from.slice(0, 4)}–${past.history_to.slice(0, 4)}), scaled to start at today’s ${usd(s.spot)}` : 'Built from 2006–2026 FRED prices'}>
        {past && <Chart fill min={110} data={[
          { x: pastX, y: pastY, type: 'scatter', mode: 'lines', line: { color: rgba(INK.muted, 0.2), width: 1 }, hoverinfo: 'skip', name: 'Past outcomes' },
          ...['Bear', 'Bull'].map((n) => ({ x: [0, ...steps], y: [s.spot, ...sc.centres[n]], type: 'scatter', mode: 'lines', line: { color: color(n), width: 3 }, name: n, hovertemplate: `${n} %{y:$.2f}<extra></extra>` })),
        ]} layout={{ hovermode: 'closest', showlegend: false, margin: { r: 40, b: 40 }, xaxis: { title: { text: 'Months from today', font: { size: 10 }, standoff: 2 }, dtick: 6 },
          yaxis: { tickprefix: '$', tickformat: '.0f', nticks: 3 },
          annotations: ['Bear', 'Bull'].map((n) => ({ x: steps.at(-1), y: sc.centres[n].at(-1), text: `<b>${n}</b>`, showarrow: false, xanchor: 'left', xshift: 4, font: { size: 11, color: color(n) } })) }} />}
        <ul className="made-steps">
          <li><b>1.</b> Every past month diesel was this expensive: where it went next (gray), scaled to today.</li>
          <li><b>2.</b> <b style={{ color: color('Bull') }}>Bull</b> = 90th percentile of those (1 in 10 rose more), <b style={{ color: color('Bear') }}>Bear</b> = 10th. <b>Flat</b> = today’s price. <b>Hedge price</b> = the market’s price for each month.</li>
          <li><b>3.</b> 500 random paths around each line, with real monthly bounce: the worst 5% = the “bad year”.</li>
        </ul>
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} lede="Where MTA stands today, what diesel prices could do, and what the next year costs if MTA does nothing more."
        right={<span className="pill">Next {s.horizon_months} months · {monthLabel(rm.months[0].month)} – {monthLabel(rm.months.at(-1).month)}</span>} />
      <div className="kpis">
        <Kpi label="Spot diesel today" value={`${usd(s.spot)}/gal`} foot={`NY Harbor, ${monthLong(s.spot_month)}`} color={SERIES.spot} highlight />
        <Kpi label={`Already locked in, next ${s.horizon_months} months`} value={pct(t.existing)} foot={`${mgal(t.Q - t.H)} gal still open`} color={POLICY.reported.color} />
        <Kpi label="Price to lock in a new hedge" value={`${usd(Math.min(...prices))}–${usd(Math.max(...prices))}`} foot="per gal, depends on the fuel month" />
        <Kpi label="If diesel moves $1.00/gal" value={`±${fmtM(t.Q - t.H)}`} foot={`on the open gallons, next ${s.horizon_months} months`} />
        <Kpi label="No new hedges · bad-year bill" value={fmtM(none.cvar)} foot="worst 1 in 20 years, all four scenarios" />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (<>
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1.9fr) minmax(0,1fr)' }}>{cards.held}{cards.bill}</div>
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1.9fr) minmax(0,1fr)', flexGrow: 1.35 }}>{cards.futures}{cards.made}</div>
      </>)}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> MTA has locked in {pct(t.existing)} of the next {s.horizon_months} months, leaving {mgal(t.Q - t.H)} gallons open, and its hedges run out after {monthLabel(positions.at(-1).month)}. By {monthLabel(sc.months.at(-1))} the four scenarios range from {usd(Math.min(...ends))} to {usd(Math.max(...ends))}/gal. With no new hedges, a bad year costs {fmtM(Math.min(...bills.map((b) => b.cvar)), 0)} to {fmtM(Math.max(...bills.map((b) => b.cvar)), 0)} depending on the scenario.
      </Takeaway>
    </>
  )
}
