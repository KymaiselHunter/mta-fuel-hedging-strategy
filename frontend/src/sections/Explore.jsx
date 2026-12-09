import { useEffect, useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway, Tip } from '../components/ui'
import { FilterBar, SelectChips, useMonthRange, useSelection, useViewModes, DIM } from '../components/Filters'
import { SERIES, POLICY, GOOD, BAD, INK, rgba } from '../theme'
import { usd, pct, monthLabel, monthLong, toDate } from '../format'

// 01 · Data. Dashboard filters (see components/Filters): one month range for every view and KPI (drag across a
// monthly chart, or the dropdowns), and a "hedging helped / cost" month selection that every monthly view highlights.
export default function Explore({ data, section, total, next, onNext }) {
  const { kpis: kpisAll, fred_history, source_rows } = data.explore
  const allMonths = data.explore.months
  const keys = allMonths.map((m) => m.month)
  const time = useMonthRange(keys, { outside: true }) // the 20-year chart can pick a window before/after the hedge data
  const outcome = useSelection() // 'helped' | 'cost'
  const modes = useViewModes() // full screen / spotlight (the ⋯ menu on each view)
  const focus = modes.focus
  const months = allMonths.slice(time.from, time.to + 1)
  const { meta } = data
  const [view, setView] = useState('prices')
  const [range, setRange] = useState('all')
  // KPIs for the months shown: the notebook's own values for all months, the same equal-month averages for a range.
  const mean = (f) => (months.length ? months.reduce((s, m) => s + f(m), 0) / months.length : null) // null shows as "–"
  const kpis = time.isAll ? kpisAll : {
    ...kpisAll, avg_spot: mean((m) => m.spot), avg_hedge: mean((m) => m.hedge), avg_coverage: mean((m) => m.coverage),
    months_hedge_helped: months.filter((m) => m.hedge < m.spot).length, months_hedge_cost: months.filter((m) => !(m.hedge < m.spot)).length,
  }
  const firstM = time.first, lastM = time.last
  const mo = (k) => (k === 1 ? '1 month' : `${k} months`)
  const kind = (m) => (m.hedge < m.spot ? 'helped' : 'cost')
  const lit = months.map((m) => (outcome.has(kind(m)) ? 1 : DIM))
  const filtersOn = !time.isAll || outcome.active
  const resetAll = () => { time.reset(); outcome.clear(); modes.clear() }
  const expandProps = (id, o) => modes.props(id, o)
  const none = months.length === 0 // a window with no hedge data (before Jan 2021 or after the last month)
  // Every monthly view uses the page's window, so they all line up (empty where there is no data).
  const xWin = time.xrange ? { range: time.xrange, autorange: false, type: 'date' } : {}
  // Clicking a green/red month toggles "helped" / "cost" in the page filter.
  const pickMonth = (pt) => months[pt.pointIndex] && outcome.toggle(kind(months[pt.pointIndex]))
  // Price lines can't dim month by month, so the selected months get a light band behind them.
  const prevMonth = (ym) => { const [y, m] = ym.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}` }
  const bands = outcome.active ? months.filter((m) => outcome.has(kind(m))).map((m) => ({
    type: 'rect', xref: 'x', yref: 'paper', x0: `${prevMonth(m.month)}-16`, x1: `${m.month}-15`, y0: 0, y1: 1, layer: 'below',
    fillcolor: rgba(kind(m) === 'helped' ? GOOD : BAD, 0.14), line: { width: 0 },
  })) : []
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
  const reportShown = reportMonths.filter((k) => k >= firstM && k <= lastM) // report months inside the page's range
  const steady = buys.filter((b) => b.fuel_months >= 10)
  const steadyShare = steady.length ? [...steady].map((b) => b.avg_share).sort((p, q) => p - q)[Math.floor(steady.length / 2)] : 0 // median, so the Nov 2026 catch-up doesn't skew it
  const hind = Object.fromEntries(data.hindsight.months.map((m) => [m.month, m]))
  const x = months.map((m) => toDate(m.month))
  const peak = months.reduce((a, b) => (b.spot > a.spot ? b : a), months[0] || allMonths[0])
  const helped = months.map((m) => m.hedge < m.spot)
  const gaps = months.map((m) => m.spot - m.hedge)
  const maxHelp = Math.max(0, ...gaps)
  const maxCost = Math.max(0, ...gaps.map((g) => -g))
  // Takeaway, all from the months shown: the hedge price range, and the years whose savings beat the worst cost.
  const hedgeLo = Math.min(...months.map((m) => m.hedge)), hedgeHi = Math.max(...months.map((m) => m.hedge))
  // Spike years: the year's average saving is more than twice the worst monthly cost.
  const byYear = months.reduce((acc, m) => { const y = m.month.slice(0, 4); (acc[y] ||= []).push(m.spot - m.hedge); return acc }, {})
  const bigYears = Object.keys(byYear).filter((y) => byYear[y].reduce((s, v) => s + v, 0) / byYear[y].length > 2 * maxCost)
  const listYears = (ys) => (ys.length > 1 ? `${ys.slice(0, -1).join(', ')} and ${ys.at(-1)}` : ys[0])
  const src = data.explore.sources
  const o = src?.older_reports, d = src?.open_data
  const span = (a, b) => (a === b ? monthLabel(a) : `${monthLabel(a)}–${monthLabel(b)}`)
  const n = (v) => v.toLocaleString()

  const priceTraces = view === 'prices' ? [
    { x, y: months.map((m) => m.spot), name: 'NY Harbor spot', type: 'scatter', mode: 'lines+markers', line: { color: SERIES.spot, width: 2 }, marker: { size: 6 }, hovertemplate: '%{y:$.2f}' },
    { x, y: months.map((m) => m.hedge), name: 'MTA hedge price', type: 'scatter', mode: 'lines', line: { color: SERIES.hedge, width: 2 }, hovertemplate: '%{y:$.2f}' },
    { x, y: months.map((m) => m.budget), name: 'Budget price', type: 'scatter', mode: 'lines', line: { color: SERIES.budget, width: 1.5, dash: 'dash' }, hovertemplate: '%{y:$.2f}' },
  ] : [
    { x, y: months.map((m) => m.spot - m.hedge), name: 'Spot − hedge', type: 'bar',
      marker: { color: helped.map((h) => (h ? GOOD : BAD)), opacity: lit }, hovertemplate: '%{y:$.2f}/gal' },
  ]
  const outcomeLegend = (k, label, color) => ({ label, color, box: true, on: outcome.sel.includes(k), dim: !outcome.has(k), onClick: () => outcome.toggle(k),
    title: 'Click to highlight these months in every chart; click again to clear' })

  // Shown on the monthly views when the window has no hedge data at all.
  const noData = { xref: 'paper', yref: 'paper', x: 0.5, y: 0.5, text: 'No MTA hedge data in this window', showarrow: false, font: { size: 12, color: INK.muted } }
  const histStart = { '1y': -12, '5y': -60, all: 0 }[range]
  const hist = fred_history.slice(histStart)
  const rangeText = time.isAll ? `${monthLabel(firstM)} – ${monthLabel(lastM)}` : time.label

  const priceCard = (
    <Card key="price" title="MTA hedge price vs. NY Harbor diesel spot"
      sub={`USD per gallon · ${months.length} evaluated fuel months · hover a month for exact values`}
      right={<Chips value={view} onChange={setView} options={[{ value: 'prices', label: 'Prices' }, { value: 'spread', label: 'Spread (spot − hedge)' }]} />}
      {...expandProps('price')}>
      {view === 'prices'
        ? <Legend items={[{ label: 'NY Harbor ULSD spot (FRED)', color: SERIES.spot }, { label: 'MTA avg hedge price', color: SERIES.hedge }, { label: 'Budget price', color: SERIES.budget, dash: true }]} />
        : <Legend items={[outcomeLegend('helped', 'Hedge cheaper than spot (helped)', GOOD), outcomeLegend('cost', 'Hedge dearer than spot (cost)', BAD)]} />}
      <Chart fill min={150} data={priceTraces} onRange={time.onRelayout} onSelect={view === 'spread' ? pickMonth : undefined} layout={{
        xaxis: xWin, yaxis: { tickprefix: '$', tickformat: '.2f' },
        shapes: view === 'prices' ? bands : [],
        annotations: none ? [noData] : view === 'prices' ? [{ x: toDate(peak.month), y: peak.spot, text: `Peak ${usd(peak.spot)}`, showarrow: true, arrowhead: 0, ax: -40, ay: -10, font: { size: 11, color: INK.text } }] : [],
      }} />
    </Card>
  )
  const helpCard = (
    <Card key="help" title="When did hedging help?" sub="Bar = share of fuel MTA had locked in. Green: locked price below market, so hedging saved money. Red: it cost money. Click green or red to highlight those months everywhere."
      {...expandProps('help')}>
      <Legend items={[outcomeLegend('helped', `Hedging saved money · ${mo(kpis.months_hedge_helped)}`, GOOD), outcomeLegend('cost', `Hedging cost money · ${mo(kpis.months_hedge_cost)}`, BAD)]} />
      <Chart fill min={90} onRange={time.onRelayout} onSelect={pickMonth} data={[{
        x, y: months.map((m) => m.coverage), type: 'bar', name: 'MTA coverage', marker: { color: helped.map((h) => (h ? GOOD : BAD)), opacity: lit },
        customdata: months.map((m) => [m.hedge, m.spot, hind[m.month] ? hind[m.month].gallons * (hind[m.month].unhedged - hind[m.month].reported) : null]),
        hovertemplate: 'MTA locked in %{y:.0%}<br>Locked price %{customdata[0]:$.2f} vs market %{customdata[1]:$.2f}<br>Saved vs not hedging: %{customdata[2]:$.3s}<extra></extra>',
      }]} layout={{ hovermode: 'closest', xaxis: xWin, yaxis: { tickformat: '.0%', range: [0, 0.6] }, margin: { l: 40, r: 8, t: 6, b: 28 }, annotations: none ? [noData] : [] }} />
      {!none && <div className="note fine-print" style={{ marginTop: 4 }}>
        {kpis.months_hedge_cost ? <>{kpis.months_hedge_cost === 1 ? 'The 1 costly month was small' : `The ${kpis.months_hedge_cost} costly months were small`} (up to {usd(maxCost)}/gal). </> : <>No month in {time.label} cost money. </>}
        {kpis.months_hedge_helped ? <>{kpis.months_hedge_helped === 1 ? 'The 1 helpful month was' : `The ${kpis.months_hedge_helped} helpful months were`}
          {maxHelp > 2 * maxCost ? ' large' : ''} (up to {usd(maxHelp)}/gal){bigYears.length ? `, the big ones in ${listYears(bigYears)}` : ''}.</> : <>No month in {time.label} saved money.</>}
      </div>}
    </Card>
  )
  const covCard = (
    <Card key="cov" title={covView === 'final' ? 'Hedge coverage' : 'What MTA bought each month'} sub={covView === 'final'
        ? 'Share of each month’s fuel hedged, as of the last report before the month'
        : `Gallons added in each monthly report. Usually ~${pct(steadyShare, 1)} of each of the next 11 or so months’ fuel.`}
      right={<Chips value={covView} onChange={setCovView} options={[{ value: 'final', label: 'Final' }, { value: 'buys', label: 'Bought' }]} />}
      {...expandProps('cov')}>
      {covView === 'final' ? (
        <Chart fill min={100} onRange={time.onRelayout} onSelect={pickMonth}
          data={[{ x, y: months.map((m) => m.coverage), type: 'bar', marker: { color: POLICY.reported.color, opacity: lit }, hovertemplate: '%{y:.0%} hedged<extra></extra>', name: 'Coverage' }]}
          layout={{ hovermode: 'closest', xaxis: { nticks: 4, ...xWin }, yaxis: { tickformat: '.0%', range: [0, 1] }, shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: 0.5, y1: 0.5, line: { color: INK.muted, dash: 'dash', width: 1 } }],
            annotations: [{ xref: 'paper', x: 1, y: 0.5, text: '50% target', showarrow: false, yshift: 9, xanchor: 'right', font: { size: 10 } }, ...(none ? [{ ...noData, y: 0.25 }] : [])] }} />
      ) : reportShown.length ? (
        <Chart fill min={100} onRange={time.onRelayout} data={[{
          x: reportShown.map(toDate), y: reportShown.map((k) => (buyBy[k] ? buyBy[k].gallons : null)), type: 'bar', name: 'Bought', marker: { color: POLICY.reported.color },
          customdata: reportShown.map((k) => (buyBy[k] ? [buyBy[k].fuel_months, buyBy[k].avg_share, buyBy[k].first ? `${monthLabel(buyBy[k].first)}–${monthLabel(buyBy[k].last)}` : 'none'] : [0, 0, 'no report'])),
          hovertemplate: '+%{y:.3s} gal<br>across %{customdata[0]} fuel months (%{customdata[2]})<br>≈ +%{customdata[1]:.1%} of each month’s fuel<extra></extra>',
        }]} layout={{ hovermode: 'closest', xaxis: { nticks: 4, ...xWin }, yaxis: { tickformat: '~s', ticksuffix: ' gal' }, margin: { l: 52, r: 8, t: 6, b: 28 },
          annotations: reportShown.filter((k) => !buyBy[k]).map((k) => ({ x: toDate(k), y: 0, yanchor: 'bottom', text: 'no<br>report', showarrow: false, font: { size: 9, color: INK.muted } })) }} />
      ) : <div className="note">No monthly report in {time.label}.</div>}
    </Card>
  )
  // 20-year context. The yellow band is fixed: the months that have MTA hedge data (Jan 2021 – Oct 2026).
  // With a page window (zoom or dropdowns) this view zooms to it like every other view, so the band shows how
  // much of the window has hedge data; dragging here can pick a window before or after the hedge data too.
  const spanMonths = (Date.parse(`${lastM}-01`) - Date.parse(`${firstM}-01`)) / 2.63e9
  const fredRange = time.isAll ? {} : { range: time.xrange || [`${prevMonth(firstM)}-16`, `${lastM}-15`], autorange: false, nticks: 4,
    ...(spanMonths <= 30 ? { tickformat: '%b ’%y' } : {}) }
  const fredCard = (
    <Card key="fred" title="NY Harbor diesel, 20 years" sub={`FRED MDFUELNYH · ${monthLong(fred_history[0].month)} – ${monthLong(fred_history.at(-1).month)} · yellow: months with MTA hedge data`}
      right={<Chips value={time.isAll ? range : ''} onChange={(v) => { setRange(v); time.reset() }} options={[{ value: '1y', label: '1Y' }, { value: '5y', label: '5Y' }, { value: 'all', label: 'All' }]} />}
      {...expandProps('fred')}>
      <Chart fill min={100} onRange={time.onRelayout} data={[{ x: (time.isAll ? hist : fred_history).map((h) => toDate(h.month)), y: (time.isAll ? hist : fred_history).map((h) => h.spot), type: 'scatter', mode: 'lines', line: { color: SERIES.spot, width: 1.5 }, hovertemplate: '%{y:$.2f}<extra></extra>', name: 'Spot' }]}
        layout={{ xaxis: fredRange, yaxis: { tickprefix: '$' }, shapes: [{ type: 'rect', xref: 'x', yref: 'paper', x0: `${prevMonth(keys[0])}-16`, x1: `${keys.at(-1)}-15`, y0: 0, y1: 1, fillcolor: INK.highlight, line: { width: 0 }, layer: 'below' }],
          annotations: [{ x: toDate(keys[0]), yref: 'paper', y: 1, text: 'Hedge data', showarrow: false, xanchor: 'left', yanchor: 'top', xshift: 2, font: { size: 10, color: INK.muted } }] }} />
    </Card>
  )
  const sourcesCard = (
    <Card key="src" title="Data and limitations" sub="Every count is computed by the notebook from the data it loaded." {...expandProps('src', { expand: false })}>
      {/* All counts come from the payload (explore.sources); nothing is typed in here. Hover ⓘ for missing report months. */}
      {src ? (
        <div className="sources">
          {/* Sources side by side: one column per hedge-position source, one row per fact */}
          <table className="t tight src-table">
            <thead><tr><th></th><th className="num">MTA monthly reports</th><th className="num">Open data (dips-jfpb)</th></tr></thead>
            <tbody>
              <tr><td>Reports · rows</td><td className="num">{o.reports} · {n(o.rows)}</td><td className="num">{d.reports} · {n(d.rows)}</td></tr>
              <tr><td>Report months</td><td className="num">{span(o.report_first, o.report_last)}</td><td className="num">{span(d.report_first, d.report_last)}</td></tr>
              <tr><td>Fuel months</td><td className="num">{span(o.fuel_first, o.fuel_last)}</td><td className="num">{span(d.fuel_first, d.fuel_last)}</td></tr>
              <tr><td>Exact · rounded<Tip text="Excel reports give exact values; PDF reports and the open data are rounded to the printed digits." /></td><td className="num">{o.exact_reports} Excel · {o.rounded_reports} PDF</td><td className="num">all rounded</td></tr>
              <tr><td>Missing months</td>
                <td className="num">{o.missing_report_months}<Tip text={`${o.files} report files downloaded${o.replaced_by_open_data.length ? `; ${o.replaced_by_open_data.map(monthLabel).join(' and ')} use the open data instead` : ''}. ${o.missing_report_months ? `No report on MTA’s site for ${o.missing_reports.map(monthLabel).join(', ')}. ` : ''}${o.flagged_rows} rows flagged as MTA price errors are kept but not used.`} /></td>
                <td className="num">{d.missing_report_months}{d.missing_report_months > 0 && <Tip text={`No report for ${d.missing_reports.map(monthLabel).join(', ')}. ${n(d.raw_rows)} raw rows before duplicates and conflicts.`} />}</td></tr>
            </tbody>
          </table>
          <div>→ <b>{src.combined.evaluated_months} evaluated fuel months</b> ({span(src.combined.first_month, src.combined.last_month)}) · {src.combined.open_positions} open positions<Tip text="Limits: positions are report snapshots, not trades; each month uses the latest report before it; costs are $/gal proxies, not invoices." /></div>
          <div><b>FRED</b> {src.fred.months} months of diesel prices ({span(src.fred.first, src.fred.last)}) · <b>Operations</b> {n(src.operations.rows)} rows</div>
        </div>
      ) : (
        <div className="sources">
          <div><b>MTA Fuel Hedging</b> · {source_rows.hedge_original} snapshot rows ({source_rows.hedge_distinct} distinct) → {meta.evaluated_months} evaluated months</div>
          <div><b>FRED MDFUELNYH</b> · {source_rows.fred_months} monthly NY Harbor ULSD prices</div>
          <div><b>MTA Statement of Operations</b> · {n(source_rows.operations)} rows</div>
        </div>
      )}
    </Card>
  )
  const cards = { price: priceCard, help: helpCard, cov: covCard, fred: fredCard }

  return (
    <>
      <SectionHead section={section} total={total} lede="How MTA's hedge prices compared with the diesel market"
        right={
          <FilterBar keys={keys} range={time} active={filtersOn} onReset={resetAll}
            hint="Drag across a monthly chart to zoom every chart · double-click to zoom out · click green/red to highlight">
            <SelectChips label="Months" selection={outcome} items={[{ key: 'helped', label: 'Hedging helped', color: GOOD }, { key: 'cost', label: 'Hedging cost', color: BAD }]} />
          </FilterBar>
        } />
      <div className="kpis">
        <Kpi label="Evaluated fuel months" value={months.length} foot={rangeText} />
        <Kpi label="Avg NY Harbor spot" value={usd(kpis.avg_spot)} foot={time.isAll ? 'per gallon, equal-month' : `per gallon · ${time.label}`} color={SERIES.spot} />
        <Kpi label="Avg MTA hedge price" value={usd(kpis.avg_hedge)} color={SERIES.hedge}
          foot={!time.isAll ? `per gallon · ${time.label}` : `per gallon, equal-month${kpis.last_hedge != null ? ` · ${monthLabel(kpis.last_hedge_month)}: ${usd(kpis.last_hedge)}` : ''}`} />
        <Kpi label="Avg reported coverage" value={pct(kpis.avg_coverage)} foot="near the 50% target" color={POLICY.reported.color} />
        <Kpi label="Open positions today" value={data.exposure.kpis.open_positions} foot={`${monthLong(meta.latest_report)} report`} />
      </div>

      {focus ? (
        <div className="grid fill">{cards[focus]}</div>
      ) : (
        <>
          <div className="grid fill explore-top" style={{ flexGrow: 1.1, gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1fr)' }}>{priceCard}{helpCard}</div>
          <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr) minmax(0,1.25fr)' }}>{covCard}{fredCard}{sourcesCard}</div>
        </>
      )}
      <Takeaway next={next} onNext={onNext}>
        {none ? (() => {
          // Nothing hedged to compare in this window: say so, and give the diesel price context from FRED.
          const f = fred_history.filter((h) => h.month >= firstM && h.month <= lastM)
          const avgF = f.length ? f.reduce((s, h) => s + h.spot, 0) / f.length : null
          return <><b>Takeaway.</b> {time.label} has no MTA hedge data: the hedge reports cover {monthLong(keys[0])} to {monthLong(keys.at(-1))} (the yellow band).
            {avgF != null && <> NY Harbor diesel averaged {usd(avgF)}/gal in this window.</>} Double-click a chart or press Reset filters to see all months.</>
        })() : <>
        <b>Takeaway.</b> From {monthLong(months[0].month)} to {monthLong(months.at(-1).month)}{time.win ? ` (the hedge data inside ${time.label})` : ''} MTA’s locked prices ran {usd(hedgeLo)}–{usd(hedgeHi)}/gal (average {usd(kpis.avg_hedge)}) while spot averaged {usd(kpis.avg_spot)}.
        Hedging {kpis.months_hedge_cost ? `cost a little in ${mo(kpis.months_hedge_cost)} (at most ${usd(maxCost)}/gal) and ` : ''}saved money in {kpis.months_hedge_helped}{bigYears.length ? `, most in the ${listYears(bigYears)} price spikes` : ''} (diesel peaked at {usd(peak.spot)} in {monthLong(peak.month)}).</>}
      </Takeaway>
    </>
  )
}
