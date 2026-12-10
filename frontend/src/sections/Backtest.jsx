import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, INK } from '../theme'
import { usd, pct, monthLabel, monthLong, toDate } from '../format'
import { DIALS, backtestAt } from '../riskModel'
import { usePageViews } from '../components/Filters'

// 07 · Backtest. The same rule (settings from the shared strip) replayed on the past fuel months
// with only what was known at each decision report. All numbers: risk_model.backtest_grid and
// risk_model.backtest from the notebook (Part 6). The bear-bull band is not part of the replay.
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length

export default function Backtest({ data, section, total, onRestart, model, strip, setContext }) {
  const rm = data.risk_model
  const [span, setSpan] = useState('past')
  const months = rm.backtest.months
  const bt = backtestAt(rm, model)
  const series = {
    unhedged: months.map((m) => m.cost_unhedged), reported: months.map((m) => m.cost_reported),
    optimum: months.map((m) => m.cost_optimized), risk: bt.cost,
  }
  const avg = Object.fromEntries(Object.entries(series).map(([k, v]) => [k, mean(v)]))
  const x = months.map((m) => toDate(m.month))
  const sum = Object.fromEntries(rm.backtest.summary.map((r) => [r.rule, r]))
  const stop = sum['Stop buying at the decision report']
  const dialRows = DIALS.map((d) => backtestAt(rm, { ...model, dial: d }))
  const best = dialRows.reduce((a, r) => (r.avg < a.avg ? r : a), dialRows[0])
  const spike = months.map((m, i) => [m, i]).filter(([m]) => m.month >= '2026-03')
  const spikeCov = spike.map(([, i]) => bt.coverage[i])
  const early = months.map((m, i) => [m, i]).filter(([m]) => m.month < '2026-03')
  const earlyGap = mean(early.map(([m, i]) => bt.cost[i] - m.cost_reported))
  const lines = [
    ['unhedged', 'Unhedged', POLICY.unhedged.color, 'solid'],
    ['reported', 'MTA reported', POLICY.constant_50.color, 'solid'],
    ['risk', 'Your risk-aware plan', POLICY.risk.color, 'solid'],
    ['optimum', 'Perfect foresight', POLICY.optimum.color, 'dash'],
  ]

  const views = usePageViews({ setContext, page: 'backtest', names: { replay: 'Cost per gallon, replayed', facts: 'What the replay shows', rules: 'All rules on the past months', long: 'Same rule over 2008–2026' } })
  const focus = views.focus
  const cards = {
    replay: (
        <Card key="replay" {...views.card('replay')} title="Cost per gallon, replayed month by month" sub="Each month decided at the MTA report ~12 months ahead (earliest report for early 2021), with only what MTA knew then">
          <Legend items={lines.map(([, l, c, d]) => ({ label: l, color: c, dash: d === 'dash' }))} />
          <Chart fill min={110} data={lines.map(([k, l, c, d]) => ({ x, y: series[k], type: 'scatter', mode: 'lines', name: l, line: { color: c, width: k === 'risk' ? 3 : 2, dash: d },
            ...(k === 'risk' ? { customdata: bt.coverage, hovertemplate: '%{y:$.3f} · coverage %{customdata:.0%}' } : { hovertemplate: '%{y:$.3f}' }) }))}
            layout={{ yaxis: { tickprefix: '$', tickformat: '.2f' } }} />
        </Card>
    ),
    facts: (
        <Card key="facts" {...views.card('facts')} title="What the replay shows" sub="At your settings · the bear–bull band is not used in the replay">
          {/* Three short facts; the longer explanations live in the assistant's notes for this page */}
          <dl className="facts">
            <dt>Before the 2026 spike <span>{monthLabel(early[0][0].month)}–{monthLabel(early.at(-1)[0].month)}</span></dt>
            <dd>{earlyGap > 0 ? `${usd(earlyGap, 3)}/gal more than MTA on average (extra hedges cost more than spot in calm months)` : `${usd(-earlyGap, 3)}/gal less than MTA on average`}</dd>
            <dt>2026 spike <span>{monthLabel(spike[0][0].month)}–{monthLabel(spike.at(-1)[0].month)}</span></dt>
            <dd>Coverage {pct(Math.min(...spikeCov))}–{pct(Math.max(...spikeCov))}: {usd(Math.min(...spike.map(([, i]) => bt.cost[i])))}–{usd(Math.max(...spike.map(([, i]) => bt.cost[i])))}/gal vs MTA {usd(Math.min(...spike.map(([m]) => m.cost_reported)))}–{usd(Math.max(...spike.map(([m]) => m.cost_reported)))}</dd>
            <dt>Best spike protection here <span>fall avoidance {model.regret.toFixed(2)}</span></dt>
            <dd>{best.dial.toFixed(2)} ({usd(best.avg, 3)}/gal), mostly from the 2022 and 2026 spikes. Two spikes are not proof.</dd>
          </dl>
        </Card>
    ),
    rules: (
        <Card key="rules" {...views.card('rules')} title={span === 'past' ? `Every rule on the ${months.length} past months` : 'The same rules over 2008–2026'}
          sub={span === 'past' ? `$/gal · fall avoidance ${model.regret.toFixed(2)} for every row · hover a row for its coverage` : 'Before Dec 2020 there are no hedge prices, so a new hedge is priced at spot 12 months earlier · default settings · over 18 years the edge mostly disappears'}
          right={<span onClick={(e) => e.stopPropagation()}><Chips value={span} onChange={setSpan} options={[{ value: 'past', label: `Past ${months.length} months` }, { value: 'long', label: '2008–2026' }]} /></span>}>
          {span === 'past' ? (
          <table className="t tight">
            <thead><tr><th>Rule</th><th className="num">Avg</th><th className="num">Worst</th><th className="num">Beat MTA</th></tr></thead>
            <tbody>
              {dialRows.map((r) => (
                <tr key={r.dial} className={r.dial === model.dial ? 'hl' : ''} title={`Average coverage ${pct(r.avg_coverage)}`}><td>Your plan, spike protection {r.dial.toFixed(2)}</td><td className="num">{usd(r.avg, 3)}</td><td className="num">{usd(r.worst, 3)}</td><td className="num">{r.beating_mta}</td></tr>
              ))}
              {stop && <tr title={`Average coverage ${pct(stop['avg coverage'])}`}><td>Stop at the decision report</td><td className="num">{usd(stop['avg $/gal'], 3)}</td><td className="num">{usd(stop['worst month $/gal'], 3)}</td><td className="num">{stop['months beating MTA']}</td></tr>}
              <tr><td>MTA reported</td><td className="num">{usd(avg.reported, 3)}</td><td className="num">{usd(Math.max(...series.reported), 3)}</td><td className="num">–</td></tr>
              <tr title="Coverage 0%"><td>Unhedged</td><td className="num">{usd(avg.unhedged, 3)}</td><td className="num">{usd(Math.max(...series.unhedged), 3)}</td><td className="num">{series.unhedged.filter((v, i) => v < series.reported[i] - 1e-12).length}</td></tr>
              <tr title="0% or 100% each month, with hindsight"><td>Perfect foresight</td><td className="num">{usd(avg.optimum, 3)}</td><td className="num">{usd(Math.max(...series.optimum), 3)}</td><td className="num">{series.optimum.filter((v, i) => v < series.reported[i] - 1e-12).length}</td></tr>
            </tbody>
          </table>
          ) : (
          <table className="t tight">
            <thead><tr><th>Rule</th><th className="num">Avg</th><th className="num">SD</th><th className="num">Worst</th><th className="num">Cover</th></tr></thead>
            <tbody>{rm.backtest.long_history.map((r) => (
              <tr key={r.rule}><td>{r.rule.replace('Risk-aware, dial', 'Your plan, spike protection')}</td><td className="num">{usd(r['avg $/gal'], 3)}</td><td className="num">{usd(r['std $/gal'])}</td><td className="num">{usd(r['worst $/gal'], 3)}</td><td className="num">{pct(r['avg coverage'])}</td></tr>
            ))}</tbody>
          </table>
          )}
        </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook numbers</span>}
        lede={`The same model replayed on ${months.length} past months with only what was known at the time.`}
        right={<span className="pill">{monthLong(months[0].month)} – {monthLong(months.at(-1).month)} · {months.length} months</span>} />
      {strip}
      <div className="kpis">
        <Kpi label="Risk-aware rule" value={`${usd(bt.avg, 3)}/gal`} foot={`${pct(bt.avg_coverage)} average coverage`} color={POLICY.risk.color} highlight />
        <Kpi label="MTA reported" value={`${usd(avg.reported, 3)}/gal`} foot="what actually happened" color={POLICY.constant_50.color} />
        <Kpi label="Unhedged" value={`${usd(avg.unhedged, 3)}/gal`} foot="spot every month" color={POLICY.unhedged.color} />
        <Kpi label="Perfect foresight" value={`${usd(avg.optimum, 3)}/gal`} foot="hindsight ceiling · not reachable" color={POLICY.optimum.color} />
        <Kpi label="Months beating MTA" value={`${bt.beating_mta} of ${months.length}`} foot={earlyGap > 0 ? 'paid more before 2026, won in the spike' : 'ahead before and during the 2026 spike'} />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (<>
      <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1.7fr) minmax(0,1fr)' }}>{cards.replay}{cards.facts}</div>
      <div className="grid compact natural">{cards.rules}</div>
      </>)}

      <Takeaway label="Back to the start ↺" onNext={onRestart}>
        <b>Takeaway.</b> Replayed without hindsight, the rule averages {usd(bt.avg)}/gal against MTA’s {usd(avg.reported)} and beats MTA in {bt.beating_mta} of {months.length} months with {pct(bt.avg_coverage)} average coverage. Perfect foresight ({usd(avg.optimum)}) stays out of reach, and two price spikes are not proof.
      </Takeaway>
    </>
  )
}
