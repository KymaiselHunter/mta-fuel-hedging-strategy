import { useEffect, useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Legend, SectionHead, Takeaway } from '../components/ui'
import { FilterBar, SelectChips, useMonthRange, useSelection, DIM } from '../components/Filters'
import { POLICY, INK, BAD, HINDSIGHT_ORDER as ORDER } from '../theme'
import { usd, pct, monthLabel, toDate } from '../format'

// 03 · Result: what the hindsight optimization (02) is worth next to the simple rules, per gallon and in dollars.
// All per-gallon values are notebook values. Dollars = estimated gallons (hedged ÷ reported coverage) × cost per gallon.
// Clicking a chart tells the assistant which chart is meant, and it offers questions about that chart.
//
// Dashboard filters (see components/Filters): one month range for every view (drag across a monthly chart,
// or the dropdowns), and a policy selection (chips, legend items or bars; several at once) that every view
// follows. The filters only choose which months and policies are shown; no number is recomputed differently.
const SHORT = { unhedged: 'Unhedged', reported: 'MTA actual', constant_50: 'Constant 50%', optimum: 'Perfect foresight' }
const HEDGED = ['reported', 'constant_50', 'optimum']
const BARX = { unhedged: 'Unhedged', reported: 'MTA<br>actual', constant_50: 'Constant<br>50%', optimum: 'Perfect<br>foresight' }
// Share of each month's fuel each policy locks in: MTA's reported coverage, the optimum's 0%/100%, or the rule's fixed share.
const COVERAGE = { unhedged: () => 0, reported: (m) => m.reported_coverage, constant_50: () => 0.5, optimum: (m) => m.optimum_coverage }
const musd = (v, d = 1) => (v == null ? '–' : `${v < 0 ? '−' : ''}$${Math.abs(v / 1e6).toFixed(d)}M`)

export default function Result({ data, section, total, setContext, next, onNext }) {
  const all = data.hindsight.months
  const keys = all.map((m) => m.month)
  const time = useMonthRange(keys)
  const pol = useSelection()
  const [unit, setUnit] = useState('usd')
  const [costUnit, setCostUnit] = useState('usd')
  const [covUnit, setCovUnit] = useState('pct')
  const [pick, setPick] = useState(null)
  const [focus, setFocus] = useState(null) // the one view enlarged to the whole page body, or null

  const { from, to } = time
  const months = all.slice(from, to + 1)
  const range = time.label
  const x = months.map((m) => toDate(m.month))
  const gallons = months.reduce((s, m) => s + m.gallons, 0)
  const avg = Object.fromEntries(ORDER.map((k) => [k, months.reduce((s, m) => s + m[k], 0) / months.length]))
  const dollars = Object.fromEntries(ORDER.map((k) => [k, months.reduce((s, m) => s + m.gallons * m[k], 0)]))
  const saved = (k) => dollars.unhedged - dollars[k] // positive = cheaper than not hedging
  const covs = months.map((m) => m.reported_coverage)
  const avgCov = covs.reduce((t, c) => t + c, 0) / covs.length, minCov = Math.min(...covs), maxCov = Math.max(...covs)
  // MTA spreads each month's hedge over many monthly reports. From the reports: about this share per report,
  // so the buying window is final coverage ÷ that share (about 12 reports). Perfect foresight is shown on the same
  // schedule and price (the model already prices every hedge at MTA's locked price): it just buys more, or nothing.
  const steadyBuys = (data.explore.purchases || []).filter((b) => b.fuel_months >= 10).map((b) => b.avg_share).sort((p, q) => p - q)
  const perReport = steadyBuys.length ? steadyBuys[Math.floor(steadyBuys.length / 2)] : 0.041
  const windowReports = Math.round(all.reduce((t, m) => t + m.reported_coverage, 0) / all.length / perReport)
  const monthsBetween = (a, b) => { const [ya, ma] = a.split('-').map(Number); const [yb, mb] = b.split('-').map(Number); return (yb - ya) * 12 + (mb - ma) }
  const steadyRows = (data.explore.purchases || []).filter((b) => b.fuel_months >= 10 && b.fuel_months <= 12)
  const med = (v) => [...v].sort((p, q) => p - q)[Math.floor(v.length / 2)]
  const leadNear = steadyRows.length ? med(steadyRows.map((b) => monthsBetween(b.report, b.first))) : 11
  const leadFar = leadNear + windowReports - 1 // ~12 reports ending ~11 months before the fuel month
  const shiftMonth = (ym, d) => { const [y, m] = ym.split('-').map(Number); const t = y * 12 + (m - 1) + d; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}` }
  const boughtWhen = (ym) => `${monthLabel(shiftMonth(ym, -leadFar))} – ${monthLabel(shiftMonth(ym, -leadNear))}`
  const avgHedged = months.reduce((t, m) => t + m.reported_coverage * m.gallons, 0) / months.length

  // Policy filter. Nothing selected = all policies. Bar charts dim what is left out (so it can still be clicked);
  // the monthly views show only the selected policies.
  const shown = ORDER.filter(pol.has)
  const dimmed = (k) => (pol.has(k) ? 1 : DIM)
  const polLabel = pol.active ? pol.sel.map((k) => SHORT[k]).join(' + ') : ''
  // Coverage view: MTA vs perfect foresight by default; with a policy filter, the selected policies.
  const covPolicies = pol.active ? ORDER.filter((k) => pol.sel.includes(k)) : ['reported', 'optimum']
  const filtersOn = !time.isAll || pol.active
  const resetAll = () => { time.reset(); pol.clear(); setFocus(null) }
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && focus) setFocus(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focus])

  // What the assistant offers for each chart once it is clicked.
  const scope = [range, polLabel].filter(Boolean).join(' · ')
  const questions = {
    avg: { label: `Average cost per gallon · ${scope}`, suggest: ['Why is perfect foresight so much cheaper per gallon?', 'Why are MTA actual and constant 50% so close?', 'What does the cost per gallon include?'] },
    total: { label: `Total fuel cost · ${scope}`, suggest: [`How are the dollars for ${range} estimated?`, 'Where do the gallon numbers come from?', 'Is this MTA’s whole fuel bill?'] },
    saved: { label: `Saved vs not hedging · ${scope}`, suggest: [saved('reported') < 0 ? `Why did MTA’s hedging cost money in ${range}?` : `How did MTA’s hedging save money in ${range}?`, 'Was hedging a mistake if it cost money?', 'Could MTA ever capture the perfect-foresight saving?'] },
    monthly: { label: `Monthly fuel cost · ${scope}`, suggest: ['Which month cost MTA the most?', 'Why did costs rise in 2026?', 'In which months did hedging pay off?'] },
    hedged: { label: `How much was hedged each month · ${scope}`, suggest: ['Why does MTA hedge about half its fuel every month?', 'Why does perfect foresight hedge all or nothing?', 'How much does MTA buy in each monthly report?'] },
  }
  useEffect(() => { setContext(pick ? questions[pick] : { label: scope, suggest: questions.saved.suggest }) }, [pick, from, to, polLabel])
  useEffect(() => () => setContext(null), [])
  // Clicking a view picks it for the assistant (a second click on the title row un-picks it).
  const pickProps = (id) => ({ onPick: (e) => setPick(pick === id && e?.target?.closest?.('.card-head') ? null : id), picked: pick === id })
  const expandProps = (id) => ({ onExpand: () => setFocus(focus === id ? null : id), expanded: focus === id })

  const barLayout = (max, min = 0, money = true) => ({
    hovermode: 'closest', margin: { l: 48, r: 6, t: 18, b: 34 }, xaxis: { tickangle: 0 },
    yaxis: { tickprefix: '$', tickformat: money ? '~s' : '.2f', zeroline: min < 0, zerolinecolor: INK.muted, range: [min, max] },
  })
  // Clicking a bar toggles that policy in the page's filter.
  const pickBar = (list) => (pt) => pol.toggle(list[pt.pointIndex])
  const legendItem = (k, extra = {}) => ({ label: SHORT[k], color: POLICY[k].color, on: pol.sel.includes(k), dim: !pol.has(k), onClick: () => pol.toggle(k), ...extra })

  const costCard = (
    <Card key="cost" title={costUnit === 'gal' ? 'Average cost per gallon' : 'Total fuel cost'}
      sub={costUnit === 'gal' ? `Each month counts equally · ${range}` : `${(gallons / 1e6).toFixed(1)}M estimated gallons × cost per gallon · ${range}`}
      right={<span onClick={(e) => e.stopPropagation()}><Chips value={costUnit} onChange={setCostUnit} options={[{ value: 'usd', label: '$ total' }, { value: 'gal', label: '$ / gal' }]} /></span>}
      {...pickProps(costUnit === 'gal' ? 'avg' : 'total')} {...expandProps('cost')}>
      <Chart fill locked min={110} onSelect={pickBar(ORDER)} data={[{
        x: ORDER.map((k) => BARX[k]), y: ORDER.map((k) => (costUnit === 'gal' ? avg[k] : dollars[k])), type: 'bar',
        marker: { color: ORDER.map((k) => POLICY[k].color), opacity: ORDER.map(dimmed) },
        text: ORDER.map((k) => (costUnit === 'gal' ? usd(avg[k], 3) : musd(dollars[k]))), textposition: 'outside', cliponaxis: false,
        hovertemplate: (costUnit === 'gal' ? '%{x}: %{y:$.3f}/gal' : '%{x}: %{text}') + '<br><i>click to filter the page</i><extra></extra>',
      }]} layout={barLayout(Math.max(...ORDER.map((k) => (costUnit === 'gal' ? avg[k] : dollars[k]))) * 1.18, 0, costUnit !== 'gal')} />
    </Card>
  )
  const savedCard = (
    <Card key="saved" title="Saved vs not hedging" sub="Above zero: cheaper than buying all fuel at market price. Red below zero: cost more." {...pickProps('saved')} {...expandProps('saved')}>
      <Chart fill locked min={110} onSelect={pickBar(HEDGED)} data={[{
        x: HEDGED.map((k) => BARX[k]), y: HEDGED.map(saved), type: 'bar',
        marker: { color: HEDGED.map((k) => (saved(k) >= 0 ? POLICY[k].color : BAD)), opacity: HEDGED.map(dimmed) },
        text: HEDGED.map((k) => `${saved(k) >= 0 ? 'saved' : 'cost'} ${musd(Math.abs(saved(k)))}`), textposition: 'outside', cliponaxis: false,
        hovertemplate: '%{x}: %{text}<br><i>click to filter the page</i><extra></extra>',
      }]} layout={(() => {
        const hi = Math.max(0, ...HEDGED.map(saved)), lo = Math.min(0, ...HEDGED.map(saved)), pad = (hi - lo) * 0.16
        return barLayout(hi + pad, lo < 0 ? lo - pad : 0)
      })()} />
    </Card>
  )
  const covName = { unhedged: 'Unhedged (0%)', reported: 'MTA actual', constant_50: 'Constant 50%', optimum: 'Perfect foresight' }
  const hedgedCard = (
    <Card key="hedged" title="How much was hedged each month"
      sub={covUnit === 'pct'
        ? `Each bar is a month of fuel use. MTA locked in ${pct(avgCov)} on average (${pct(minCov)}–${pct(maxCov)}); perfect foresight 100% or 0%. Hover for when it was bought.`
        : `Gallons locked in · MTA averaged ${(avgHedged / 1e6).toFixed(2)}M of ${(gallons / months.length / 1e6).toFixed(2)}M gallons a month.`}
      right={<span onClick={(e) => e.stopPropagation()}><Chips value={covUnit} onChange={setCovUnit} options={[{ value: 'pct', label: '% of fuel' }, { value: 'gal', label: 'Gallons' }]} /></span>}
      {...pickProps('hedged')} {...expandProps('hedged')}>
      <Legend items={[...covPolicies.map((k) => ({ ...legendItem(k, { box: true }), label: covName[k] })),
        ...(covUnit === 'gal' ? [{ label: 'All fuel used (est.)', color: INK.muted, dash: true }] : [])]} />
      <Chart fill min={100} onRange={time.onRelayout} onSelect={(pt) => covPolicies[pt.curveNumber] && pol.toggle(covPolicies[pt.curveNumber])} data={[
        ...covPolicies.map((k) => ({
          x, y: months.map((m) => (covUnit === 'pct' ? COVERAGE[k](m) : COVERAGE[k](m) * m.gallons)),
          customdata: months.map((m) => [COVERAGE[k](m) / windowReports, (COVERAGE[k](m) / windowReports) * m.gallons, boughtWhen(m.month)]),
          type: 'bar', name: covName[k], marker: { color: POLICY[k].color },
          hovertemplate: (covUnit === 'pct' ? '%{y:.0%} locked in' : '%{y:.3s} gal locked in')
            + `<br>≈ %{customdata[0]:.1%} (%{customdata[1]:.3s} gal) bought in each of ~${windowReports} monthly reports, %{customdata[2]}<extra>%{fullData.name}</extra>`,
        })),
        ...(covUnit === 'gal' ? [{ x, y: months.map((m) => m.gallons), type: 'scatter', mode: 'lines', name: 'All fuel used (est.)',
          line: { color: INK.muted, dash: 'dot', width: 1.5, shape: 'hvh' }, hovertemplate: '%{y:.3s} gal' }] : []),
      ]} layout={{ barmode: 'group', bargap: 0.25, bargroupgap: 0.05, yaxis: covUnit === 'pct' ? { tickformat: '.0%', range: [0, 1.05] } : { tickformat: '~s', ticksuffix: ' gal' } }} />
    </Card>
  )
  const monthlyCard = (
    <Card key="monthly" title="Monthly fuel cost by policy" sub={unit === 'usd' ? 'Estimated dollars each month · hover a month to compare' : 'Cost per gallon each month · hover a month to compare'}
      right={<span onClick={(e) => e.stopPropagation()}><Chips value={unit} onChange={setUnit} options={[{ value: 'usd', label: '$ total' }, { value: 'gal', label: '$ / gal' }]} /></span>}
      {...pickProps('monthly')} {...expandProps('monthly')}>
      <Legend items={ORDER.map((k) => legendItem(k, { dash: !!POLICY[k].dash }))} />
      <Chart fill min={100} onRange={time.onRelayout} data={shown.map((k) => ({
        x, y: months.map((m) => (unit === 'usd' ? m.gallons * m[k] : m[k])), name: SHORT[k], type: 'scatter', mode: 'lines+markers', marker: { size: months.length > 36 ? 4 : 6 },
        line: { color: POLICY[k].color, width: 2, dash: POLICY[k].dash }, hovertemplate: unit === 'usd' ? '%{y:$.3s}' : '%{y:$.3f}/gal',
      }))} layout={{ yaxis: unit === 'usd' ? { tickprefix: '$', tickformat: '~s' } : { tickprefix: '$', tickformat: '.2f' } }} />
    </Card>
  )
  const cards = { cost: costCard, saved: savedCard, hedged: hedgedCard, monthly: monthlyCard }

  return (
    <>
      <SectionHead section={section} total={total} lede="What hedging cost or saved MTA, per gallon and in dollars. Click any chart for questions about it in the assistant."
        tag={<span className="tag hind">Hindsight</span>}
        right={
          <FilterBar keys={keys} range={time} active={filtersOn} onReset={resetAll}
            hint="Drag across a monthly chart to zoom every chart · double-click to zoom out · click policies to filter">
            <SelectChips label="Policies" selection={pol} items={ORDER.map((k) => ({ key: k, label: SHORT[k], color: POLICY[k].color }))} />
          </FilterBar>
        } />
      <div className="banner hind"><b>Benchmark, not a strategy.</b> Perfect foresight uses prices nobody knew when hedges were placed, so it is the ceiling on what hedging could have done. Dollars are estimates: gallons × cost per gallon.</div>

      {focus ? (
        <div className="grid fill">{cards[focus]}</div>
      ) : (
        <>
          <div className="grid g-1-1 fill">{costCard}{savedCard}</div>
          <div className="grid g-1-1 fill">{hedgedCard}{monthlyCard}</div>
        </>
      )}
      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> For {range}, MTA’s fuel cost about {musd(dollars.reported)}. Its hedging {saved('reported') >= 0 ? `saved ${musd(saved('reported'))}` : `cost ${musd(-saved('reported'))} more`} compared with not hedging,
        and perfect foresight would have spent {musd(dollars.reported - dollars.optimum)} less than MTA. Nobody can see the future; the Backtest checks how close a real rule gets.
      </Takeaway>
    </>
  )
}
