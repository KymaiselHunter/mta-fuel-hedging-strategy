import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { SERIES, POLICY, GOOD, BAD, INK } from '../theme'
import { usd, pct, monthLabel, monthLong, toDate } from '../format'

export default function Explore({ data, section, total, next, onNext }) {
  const { months, kpis, fred_history, source_rows } = data.explore
  const { meta } = data
  const [view, setView] = useState('prices')
  const [range, setRange] = useState('all')
  // Hedge coverage card: final coverage per month, or what MTA bought in each monthly report.
  const [covView, setCovView] = useState('final')
  const buys = data.explore.purchases || []
  const reportMonths = (() => { // every month from the first to the last report, so a missing report shows as a gap
    if (!buys.length) return []
    const out = []; let [y, m] = buys[0].report.split('-').map(Number)
    const end = buys.at(-1).report
    for (;;) { const k = `${y}-${String(m).padStart(2, '0')}`; out.push(k); if (k === end) break; m += 1; if (m > 12) { m = 1; y += 1 } }
    return out
  })()
  const buyBy = Object.fromEntries(buys.map((b) => [b.report, b]))
  const steady = buys.filter((b) => b.fuel_months >= 10)
  const steadyShare = steady.length ? [...steady].map((b) => b.avg_share).sort((p, q) => p - q)[Math.floor(steady.length / 2)] : 0 // median, so the Nov 2026 catch-up doesn't skew it
  const hind = Object.fromEntries(data.hindsight.months.map((m) => [m.month, m]))
  const x = months.map((m) => toDate(m.month))
  const peak = months.reduce((a, b) => (b.spot > a.spot ? b : a))
  const helped = months.map((m) => m.hedge < m.spot)
  const gaps = months.map((m) => m.spot - m.hedge)
  const maxHelp = Math.max(0, ...gaps)
  const maxCost = Math.max(0, ...gaps.map((g) => -g))
  const firstBigHelp = months.find((m) => m.spot - m.hedge > maxCost)

  const priceTraces = view === 'prices' ? [
    { x, y: months.map((m) => m.spot), name: 'NY Harbor spot', type: 'scatter', mode: 'lines+markers', line: { color: SERIES.spot, width: 2 }, marker: { size: 6 }, hovertemplate: '%{y:$.2f}' },
    { x, y: months.map((m) => m.hedge), name: 'MTA hedge price', type: 'scatter', mode: 'lines', line: { color: SERIES.hedge, width: 2 }, hovertemplate: '%{y:$.2f}' },
    { x, y: months.map((m) => m.budget), name: 'Budget price', type: 'scatter', mode: 'lines', line: { color: SERIES.budget, width: 1.5, dash: 'dash' }, hovertemplate: '%{y:$.2f}' },
  ] : [
    { x, y: months.map((m) => m.spot - m.hedge), name: 'Spot − hedge', type: 'bar',
      marker: { color: helped.map((h) => (h ? GOOD : BAD)) }, hovertemplate: '%{y:$.2f}/gal' },
  ]

  const histStart = { '1y': -12, '5y': -60, all: 0 }[range]
  const hist = fred_history.slice(histStart)

  return (
    <>
      <SectionHead section={section} total={total} lede="How MTA's hedge prices compared with the diesel market"
        right={<span className="pill">{monthLong(meta.first_month)} – {monthLong(meta.last_month)}</span>} />
      <div className="kpis">
        <Kpi label="Evaluated fuel months" value={meta.evaluated_months} foot={`${monthLabel(meta.first_month)} – ${monthLabel(meta.last_month)}`} />
        <Kpi label="Avg NY Harbor spot" value={usd(kpis.avg_spot)} foot="per gallon, equal-month" color={SERIES.spot} />
        <Kpi label="Avg MTA hedge price" value={usd(kpis.avg_hedge)} foot="per gallon" color={SERIES.hedge} />
        <Kpi label="Avg reported coverage" value={pct(kpis.avg_coverage)} foot="near the 50% target" color={POLICY.reported.color} />
        <Kpi label="Open positions today" value={data.exposure.kpis.open_positions} foot={`${monthLong(meta.latest_report)} report`} />
      </div>

      <div className="grid fill" style={{ flexGrow: 1.25, gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1fr)' }}>
        <Card title="MTA hedge price vs. NY Harbor diesel spot"
          sub={`USD per gallon · ${meta.evaluated_months} evaluated fuel months · hover a month for exact values`}
          right={<Chips value={view} onChange={setView} options={[{ value: 'prices', label: 'Prices' }, { value: 'spread', label: 'Spread (spot − hedge)' }]} />}>
          {view === 'prices'
            ? <Legend items={[{ label: 'NY Harbor ULSD spot (FRED)', color: SERIES.spot }, { label: 'MTA avg hedge price', color: SERIES.hedge }, { label: 'Budget price', color: SERIES.budget, dash: true }]} />
            : <Legend items={[{ label: 'Hedge cheaper than spot (helped)', color: GOOD, box: true }, { label: 'Hedge dearer than spot (cost)', color: BAD, box: true }]} />}
          <Chart fill min={150} data={priceTraces} layout={{
            yaxis: { tickprefix: '$', tickformat: '.2f' },
            annotations: view === 'prices' ? [{ x: toDate(peak.month), y: peak.spot, text: `Peak ${usd(peak.spot)}`, showarrow: true, arrowhead: 0, ax: -40, ay: -10, font: { size: 11, color: INK.text } }] : [],
          }} />
        </Card>
        <Card title="When did hedging help?" sub="Bar = share of fuel MTA had locked in. Green: locked price below market, so hedging saved money. Red: it cost money.">
          <Legend items={[{ label: `Hedging saved money · ${kpis.months_hedge_helped} months`, color: GOOD, box: true }, { label: `Hedging cost money · ${kpis.months_hedge_cost} months`, color: BAD, box: true }]} />
          <Chart fill min={90} data={[{
            x, y: months.map((m) => m.coverage), type: 'bar', name: 'MTA coverage', marker: { color: helped.map((h) => (h ? GOOD : BAD)) },
            customdata: months.map((m) => [m.hedge, m.spot, hind[m.month] ? hind[m.month].gallons * (hind[m.month].unhedged - hind[m.month].reported) : null]),
            hovertemplate: 'MTA locked in %{y:.0%}<br>Locked price %{customdata[0]:$.2f} vs market %{customdata[1]:$.2f}<br>Saved vs not hedging: %{customdata[2]:$.3s}<extra></extra>',
          }]} layout={{ hovermode: 'closest', yaxis: { tickformat: '.0%', range: [0, 0.6] }, margin: { l: 40, r: 8, t: 6, b: 28 } }} />
          <div className="note" style={{ marginTop: 4 }}>
            The {kpis.months_hedge_cost} costly months were small (up to {usd(maxCost)}/gal). The {kpis.months_hedge_helped} helpful months were
            {maxHelp > 2 * maxCost ? ' large' : ''} (up to {usd(maxHelp)}/gal){firstBigHelp ? `, the big ones starting ${monthLong(firstBigHelp.month)}` : ''}.
          </div>
        </Card>
      </div>

      <div className="grid g-1-1-1 fill">
        <Card title={covView === 'final' ? 'Hedge coverage' : 'What MTA bought each month'} sub={covView === 'final'
            ? 'Share of each month’s fuel hedged, as of the last report before the month'
            : `Gallons added in each monthly report. Usually ~${pct(steadyShare, 1)} of each of the next 11 or so months’ fuel.`}
          right={<Chips value={covView} onChange={setCovView} options={[{ value: 'final', label: 'Final' }, { value: 'buys', label: 'Bought' }]} />}>
          {covView === 'final' ? (
            <Chart fill min={100} data={[{ x, y: months.map((m) => m.coverage), type: 'bar', marker: { color: POLICY.reported.color }, hovertemplate: '%{y:.0%} hedged<extra></extra>', name: 'Coverage' }]}
              layout={{ hovermode: 'closest', yaxis: { tickformat: '.0%', range: [0, 1] }, shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: 0.5, y1: 0.5, line: { color: INK.muted, dash: 'dash', width: 1 } }],
                annotations: [{ xref: 'paper', x: 1, y: 0.5, text: '50% target', showarrow: false, yshift: 9, xanchor: 'right', font: { size: 10 } }] }} />
          ) : (
            <Chart fill min={100} data={[{
              x: reportMonths.map(toDate), y: reportMonths.map((k) => (buyBy[k] ? buyBy[k].gallons : null)), type: 'bar', name: 'Bought', marker: { color: POLICY.reported.color },
              customdata: reportMonths.map((k) => (buyBy[k] ? [buyBy[k].fuel_months, buyBy[k].avg_share, buyBy[k].first ? `${monthLabel(buyBy[k].first)}–${monthLabel(buyBy[k].last)}` : 'none'] : [0, 0, 'no report'])),
              hovertemplate: '+%{y:.3s} gal<br>across %{customdata[0]} fuel months (%{customdata[2]})<br>≈ +%{customdata[1]:.1%} of each month’s fuel<extra></extra>',
            }]} layout={{ hovermode: 'closest', yaxis: { tickformat: '~s', ticksuffix: ' gal' }, margin: { l: 52, r: 8, t: 6, b: 28 },
              annotations: reportMonths.filter((k) => !buyBy[k]).map((k) => ({ x: toDate(k), y: 0, yanchor: 'bottom', text: 'no<br>report', showarrow: false, font: { size: 9, color: INK.muted } })) }} />
          )}
        </Card>
        <Card title="NY Harbor diesel, 20 years" sub={`FRED MDFUELNYH · ${monthLong(fred_history[0].month)} – ${monthLong(fred_history.at(-1).month)}`}
          right={<Chips value={range} onChange={setRange} options={[{ value: '1y', label: '1Y' }, { value: '5y', label: '5Y' }, { value: 'all', label: 'All' }]} />}>
          <Chart fill min={100} data={[{ x: hist.map((h) => toDate(h.month)), y: hist.map((h) => h.spot), type: 'scatter', mode: 'lines', line: { color: SERIES.spot, width: 1.5 }, hovertemplate: '%{y:$.2f}<extra></extra>', name: 'Spot' }]}
            layout={{ yaxis: { tickprefix: '$' }, shapes: [{ type: 'rect', xref: 'x', yref: 'paper', x0: toDate(meta.first_month), x1: toDate(meta.last_month), y0: 0, y1: 1, fillcolor: INK.highlight, line: { width: 0 } }],
              annotations: [{ x: toDate(meta.first_month), yref: 'paper', y: 1, text: 'Model window', showarrow: false, xanchor: 'right', font: { size: 10, color: INK.muted } }] }} />
        </Card>
        <Card title="Data and limitations" sub="What the data can and can't tell us">
          <div className="scroll">
          <div className="formula" style={{ marginBottom: 6 }}><b>MTA Fuel Hedging</b><br />{source_rows.hedge_original} snapshot rows ({source_rows.hedge_distinct} distinct) → {meta.evaluated_months} evaluated months, {data.exposure.kpis.open_positions} open positions</div>
          <div className="formula" style={{ marginBottom: 6 }}><b>FRED MDFUELNYH</b><br />{source_rows.fred_months} monthly NY Harbor ULSD prices (proxy for MTA's market price)</div>
          <div className="formula" style={{ marginBottom: 6 }}><b>MTA Statement of Operations</b><br />{source_rows.operations.toLocaleString()} rows · fuel expense context and budget cap</div>
          <ul className="list">
            <li>Positions are aggregate report snapshots, not individual trades.</li>
            <li>Each month uses the latest report before it.</li>
            <li>Costs are equal-month $/gal proxies, not invoices.</li>
          </ul>
          </div>
        </Card>
      </div>
      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> Hedges locked near {usd(kpis.avg_hedge)} cost a little in calm months and paid off heavily when diesel spiked to {usd(peak.spot)} in {monthLong(peak.month)}.
      </Takeaway>
    </>
  )
}
