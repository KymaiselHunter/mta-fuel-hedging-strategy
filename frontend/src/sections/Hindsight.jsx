import { useEffect, useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway, Tabs } from '../components/ui'
import { POLICY, INK, GOOD, BAD, HINDSIGHT_ORDER as ORDER } from '../theme'
import { usd, pct, monthLong, toDate } from '../format'
import HindsightMonth from './HindsightMonth'
import ModelSheet from './ModelSheet'

const TABS = [{ value: 'overview', label: 'Overview' }, { value: 'month', label: 'Month by month' }, { value: 'sheet', label: 'Model sheet' }]
const LEDE = {
  overview: 'The best possible coverage, if MTA had known prices in advance',
  month: 'Pick any month to see what perfect foresight would have done, and why',
  sheet: 'The optimization laid out like the class Excel models: inputs, decisions, constraints, objective',
}

export default function Hindsight(props) {
  const { data, section, total, setContext } = props
  const { months } = data.hindsight
  const [tab, setTab] = useState(() => sessionStorage.getItem('fh-hind-tab') || 'overview')
  // One selected month for both detail tabs (March 2026, when the spike began, if present).
  const [sel, setSel] = useState(() => { const i = months.findIndex((m) => m.month === '2026-03'); return i >= 0 ? i : months.length - 1 })
  const [sheetAll, setSheetAll] = useState(false)
  const m = months[sel]
  const label = monthLong(m.month)

  useEffect(() => { sessionStorage.setItem('fh-hind-tab', tab) }, [tab])

  // Tell the assistant which month is open, with month-specific suggestions.
  useEffect(() => {
    if (tab === 'overview') { setContext(null); return }
    const upper = data.hindsight.bounds[1]
    const isUpper = m.optimum_coverage === upper
    const other = months.find((x, i) => i > sel && (x.optimum_coverage === upper) !== isUpper)
    if (tab === 'month') {
      setContext({ label, suggest: [`Why is ${label} a ${pct(m.optimum_coverage)} month?`, 'How much did MTA leave on the table here?',
        other ? `Show me the next month where ${pct(other.optimum_coverage)} wins` : 'Is there any later month where the answer flips?'] })
    } else {
      const flip = months.find((x) => (x.optimum_coverage === upper) !== isUpper)
      setContext({ label: `Model sheet${sheetAll ? '' : ` · ${label}`}`, suggest: ['Which cells does Solver change?',
        flip ? `Why is ${monthLong(m.month).split(' ')[0]} ${pct(m.optimum_coverage)} but ${monthLong(flip.month).split(' ')[0]} ${pct(flip.optimum_coverage)}?` : 'Why is every month the same answer?',
        'What would a budget constraint change?'] })
    }
  }, [tab, sel, sheetAll])
  useEffect(() => () => setContext(null), [])

  // Left/right arrow keys step through months on the detail tabs.
  useEffect(() => {
    if (tab === 'overview') return
    const onKey = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return
      if (e.key === 'ArrowLeft') { setSheetAll(false); setSel((i) => Math.max(0, i - 1)) }
      if (e.key === 'ArrowRight') { setSheetAll(false); setSel((i) => Math.min(months.length - 1, i + 1)) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [tab])

  return (
    <>
      <SectionHead section={section} total={total} lede={LEDE[tab]}
        tag={<span className="tag hind">Hindsight</span>}
        right={<Tabs options={TABS} value={tab} onChange={setTab} />} />
      {tab === 'overview' && <Overview {...props} />}
      {tab === 'month' && <HindsightMonth {...props} sel={sel} setSel={setSel} />}
      {tab === 'sheet' && <ModelSheet {...props} sel={sel} setSel={(i) => { setSheetAll(false); setSel(i) }} all={sheetAll} setAll={setSheetAll} />}
    </>
  )
}

function Overview({ data, next, onNext }) {
  const { months, averages, bounds, months_at_upper, months_at_lower } = data.hindsight
  const [view, setView] = useState('cost')
  const x = months.map((m) => toDate(m.month))
  const gap = averages.reported - averages.optimum

  const costTraces = ORDER.map((k) => ({
    x, y: months.map((m) => m[k]), name: POLICY[k].label, type: 'scatter', mode: 'lines',
    line: { color: POLICY[k].color, width: 2, dash: POLICY[k].dash }, hovertemplate: '%{y:$.3f}',
  }))
  const covTraces = [
    { x, y: months.map((m) => m.reported_coverage), name: 'Reported coverage', type: 'bar', marker: { color: POLICY.reported.color }, hovertemplate: '%{y:.0%}' },
    { x, y: months.map((m) => m.optimum_coverage), name: 'Hindsight optimum', type: 'scatter', mode: 'markers',
      marker: { symbol: 'diamond', size: 11, color: POLICY.optimum.color, line: { color: INK.card, width: 2 } }, hovertemplate: '%{y:.0%}' },
  ]

  // Teaching chart: cost is a straight line in coverage, so the cheapest point is always an end.
  const calm = months.reduce((a, b) => (b.hedge - b.spot > a.hedge - a.spot ? b : a))
  const spike = months.reduce((a, b) => (b.spot - b.hedge > a.spot - a.hedge ? b : a))
  const hs = Array.from({ length: 21 }, (_, i) => i / 20)
  const lineFor = (m, color) => ({ x: hs, y: hs.map((h) => (1 - h) * m.spot + h * m.hedge), type: 'scatter', mode: 'lines',
    line: { color, width: 2 }, name: monthLong(m.month), hovertemplate: `${monthLong(m.month)}: %{y:$.2f} at %{x:.0%}<extra></extra>` })

  return (
    <>
      <div className="banner hind"><b>Benchmark, not a strategy.</b> The optimum uses prices that were unknown when hedges were placed. It shows the ceiling on what hedging could have done, not savings MTA could have achieved. The Month by month tab opens any single month.</div>
      <div className="kpis">
        {ORDER.map((k) => <Kpi key={k} label={POLICY[k].label} value={usd(averages[k], 4)} foot="avg cost per gallon" color={POLICY[k].color} highlight={k === 'optimum'} />)}
        <Kpi label="Reported vs optimum" value={usd(gap, 2)} foot="per gallon, hindsight gap" />
      </div>

      <div className="grid g-2-1">
        <Card title={view === 'cost' ? 'Modeled cost per gallon by policy' : 'Coverage: reported vs hindsight optimum'}
          sub="Equal-month modeled cost · hover a month to compare policies"
          right={<Chips value={view} onChange={setView} options={[{ value: 'cost', label: 'Cost' }, { value: 'coverage', label: 'Coverage' }]} />}>
          {view === 'cost'
            ? <Legend items={ORDER.map((k) => ({ label: POLICY[k].label, color: POLICY[k].color, dash: !!POLICY[k].dash }))} />
            : <Legend items={[{ label: 'Reported coverage', color: POLICY.reported.color, box: true }, { label: 'Hindsight optimum (0% or 100%)', color: POLICY.optimum.color, box: true }]} />}
          <Chart height={300} data={view === 'cost' ? costTraces : covTraces}
            layout={view === 'cost' ? { yaxis: { tickprefix: '$', tickformat: '.2f' } } : { yaxis: { tickformat: '.0%', range: [0, 1.08] } }} />
        </Card>
        <Card title="Average cost per gallon" sub={`${months.length} months, equal-month average`}>
          <Chart height={250} data={[{
            y: ORDER.map((k) => POLICY[k].label).reverse(), x: ORDER.map((k) => averages[k]).reverse(), type: 'bar', orientation: 'h',
            marker: { color: ORDER.map((k) => POLICY[k].color).reverse() }, text: ORDER.map((k) => usd(averages[k], 4)).reverse(),
            textposition: 'outside', cliponaxis: false, hovertemplate: '%{x:$.4f}<extra></extra>',
          }]} layout={{ hovermode: 'closest', margin: { l: 140, r: 60, t: 8, b: 30 }, xaxis: { tickprefix: '$', range: [0, Math.max(...Object.values(averages)) * 1.2] }, yaxis: { gridcolor: 'rgba(0,0,0,0)' } }} />
          <p className="sub">Constant 50% lands within {usd(Math.abs(averages.reported - averages.constant_50), 3)} of what MTA actually did.</p>
        </Card>
      </div>

      <div className="grid g-1-1">
        <Card title="Formulation" sub="Thiha's model, solved month by month and checked with a joint LP">
          <div className="formula mono">
            <div className="lbl">DECISION</div>h<sub>t</sub> = share of month t's gallons hedged, {pct(bounds[0])} ≤ h<sub>t</sub> ≤ {pct(bounds[1])}
          </div>
          <div className="formula mono" style={{ marginTop: 8 }}>
            <div className="lbl">COST PER GALLON</div>C<sub>t</sub>(h) = (1 − h)·S<sub>t</sub> + h·K<sub>t</sub>
          </div>
          <div className="formula mono" style={{ marginTop: 8 }}>
            <div className="lbl">OBJECTIVE</div>min Σ<sub>t</sub> C<sub>t</sub>(h<sub>t</sub>) — no constraint links months, so each month is solved on its own
          </div>
          <p className="sub" style={{ marginTop: 12 }}>S = realized NY Harbor spot, K = MTA's reported hedge price. Result: upper bound in {months_at_upper} months, lower bound in {months_at_lower}. The Model sheet tab lays this out in the class Excel format.</p>
        </Card>
        <Card title="Why the answer is always 0% or 100%" sub="Cost is a straight line in coverage, so the cheapest point is always an end">
          <Legend items={[{ label: `${monthLong(spike.month)} (spot ${usd(spike.spot)} > hedge ${usd(spike.hedge)})`, color: GOOD }, { label: `${monthLong(calm.month)} (spot ${usd(calm.spot)} < hedge ${usd(calm.hedge)})`, color: BAD }]} />
          <Chart height={210} data={[lineFor(spike, GOOD), lineFor(calm, BAD)]}
            layout={{ hovermode: 'closest', xaxis: { tickformat: '.0%', title: { text: 'Coverage h', font: { size: 11 } } }, yaxis: { tickprefix: '$', tickformat: '.2f' }, margin: { l: 48, r: 16, t: 8, b: 44 } }} />
          <p className="sub">That all-or-nothing answer only works with perfect foresight. A real model has to choose before prices are known.</p>
        </Card>
      </div>
      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> Perfect foresight beats MTA's reported coverage by {usd(gap)}/gal, but no real hedger can see the future. The final Backtest station checks how close a real model gets.
      </Takeaway>
    </>
  )
}
