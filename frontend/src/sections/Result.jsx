import { useEffect, useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, INK, GOOD, BAD, HINDSIGHT_ORDER as ORDER } from '../theme'
import { usd, pct, monthLabel, toDate } from '../format'

// 03 · Result: what the hindsight optimization (02) is worth next to the simple rules, per gallon and in dollars.
// All per-gallon values are notebook values. Dollars = estimated gallons (hedged ÷ reported coverage) × cost per gallon.
// Clicking a chart tells the assistant which chart is meant, and it offers questions about that chart.
const SHORT = { unhedged: 'Unhedged', reported: 'MTA actual', constant_50: 'Constant 50%', optimum: 'Perfect foresight' }
const HEDGED = ['reported', 'constant_50', 'optimum']
const BARX = { unhedged: 'Unhedged', reported: 'MTA<br>actual', constant_50: 'Constant<br>50%', optimum: 'Perfect<br>foresight' }
const musd = (v, d = 1) => (v == null ? '–' : `${v < 0 ? '−' : ''}$${Math.abs(v / 1e6).toFixed(d)}M`)

export default function Result({ data, section, total, setContext, next, onNext }) {
  const all = data.hindsight.months
  const last = all.length - 1
  const [from, setFrom] = useState(0)
  const [to, setTo] = useState(last)
  const [unit, setUnit] = useState('usd')
  const [costUnit, setCostUnit] = useState('usd')
  const [covUnit, setCovUnit] = useState('pct')
  const [pick, setPick] = useState(null)

  const months = all.slice(from, to + 1)
  const range = from === 0 && to === last ? `all ${all.length} months` : `${monthLabel(all[from].month)} – ${monthLabel(all[to].month)}`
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

  // Range presets. MTA's fiscal year is the calendar year.
  const years = [...new Set(all.map((m) => m.month.slice(0, 4)))]
  const span = (y) => [all.findIndex((m) => m.month.startsWith(y)), last - [...all].reverse().findIndex((m) => m.month.startsWith(y))]
  const preset = (y) => { const [a, b] = y === 'all' ? [0, last] : span(y); setFrom(a); setTo(b) }
  const presetValue = from === 0 && to === last ? 'all' : years.find((y) => { const [a, b] = span(y); return a === from && b === to }) || ''

  // What the assistant offers for each chart once it is clicked.
  const questions = {
    avg: { label: `Average cost per gallon · ${range}`, suggest: ['Why is perfect foresight so much cheaper per gallon?', 'Why are MTA actual and constant 50% so close?', 'What does the cost per gallon include?'] },
    total: { label: `Total fuel cost · ${range}`, suggest: [`How are the dollars for ${range} estimated?`, 'Where do the gallon numbers come from?', 'Is this MTA’s whole fuel bill?'] },
    saved: { label: `Saved vs not hedging · ${range}`, suggest: [saved('reported') < 0 ? `Why did MTA’s hedging cost money in ${range}?` : `How did MTA’s hedging save money in ${range}?`, 'Was hedging a mistake if it cost money?', 'Could MTA ever capture the perfect-foresight saving?'] },
    monthly: { label: `Monthly fuel cost · ${range}`, suggest: ['Which month cost MTA the most?', 'Why did costs rise in 2026?', 'In which months did hedging pay off?'] },
    hedged: { label: `How much was hedged each month · ${range}`, suggest: ['Why does MTA hedge about half its fuel every month?', 'Why does perfect foresight hedge all or nothing?', 'How much does MTA buy in each monthly report?'] },
  }
  useEffect(() => { setContext(pick ? questions[pick] : { label: range, suggest: questions.saved.suggest }) }, [pick, from, to])
  useEffect(() => () => setContext(null), [])
  const pickProps = (id) => ({ onPick: () => setPick(pick === id ? null : id), picked: pick === id })

  const sel = (v, set, lo, hi) => (
    <select value={v} onChange={(e) => set(+e.target.value)} aria-label={set === setFrom ? 'From month' : 'To month'}>
      {all.map((m, i) => <option key={m.month} value={i} disabled={i < lo || i > hi}>{monthLabel(m.month)}</option>)}
    </select>
  )
  const barLayout = (max, min = 0, money = true) => ({
    hovermode: 'closest', margin: { l: 48, r: 6, t: 18, b: 34 }, xaxis: { tickangle: 0 },
    yaxis: { tickprefix: '$', tickformat: money ? '~s' : '.2f', zeroline: min < 0, zerolinecolor: INK.muted, range: [min, max] },
  })

  return (
    <>
      <SectionHead section={section} total={total} lede="What hedging cost or saved MTA, per gallon and in dollars. Click any chart for questions about it in the assistant."
        tag={<span className="tag hind">Hindsight</span>}
        right={
          // One compact row that never wraps: a year preset dropdown, then the exact month range.
          <div className="range">
            <select value={presetValue} onChange={(e) => e.target.value && preset(e.target.value)} aria-label="Year">
              <option value="all">All years</option>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
              {presetValue === '' && <option value="">Custom</option>}
            </select>
            {sel(from, setFrom, 0, to)}<span>to</span>{sel(to, setTo, from, last)}
          </div>
        } />
      <div className="banner hind"><b>Benchmark, not a strategy.</b> Perfect foresight uses prices nobody knew when hedges were placed, so it is the ceiling on what hedging could have done. Dollars are estimates: gallons × cost per gallon.</div>

      <div className="grid g-1-1 fill">
        <Card title={costUnit === 'gal' ? 'Average cost per gallon' : 'Total fuel cost'}
          sub={costUnit === 'gal' ? `Each month counts equally · ${range}` : `${(gallons / 1e6).toFixed(1)}M estimated gallons × cost per gallon · ${range}`}
          right={<span onClick={(e) => e.stopPropagation()}><Chips value={costUnit} onChange={setCostUnit} options={[{ value: 'usd', label: '$ total' }, { value: 'gal', label: '$ / gal' }]} /></span>}
          {...pickProps(costUnit === 'gal' ? 'avg' : 'total')}>
          <Chart fill min={110} data={[{
            x: ORDER.map((k) => BARX[k]), y: ORDER.map((k) => (costUnit === 'gal' ? avg[k] : dollars[k])), type: 'bar', marker: { color: ORDER.map((k) => POLICY[k].color) },
            text: ORDER.map((k) => (costUnit === 'gal' ? usd(avg[k], 3) : musd(dollars[k]))), textposition: 'outside', cliponaxis: false,
            hovertemplate: costUnit === 'gal' ? '%{x}: %{y:$.3f}/gal<extra></extra>' : '%{x}: %{text}<extra></extra>',
          }]} layout={barLayout(Math.max(...ORDER.map((k) => (costUnit === 'gal' ? avg[k] : dollars[k]))) * 1.18, 0, costUnit !== 'gal')} />
        </Card>
        <Card title="Saved vs not hedging" sub="Above zero: cheaper than buying all fuel at market price. Red below zero: cost more." {...pickProps('saved')}>
          <Chart fill min={110} data={[{
            x: HEDGED.map((k) => BARX[k]), y: HEDGED.map(saved), type: 'bar', marker: { color: HEDGED.map((k) => (saved(k) >= 0 ? POLICY[k].color : BAD)) },
            text: HEDGED.map((k) => `${saved(k) >= 0 ? 'saved' : 'cost'} ${musd(Math.abs(saved(k)))}`), textposition: 'outside', cliponaxis: false,
            hovertemplate: '%{x}: %{text}<extra></extra>',
          }]} layout={(() => {
            const hi = Math.max(0, ...HEDGED.map(saved)), lo = Math.min(0, ...HEDGED.map(saved)), pad = (hi - lo) * 0.16
            return barLayout(hi + pad, lo < 0 ? lo - pad : 0)
          })()} />
        </Card>
      </div>

      <div className="grid g-1-1 fill">
        <Card title="How much was hedged each month"
          sub={covUnit === 'pct'
            ? `Each bar is a month of fuel use. MTA locked in ${pct(avgCov)} on average (${pct(minCov)}–${pct(maxCov)}); perfect foresight 100% or 0%. Hover for when it was bought.`
            : `Gallons locked in · MTA averaged ${(avgHedged / 1e6).toFixed(2)}M of ${(gallons / months.length / 1e6).toFixed(2)}M gallons a month.`}
          right={<span onClick={(e) => e.stopPropagation()}><Chips value={covUnit} onChange={setCovUnit} options={[{ value: 'pct', label: '% of fuel' }, { value: 'gal', label: 'Gallons' }]} /></span>}
          {...pickProps('hedged')}>
          <Legend items={[{ label: 'MTA actual', color: POLICY.reported.color, box: true }, { label: 'Perfect foresight', color: POLICY.optimum.color, box: true },
            ...(covUnit === 'gal' ? [{ label: 'All fuel used (est.)', color: INK.muted, dash: true }] : [])]} />
          <Chart fill min={100} data={[
            ...['reported_coverage', 'optimum_coverage'].map((c) => ({
              x, y: months.map((m) => (covUnit === 'pct' ? m[c] : m[c] * m.gallons)),
              customdata: months.map((m) => [m[c] / windowReports, (m[c] / windowReports) * m.gallons, boughtWhen(m.month)]),
              type: 'bar', name: c === 'reported_coverage' ? 'MTA actual' : 'Perfect foresight',
              marker: { color: c === 'reported_coverage' ? POLICY.reported.color : POLICY.optimum.color },
              hovertemplate: (covUnit === 'pct' ? '%{y:.0%} locked in' : '%{y:.3s} gal locked in')
                + `<br>≈ %{customdata[0]:.1%} (%{customdata[1]:.3s} gal) bought in each of ~${windowReports} monthly reports, %{customdata[2]}<extra>%{fullData.name}</extra>`,
            })),
            ...(covUnit === 'gal' ? [{ x, y: months.map((m) => m.gallons), type: 'scatter', mode: 'lines', name: 'All fuel used (est.)',
              line: { color: INK.muted, dash: 'dot', width: 1.5, shape: 'hvh' }, hovertemplate: '%{y:.3s} gal' }] : []),
          ]} layout={{ barmode: 'group', bargap: 0.25, bargroupgap: 0.05, yaxis: covUnit === 'pct' ? { tickformat: '.0%', range: [0, 1.05] } : { tickformat: '~s', ticksuffix: ' gal' } }} />
        </Card>
        <Card title="Monthly fuel cost by policy" sub={unit === 'usd' ? 'Estimated dollars each month · hover a month to compare' : 'Cost per gallon each month · hover a month to compare'}
          right={<span onClick={(e) => e.stopPropagation()}><Chips value={unit} onChange={setUnit} options={[{ value: 'usd', label: '$ total' }, { value: 'gal', label: '$ / gal' }]} /></span>} {...pickProps('monthly')}>
          <Legend items={ORDER.map((k) => ({ label: SHORT[k], color: POLICY[k].color, dash: !!POLICY[k].dash }))} />
          <Chart fill min={100} data={ORDER.map((k) => ({
            x, y: months.map((m) => (unit === 'usd' ? m.gallons * m[k] : m[k])), name: SHORT[k], type: 'scatter', mode: 'lines+markers', marker: { size: 4 },
            line: { color: POLICY[k].color, width: 2, dash: POLICY[k].dash }, hovertemplate: unit === 'usd' ? '%{y:$.3s}' : '%{y:$.3f}/gal',
          }))} layout={{ yaxis: unit === 'usd' ? { tickprefix: '$', tickformat: '~s' } : { tickprefix: '$', tickformat: '.2f' } }} />
        </Card>
      </div>
      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> For {range}, MTA’s fuel cost about {musd(dollars.reported)}. Its hedging {saved('reported') >= 0 ? `saved ${musd(saved('reported'))}` : `cost ${musd(-saved('reported'))} more`} compared with not hedging,
        and perfect foresight would have spent {musd(dollars.reported - dollars.optimum)} less than MTA. Nobody can see the future; the Backtest checks how close a real rule gets.
      </Takeaway>
    </>
  )
}
