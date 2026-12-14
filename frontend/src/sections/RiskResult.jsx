import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { PrefStrip } from '../components/PrefPanel'
import { FilterBar, SelectChips, useMonthRange, useSelection, usePageViews, DIM } from '../components/Filters'
import { POLICY, INK, BAD, GOOD, SCENARIO } from '../theme'
import { usd, pct, monthLabel, toDate } from '../format'
import { fmtM, backtestAt } from '../riskModel'
import { planFor, prefLabel, prefTech, DEFAULT_PREF } from '../riskPrefs'

// 08 · Risk result: page 04's four views with the risk-aware optimization added, so the audience sees how close a
// method that does not know the future gets to perfect foresight.
//   History (top left, bottom row): MTA's 2021-26 months. The risk-aware series is the notebook's month-by-month replay
//     (Part 6, backtest_grid) at the λ/regret chosen here and on 07: each delivery month decided at the report about
//     12 months before, with only the prices known then. The other four policies are page 04's values.
//   Future (top right): the next 12 months on the 2,000 simulated futures (Part 5, dial_grid), the selected plan
//     against keeping the existing hedges only. A different question from the history, and labeled as such.
// All numbers are notebook output; nothing is re-solved here. Dollars = estimated gallons × cost per gallon, as on 04.
const RISK = '#7c3aed'
const ORDER = ['unhedged', 'reported', 'constant_50', 'risk', 'optimum']
const SHORT = { unhedged: 'Unhedged', reported: 'MTA reported', constant_50: 'Constant 50%', risk: 'Risk-aware optimization', optimum: 'Perfect foresight' }
const BARX = { unhedged: 'Unhedged', reported: 'MTA<br>reported', constant_50: 'Constant<br>50%', risk: 'Risk-aware<br>optimization', optimum: 'Perfect<br>foresight' }
const colorOf = (k) => (k === 'risk' ? RISK : POLICY[k].color)
const musd = (v, d = 1) => (v == null ? '–' : `${v < 0 ? '−' : ''}$${Math.abs(v / 1e6).toFixed(d)}M`)
// The four price scenarios in plain words; k = the payload's by_scenario key, c = theme scenario color.
const FUT = [
  { k: 'Bull', label: 'Diesel prices rise (Bull)', c: 'bull' },
  { k: 'Bear', label: 'Diesel prices fall (Bear)', c: 'bear' },
  { k: 'Flat', label: 'Diesel prices stay flat', c: 'flat' },
  { k: 'Hedge price', label: 'Prices follow the hedge curve', c: 'normal' },
]

export default function RiskResult({ data, section, total, next, onNext, setContext, pref: prefIn, setPref }) {
  const rm = data.risk_model, P = rm.margin.past
  const pref = prefIn || DEFAULT_PREF
  const all = data.hindsight.months
  const keys = all.map((m) => m.month)
  const time = useMonthRange(keys)
  const pol = useSelection()
  const [costUnit, setCostUnit] = useState('usd')
  const [unit, setUnit] = useState('usd')
  const polLabel = pol.active ? pol.sel.map((k) => SHORT[k]).join(' + ') : ''
  const views = usePageViews({ setContext, page: 'riskresult', label: [time.label, prefTech(pref), polLabel].filter(Boolean).join(' · '),
    extra: [time.from, time.to, polLabel, pref.dial, pref.regret],
    names: { total: 'Total fuel cost and savings', future: 'What happens if diesel prices change?', beat: 'When did the risk-aware optimization beat MTA?', monthly: 'Monthly fuel cost by policy' } })
  const focus = views.focus
  const stop = (el) => <span onClick={(e) => e.stopPropagation()}>{el}</span>

  // ---------- History: page 04's months plus the replay at this λ/regret ----------
  const bt = backtestAt(rm, pref)
  const at = Object.fromEntries(P.months.map((m, i) => [m, i]))
  const perGal = (k, m) => (k === 'risk' ? bt.cost[at[m.month]] : m[k])
  const COVER = { unhedged: () => 0, reported: (m) => m.reported_coverage, constant_50: () => 0.5, risk: (m) => bt.coverage[at[m.month]], optimum: (m) => m.optimum_coverage }
  const { from, to } = time
  const months = all.slice(from, to + 1)
  const range = time.label
  const x = months.map((m) => toDate(m.month))
  const gallons = months.reduce((s, m) => s + m.gallons, 0)
  const avg = Object.fromEntries(ORDER.map((k) => [k, months.reduce((s, m) => s + perGal(k, m), 0) / months.length]))
  const dollars = Object.fromEntries(ORDER.map((k) => [k, months.reduce((s, m) => s + m.gallons * perGal(k, m), 0)]))
  const saved = (k) => dollars.unhedged - dollars[k]
  const savedGal = (k) => avg.unhedged - avg[k]
  const shown = ORDER.filter(pol.has)
  const dimmed = (k) => (pol.has(k) ? 1 : DIM)
  const legendItem = (k, extra = {}) => ({ label: SHORT[k], color: colorOf(k), on: pol.sel.includes(k), dim: !pol.has(k), onClick: () => pol.toggle(k), ...extra })
  const filtersOn = !time.isAll || pol.active
  const resetAll = () => { time.reset(); pol.clear(); views.clear() }

  // ---------- Future: the selected plan on the 2,000 simulated futures ----------
  const plan = planFor(rm, pref)
  const none = rm.today.benchmarks['No new hedges']
  const Q = rm.months.reduce((a, m) => a + m.expected, 0), H = rm.months.reduce((a, m) => a + m.hedged, 0)
  const cov = (H + plan.x.reduce((a, v) => a + v, 0)) / Q
  const futSaved = FUT.map((f) => none.by_scenario[f.k].expected - plan.by_scenario[f.k].expected) // + = the plan is cheaper
  const futWord = (v) => (Math.abs(v) < 5e4 ? 'no change' : v > 0 ? `saves ${fmtM(v)}` : `costs ${fmtM(-v)} more`)
  const horizon = `${monthLabel(rm.months[0].month)} – ${monthLabel(rm.months.at(-1).month)}`

  const pickBar = (list) => (pt) => pol.toggle(list[pt.pointIndex])
  const vsMta = dollars.reported - dollars.risk
  const vsMtaLabel = () => (vsMta >= 0 ? `risk-aware ${musd(vsMta)} cheaper` : `MTA ${musd(-vsMta)} cheaper`)
  const when = (fut) => <span className={`when ${fut ? 'fut' : 'hist'}`}>{fut ? 'Simulated future' : 'History 2021–26'}</span>

  // Top left: total cost and what it saved against not hedging, in one view (bar = saved, label = total and saved).
  const sv = (k) => (costUnit === 'gal' ? savedGal(k) : saved(k))
  const tot = (k) => (costUnit === 'gal' ? avg[k] : dollars[k])
  const fmtV = (v) => (costUnit === 'gal' ? `${v < 0 ? '−' : ''}${usd(Math.abs(v), 3)}` : musd(v))
  const hiS = Math.max(0, ...ORDER.map(sv)), loS = Math.min(0, ...ORDER.map(sv)), padS = (hiS - loS) * 0.35 || 1
  const totalCard = (
    <Card key="total" {...views.card('total')} title={<>{when(false)} Total fuel cost and savings</>}
      sub={costUnit === 'gal' ? `Label: average cost per gallon · bar: saved per gallon vs unhedged · ${range}` : `Label: total fuel cost · bar: saved vs unhedged · ${(gallons / 1e6).toFixed(1)}M estimated gallons · ${range}`}
      right={stop(<Chips value={costUnit} onChange={setCostUnit} options={[{ value: 'usd', label: '$ total' }, { value: 'gal', label: '$ / gal' }]} />)}>
      <Chart fill locked min={110} onSelect={pickBar(ORDER)} onClear={pol.clear} data={[{
        x: ORDER.map((k) => BARX[k]), y: ORDER.map(sv), type: 'bar',
        marker: { color: ORDER.map((k) => (k === 'unhedged' || sv(k) >= 0 ? colorOf(k) : BAD)), opacity: ORDER.map(dimmed) },
        text: ORDER.map((k) => (k === 'unhedged' ? `total ${fmtV(tot(k))}<br>baseline` : `total ${fmtV(tot(k))}<br><b>${sv(k) >= 0 ? 'saved' : 'cost'} ${fmtV(Math.abs(sv(k)))}</b>`)),
        textposition: 'outside', cliponaxis: false, textfont: { size: 11 },
        hovertemplate: '%{x}<br>%{text}<br><i>click to filter the page</i><extra></extra>',
      }]} layout={{ hovermode: 'closest', margin: { l: 52, r: 6, t: 34, b: 34 }, xaxis: { tickangle: 0 },
        yaxis: { tickprefix: '$', tickformat: costUnit === 'gal' ? '.2f' : '~s', zeroline: true, zerolinecolor: INK.muted, range: [loS < 0 ? loS - padS : -padS * 0.15, hiS + padS], title: { text: 'saved vs unhedged', font: { size: 10 } } } }} />
    </Card>
  )

  // Top right: the selected plan vs existing hedges only, next 12 months, by price scenario.
  const m = Math.max(...futSaved.map(Math.abs)) * 1.6
  const futureCard = (
    <Card key="future" {...views.card('future')} className="future-card" title={<>{when(true)} What happens if diesel prices change?</>}
      sub={`Next 12 months (${horizon}), not history · your plan (${prefTech(pref)}) vs keeping existing hedges only · average of each scenario’s 500 simulated futures`}>
      <Chart fill locked min={110} data={[{
        y: FUT.map((f) => f.label), x: futSaved, type: 'bar', orientation: 'h',
        marker: { color: futSaved.map((v) => (v >= 0 ? GOOD : BAD)) },
        text: futSaved.map(futWord), textposition: 'outside', cliponaxis: false, textfont: { size: 12, color: futSaved.map((v) => (v >= 0 ? GOOD : BAD)) },
        customdata: FUT.map((f) => [fmtM(none.by_scenario[f.k].expected), fmtM(plan.by_scenario[f.k].expected)]),
        hovertemplate: '%{y}<br>existing hedges only %{customdata[0]} → your plan %{customdata[1]}<extra></extra>',
      }]} layout={{ hovermode: 'closest', margin: { l: 190, r: 10, t: 6, b: 32 },
        yaxis: { autorange: 'reversed', tickfont: { size: 12 }, tickvals: FUT.map((f) => f.label), ticktext: FUT.map((f) => `<span style="color:${SCENARIO[f.c]?.color}">●</span> ${f.label}`) },
        xaxis: { range: [-m, m], tickprefix: '$', tickformat: '~s', zeroline: true, zerolinecolor: INK.muted, title: { text: '← costs more   ·   saves →', font: { size: 10 } } } }} />
    </Card>
  )

  // Bottom left: when did the risk-aware replay beat MTA's own hedging? (like 02 Data's "When did hedging help?")
  // Bar = MTA's modeled cost that month − the risk-aware replay's cost that month (estimated gallons × $/gal difference).
  const beat = months.map((mo) => mo.gallons * (perGal('reported', mo) - perGal('risk', mo)))
  const BEAT_TIE = 5e3
  const nWin = beat.filter((v) => v > BEAT_TIE).length, nLose = beat.filter((v) => v < -BEAT_TIE).length, nTie = beat.length - nWin - nLose
  const covGap = months.map((mo) => [COVER.risk(mo), COVER.reported(mo)])
  const hedgedCard = (
    <Card key="beat" {...views.card('beat')} title={<>{when(false)} When did the risk-aware optimization beat MTA?</>}
      sub={`Historical monthly replay · bar = what it saved (green) or cost (red) against modeled MTA coverage that month · ${nWin} cheaper, ${nLose} dearer, ${nTie} within $5,000 (tie) · ${range} · net ${vsMtaLabel()}`}>
      <Legend items={[{ label: `Risk-aware cheaper · ${nWin} months`, color: GOOD, box: true }, { label: `MTA cheaper · ${nLose} months`, color: BAD, box: true }, ...(nTie ? [{ label: `${nTie} within $5k`, color: INK.faint, box: true }] : [])]} />
      <Chart fill min={100} onRange={time.onRelayout} data={[{
        x, y: beat, type: 'bar', marker: { color: beat.map((v) => (v > BEAT_TIE ? GOOD : v < -BEAT_TIE ? BAD : INK.faint)) },
        customdata: covGap, hovertemplate: '%{y:$.3s} vs MTA<br>locked in: risk-aware %{customdata[0]:.0%}, MTA %{customdata[1]:.0%}<extra></extra>',
      }]} layout={{ hovermode: 'closest', bargap: 0.15, yaxis: { tickprefix: '$', tickformat: '~s', zeroline: true, zerolinecolor: INK.text, title: { text: 'saved vs MTA', font: { size: 10 } } } }} />
    </Card>
  )

  // Bottom right: page 04's monthly cost view with the replay added.
  const monthlyCard = (
    <Card key="monthly" {...views.card('monthly')} title={<>{when(false)} Monthly fuel cost by policy</>}
      sub={unit === 'usd' ? 'Estimated dollars each month · hover a month to compare' : 'Cost per gallon each month · hover a month to compare'}
      right={stop(<Chips value={unit} onChange={setUnit} options={[{ value: 'usd', label: '$ total' }, { value: 'gal', label: '$ / gal' }]} />)}>
      <Legend items={ORDER.map((k) => legendItem(k, { dash: !!POLICY[k]?.dash }))} />
      <Chart fill min={100} onRange={time.onRelayout} onClear={pol.clear} data={shown.map((k) => ({
        x, y: months.map((mo) => (unit === 'usd' ? mo.gallons * perGal(k, mo) : perGal(k, mo))), name: SHORT[k], type: 'scatter', mode: 'lines+markers', marker: { size: months.length > 36 ? 4 : 6 },
        line: { color: colorOf(k), width: k === 'risk' ? 2.6 : 2, dash: POLICY[k]?.dash }, hovertemplate: unit === 'usd' ? '%{y:$.3s}' : '%{y:$.3f}/gal',
      }))} layout={{ yaxis: unit === 'usd' ? { tickprefix: '$', tickformat: '~s' } : { tickprefix: '$', tickformat: '.2f' } }} />
    </Card>
  )
  const cards = { total: totalCard, future: futureCard, beat: hedgedCard, monthly: monthlyCard }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook Section 8</span>}
        lede="Page 04 with the risk-aware optimization added. Left and bottom: a historical monthly replay on 2021–26. Top right: the joint 12-month forward plan on simulated futures, against keeping existing hedges only."
        right={<PrefStrip pref={pref} setPref={setPref} F0={rm.months[0].new_hedge_price} />} />
      <div className="res-bar">
        <div className="res-kpis">
          <span className="when fut">Simulated future<br />next 12 months</span>
          <Kpi label="Coverage" value={`${pct(H / Q)} → ${pct(cov)}`} foot={horizon} />
          <Kpi label="Expected annual cost" value={fmtM(plan.expected)} foot={`existing hedges only ${fmtM(none.expected)}`} highlight />
          <Kpi label="Worst-5% average" value={fmtM(plan.cvar)} foot={`existing hedges only ${fmtM(none.cvar)}`} color={BAD} />
        </div>
        <FilterBar keys={keys} range={time} active={filtersOn} onReset={resetAll}
          hint="History filters: drag across a monthly chart to zoom · click policies to filter">
          <SelectChips label="Policies" selection={pol} items={ORDER.map((k) => ({ key: k, label: SHORT[k], color: colorOf(k) }))} />
        </FilterBar>
      </div>
      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <>
          <div className="grid g-1-1 fill">{totalCard}{futureCard}</div>
          <div className="grid g-1-1 fill">{hedgedCard}{monthlyCard}</div>
        </>
      )}
      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> For {range}, the risk-aware optimization ({prefLabel(pref).toLowerCase()}, replayed month by month) cost about {musd(dollars.risk)}: {saved('risk') >= 0 ? `${musd(saved('risk'))} less` : `${musd(-saved('risk'))} more`} than not hedging and {vsMta >= 0 ? `${musd(vsMta)} less` : `${musd(-vsMta)} more`} than MTA, against {musd(saved('optimum'))} saved by perfect foresight; it was cheaper than MTA in {nWin} of {months.length} months. For the next 12 months the plan hedges {pct(cov)}; against existing hedges only it {futWord(futSaved[0])} if prices rise and {futWord(futSaved[1])} if they fall. Next: can forecasting models do better by predicting the price?
      </Takeaway>
    </>
  )
}
