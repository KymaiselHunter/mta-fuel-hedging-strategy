import Chart from '../components/Chart'
import { Card, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, INK } from '../theme'
import { usd, pct, monthLabel, monthLong, toDate } from '../format'
import { DIALS, backtestAt } from '../riskModel'

// 07 · Backtest. The same rule (settings from the shared strip) replayed on the past fuel months
// with only what was known at each decision report. All numbers: risk_model.backtest_grid and
// risk_model.backtest from the notebook (Part 6). The bear-bull band is not part of the replay.
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length

export default function Backtest({ data, section, total, onRestart, model, strip }) {
  const rm = data.risk_model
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
    ['risk', `Risk-aware (dial ${model.dial.toFixed(2)} · regret ${model.regret.toFixed(2)})`, POLICY.risk.color, 'solid'],
    ['optimum', 'Perfect foresight', POLICY.optimum.color, 'dash'],
  ]

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook numbers</span>}
        lede={`The same model replayed on ${months.length} past months with only what was known at the time.`}
        right={<span className="pill">{monthLong(months[0].month)} – {monthLong(months.at(-1).month)} · {months.length} months</span>} />
      {strip}
      <div className="kpis">
        <Kpi label="Risk-aware rule" value={`${usd(bt.avg, 3)}/gal`} foot={`dial ${model.dial.toFixed(2)} · regret ${model.regret.toFixed(2)} · ${pct(bt.avg_coverage)} coverage`} color={POLICY.risk.color} highlight />
        <Kpi label="MTA reported" value={`${usd(avg.reported, 3)}/gal`} foot="what actually happened" color={POLICY.constant_50.color} />
        <Kpi label="Unhedged" value={`${usd(avg.unhedged, 3)}/gal`} foot="spot every month" color={POLICY.unhedged.color} />
        <Kpi label="Perfect foresight" value={`${usd(avg.optimum, 3)}/gal`} foot="Part 2 ceiling · not reachable" color={POLICY.optimum.color} />
        <Kpi label="Months beating MTA" value={`${bt.beating_mta} of ${months.length}`} foot={earlyGap > 0 ? 'paid a little more before 2026, won in the 2026 spike' : 'ahead of MTA before and during the 2026 spike'} />
      </div>

      <div className="grid fill" style={{ gridTemplateColumns: '2.2fr 1fr' }}>
        <Card title="Cost per gallon, replayed month by month" sub="Each month decided at the MTA report about 12 months ahead (the earliest report for early 2021 months) with only what MTA knew then">
          <Legend items={lines.map(([, l, c, d]) => ({ label: l, color: c, dash: d === 'dash' }))} />
          <Chart fill min={110} data={lines.map(([k, l, c, d]) => ({ x, y: series[k], type: 'scatter', mode: 'lines', name: l, line: { color: c, width: k === 'risk' ? 3 : 2, dash: d },
            ...(k === 'risk' ? { customdata: bt.coverage, hovertemplate: '%{y:$.3f} · coverage %{customdata:.0%}' } : { hovertemplate: '%{y:$.3f}' }) }))}
            layout={{ yaxis: { tickprefix: '$', tickformat: '.2f' }, xaxis: { tickformat: '%b ’%y' } }} />
        </Card>
        <Card title="What the replay shows" sub="At your settings · the bear–bull band is not used in the replay">
          <div className="scroll" style={{ fontSize: 12.5, lineHeight: 1.45 }}>
            <p style={{ margin: '0 0 10px' }}><b>Before the 2026 spike ({monthLabel(early[0][0].month)}–{monthLabel(early.at(-1)[0].month)})</b><br />
              <span className="sub">{earlyGap > 0 ? `Paid ${usd(earlyGap, 3)}/gal more than MTA on average: extra hedges cost more than spot in the calm months.` : `Paid ${usd(-earlyGap, 3)}/gal less than MTA on average.`}</span></p>
            <p style={{ margin: '0 0 10px' }}><b>2026 spike ({monthLabel(spike[0][0].month)}–{monthLabel(spike.at(-1)[0].month)})</b><br />
              <span className="sub">Coverage was {pct(Math.min(...spikeCov))}–{pct(Math.max(...spikeCov))}, so spike months cost {usd(Math.min(...spike.map(([, i]) => bt.cost[i])))}–{usd(Math.max(...spike.map(([, i]) => bt.cost[i])))} against {usd(Math.min(...spike.map(([m]) => m.cost_reported)))}–{usd(Math.max(...spike.map(([m]) => m.cost_reported)))} for MTA.</span></p>
            <p style={{ margin: '0 0 10px' }}><b>Best dial in this window</b><br />
              <span className="sub">At regret {model.regret.toFixed(2)}, dial {best.dial.toFixed(2)} does best ({usd(best.avg, 3)}/gal), mostly because of the 2022 and 2026 price spikes. Two spikes are not proof.</span></p>
            <p style={{ margin: 0, color: POLICY.risk.color }}><b>Your settings apply here too</b><br /><span className="sub">Move the risk or regret dial above and this replay switches to that precomputed run.</span></p>
          </div>
        </Card>
      </div>

      <div className="grid g-1-1 fill compact" style={{ flexGrow: 0.95 }}>
        <Card title={`All rules on the ${months.length} past months`} sub={`Average and worst month, $/gal · regret ${model.regret.toFixed(2)} for every dial`}>
          <div className="scroll">
            <table className="t">
              <thead><tr><th>Rule</th><th className="num">Avg</th><th className="num">Worst</th><th className="num">Coverage</th><th className="num">Beat MTA</th></tr></thead>
              <tbody>
                {dialRows.map((r) => (
                  <tr key={r.dial} className={r.dial === model.dial ? 'hl' : ''}><td>Risk-aware, dial {r.dial.toFixed(2)}</td><td className="num">{usd(r.avg, 3)}</td><td className="num">{usd(r.worst, 3)}</td><td className="num">{pct(r.avg_coverage)}</td><td className="num">{r.beating_mta}</td></tr>
                ))}
                {stop && <tr><td>Stop at the decision report</td><td className="num">{usd(stop['avg $/gal'], 3)}</td><td className="num">{usd(stop['worst month $/gal'], 3)}</td><td className="num">{pct(stop['avg coverage'])}</td><td className="num">{stop['months beating MTA']}</td></tr>}
                <tr><td>MTA reported</td><td className="num">{usd(avg.reported, 3)}</td><td className="num">{usd(Math.max(...series.reported), 3)}</td><td className="num">–</td><td className="num">–</td></tr>
                <tr><td>Unhedged</td><td className="num">{usd(avg.unhedged, 3)}</td><td className="num">{usd(Math.max(...series.unhedged), 3)}</td><td className="num">0%</td><td className="num">{series.unhedged.filter((v, i) => v < series.reported[i] - 1e-12).length}</td></tr>
                <tr><td>Perfect foresight</td><td className="num">{usd(avg.optimum, 3)}</td><td className="num">{usd(Math.max(...series.optimum), 3)}</td><td className="num">–</td><td className="num">{series.optimum.filter((v, i) => v < series.reported[i] - 1e-12).length}</td></tr>
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="Same rule over 2008–2026" sub="No hedge prices before Dec 2020, so a new hedge is priced at spot 12 months earlier · notebook settings">
          <div className="scroll">
            <table className="t">
              <thead><tr><th>Rule</th><th className="num">Avg</th><th className="num">Spread (SD)</th><th className="num">Worst</th><th className="num">Coverage</th></tr></thead>
              <tbody>{rm.backtest.long_history.map((r) => (
                <tr key={r.rule}><td>{r.rule}</td><td className="num">{usd(r['avg $/gal'], 3)}</td><td className="num">{usd(r['std $/gal'])}</td><td className="num">{usd(r['worst $/gal'], 3)}</td><td className="num">{pct(r['avg coverage'])}</td></tr>
              ))}</tbody>
            </table>
            <div className="sub" style={{ marginTop: 6 }}>Over 18 years the edge mostly disappears: hedging changes when you pay more than how much.</div>
          </div>
        </Card>
      </div>

      <Takeaway label="Back to the start ↺" onNext={onRestart}>
        <b>Takeaway.</b> Replayed without hindsight, the rule averages {usd(bt.avg)}/gal against MTA’s {usd(avg.reported)} and beats MTA in {bt.beating_mta} of {months.length} months with {pct(bt.avg_coverage)} average coverage. Perfect foresight ({usd(avg.optimum)}) stays out of reach, and two price spikes are not proof.
      </Takeaway>
    </>
  )
}
