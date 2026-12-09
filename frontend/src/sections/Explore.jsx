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
  // Hedge build-up: how one fuel month's coverage was bought over the monthly reports before it.
  const [covView, setCovView] = useState('final')
  const [fm, setFm] = useState(months.find((m) => m.month === '2026-06')?.month || months.at(-1).month)
  const history = data.explore.build_up?.[fm] || []
  const steps = history.map((r, i) => ({ ...r, added: i === 0 ? 0 : Math.max(0, (r.hedged - history[i - 1].hedged) / r.expected) }))
  const buys = steps.filter((r) => r.added > 0)
  const avgAdd = buys.length ? buys.reduce((t, r) => t + r.added, 0) / buys.length : 0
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

      <div className="grid g-2-1 fill" style={{ flexGrow: 1.25 }}>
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
        <Card title="When did hedging help?" sub="Green = hedge cheaper than spot that month. Darker = bigger gap.">
          <div style={{ display: 'flex', gap: 3, margin: '8px 0 4px' }}>
            {months.map((m, i) => (
              <div key={m.month} title={`${monthLong(m.month)}: spot ${usd(m.spot)}, hedge ${usd(m.hedge)}`}
                style={{ flex: 1, height: 34, borderRadius: 3, background: helped[i] ? GOOD : BAD, opacity: 0.35 + Math.min(Math.abs(m.spot - m.hedge) / 1.5, 0.65),
                  color: '#fff', fontSize: 9, fontWeight: 700, display: 'grid', placeItems: 'end center', paddingBottom: 3 }}>
                {monthLabel(m.month)[0]}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: INK.faint }}>
            <span>{monthLabel(months[0].month)}</span><span>{monthLabel(months.at(-1).month)}</span>
          </div>
          <div className="split" style={{ marginTop: 8 }}>
            <div><b style={{ color: GOOD }}>{kpis.months_hedge_helped} months</b><div className="sub">hedge price below spot → hedging saved money</div></div>
            <div><b style={{ color: BAD }}>{kpis.months_hedge_cost} months</b><div className="sub">hedge price above spot → hedging added cost</div></div>
          </div>
          <div className="note" style={{ marginTop: 8 }}>
            The {kpis.months_hedge_cost} costly months were small (up to {usd(maxCost)}/gal). The {kpis.months_hedge_helped} helpful months were
            {maxHelp > 2 * maxCost ? ' large' : ''} (up to {usd(maxHelp)}/gal){firstBigHelp ? `, the big ones starting ${monthLong(firstBigHelp.month)}` : ''}.
          </div>
        </Card>
      </div>

      <div className="grid g-1-1-1 fill">
        <Card title="Hedge coverage" sub={covView === 'final'
            ? 'Share of each month’s fuel hedged, as of the last report before the month'
            : 'Line: coverage so far. Bars: % of the month’s fuel bought in that report.'}
          right={<Chips value={covView} onChange={setCovView} options={[{ value: 'final', label: 'Final' }, { value: 'build', label: 'Build-up' }]} />}>
          {covView === 'final' ? (
            <Chart fill min={100} data={[{ x, y: months.map((m) => m.coverage), type: 'bar', marker: { color: POLICY.reported.color }, hovertemplate: '%{y:.0%} hedged<extra></extra>', name: 'Coverage' }]}
              layout={{ hovermode: 'closest', yaxis: { tickformat: '.0%', range: [0, 1] }, shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: 0.5, y1: 0.5, line: { color: INK.muted, dash: 'dash', width: 1 } }],
                annotations: [{ xref: 'paper', x: 1, y: 0.5, text: '50% target', showarrow: false, yshift: 9, xanchor: 'right', font: { size: 10 } }] }} />
          ) : (
            <>
              <div className="range" style={{ marginBottom: 4 }}>
                <span>Fuel month</span>
                <select value={fm} onChange={(e) => setFm(e.target.value)} aria-label="Fuel month">
                  {months.map((m) => <option key={m.month} value={m.month}>{monthLong(m.month)}</option>)}
                </select>
                <span>{buys.length} purchases · avg +{pct(avgAdd, 1)} each</span>
              </div>
              <Chart fill min={90} data={[
                { x: steps.map((r) => `${r.lead} mo`), y: steps.map((r) => r.added), type: 'bar', name: 'Bought this report', marker: { color: POLICY.reported.color },
                  customdata: steps.map((r) => [monthLabel(r.report), r.hedged]), hovertemplate: 'Report %{customdata[0]}<br>Bought +%{y:.1%} of the month’s fuel<extra></extra>' },
                { x: steps.map((r) => `${r.lead} mo`), y: steps.map((r) => r.coverage), type: 'scatter', mode: 'lines+markers', name: 'Coverage so far',
                  line: { color: INK.text, width: 2, shape: 'hv' }, marker: { size: 4, color: INK.text },
                  customdata: steps.map((r) => [monthLabel(r.report), r.hedged]), hovertemplate: 'Report %{customdata[0]}<br>%{y:.0%} hedged · %{customdata[1]:.3s} gal<extra></extra>' },
              ]} layout={{ hovermode: 'closest', xaxis: { title: { text: 'months before the fuel month', font: { size: 10 } }, tickangle: 0, nticks: 8 },
                yaxis: { tickformat: '.0%', range: [0, Math.max(0.6, ...steps.map((r) => r.coverage)) * 1.1] }, margin: { l: 40, r: 8, t: 6, b: 40 } }} />
            </>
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
