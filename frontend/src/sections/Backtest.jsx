import Chart from '../components/Chart'
import { Card, HBar, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, INK, SERIES } from '../theme'
import { usd, pct, monthLabel, monthLong, toDate } from '../format'
import { backtestRule, BACKTEST_RULE } from '../placeholders'

// 06 · Backtest, the closing verdict. Unhedged, constant 50%, reported and perfect foresight are
// real notebook values. The risk-aware line is an ILLUSTRATIVE stand-in rule (placeholders.js)
// until the notebook's walk-forward backtest of the real model exists.
const ROWS = [
  { k: 'unhedged', label: 'Unhedged', foot: 'avg $/gal · floor to beat' },
  { k: 'constant_50', label: 'Constant 50%', foot: 'avg $/gal · static rule' },
  { k: 'reported', label: 'Reported (MTA actual)', foot: 'avg $/gal · what MTA did' },
  { k: 'risk', label: 'Risk-aware (backtest)', foot: 'avg $/gal · no foresight · illustrative', illus: true },
  { k: 'optimum', label: 'Perfect foresight', foot: 'avg $/gal · ceiling, unreachable' },
]

export default function Backtest({ data, section, total, onRestart }) {
  const { months, averages } = data.hindsight
  const rule = backtestRule(months, data.explore.fred_history)
  const series = {
    unhedged: months.map((m) => m.unhedged), constant_50: months.map((m) => m.constant_50),
    reported: months.map((m) => m.reported), optimum: months.map((m) => m.optimum), risk: rule.map((r) => r.cost),
  }
  const avg = { ...averages, risk: series.risk.reduce((a, b) => a + b, 0) / months.length }
  const captured = (k) => (avg.unhedged - avg[k]) / (avg.unhedged - avg.optimum)
  const worst = (k) => { const i = series[k].reduce((b, v, j, a) => (v > a[b] ? j : b), 0); return { v: series[k][i], month: months[i].month } }
  const gapToForesight = (k) => series[k].reduce((a, v, i) => a + v - series.optimum[i], 0) / months.length
  const x = months.map((m) => toDate(m.month))
  const color = (k) => POLICY[k].color
  const label = (k) => (k === 'optimum' ? 'Perfect foresight' : k === 'risk' ? 'Risk-aware (illus.)' : k === 'reported' ? 'Reported' : POLICY[k].label)
  const lineOrder = ['unhedged', 'constant_50', 'reported', 'risk', 'optimum']
  const { lo, hi } = BACKTEST_RULE

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Illustrative</span>}
        lede={`The verdict: replay the risk-aware model on the past ${months.length} months, deciding each month with only what was known then`}
        right={<span className="pill">{monthLong(months[0].month)} – {monthLong(months.at(-1).month)} · {months.length} decisions</span>} />
      <div className="banner illus"><b>Placeholder model.</b> The purple line is a stand-in rule (coverage set from last month's spot vs this month's hedge price, kept between {pct(lo)} and {pct(hi)}) until the notebook's walk-forward backtest runs. Unhedged, reported, constant 50% and perfect-foresight lines are real.</div>

      <Card title="How the replay works" sub="The same loop runs once per month. Nothing from month t leaks into the decision for month t." style={{ marginBottom: 16 }}>
        <div className="steps">
          {[
            ['1', 'Stand at the end of month t−1', 'Clock is frozen. Later prices are hidden.'],
            ['2', 'Look only at what was known', 'Past spot, futures curve, positions, budget.'],
            ['3', 'Choose coverage for month t', 'Model picks hₜ anywhere from 0% to 100%.'],
            ['4', 'Score with realized spot', 'Cost = (1−hₜ)·Sₜ + hₜ·Kₜ, then t → t+1.'],
          ].map(([n, t, d]) => (
            <div key={n} className={`step${n === '3' ? ' hl' : ''}`}><span className="n">{n}</span><b>{t}</b><span>{d}</span></div>
          ))}
          <div className="repeat">↻ repeat</div>
        </div>
      </Card>

      <div className="kpis">
        {ROWS.map((r) => (
          <div key={r.k} className={`kpi${r.illus ? ' risk' : ''}`}>
            <div className="k-label"><span className="swatch" style={{ background: color(r.k) }} />{r.label}</div>
            <div className="k-value">{usd(avg[r.k], 4)}</div>
            <div className="k-foot">{r.foot}</div>
          </div>
        ))}
      </div>

      <div className="grid g-2-1">
        <Card title="Monthly cost per gallon, by policy" sub="Each policy pays the same hedge price K; only the coverage choice differs.">
          <Chart height={300} data={lineOrder.map((k) => ({ x, y: series[k], type: 'scatter', mode: 'lines', name: label(k),
            line: { color: color(k), width: k === 'risk' ? 2.5 : 2, dash: k === 'optimum' ? 'dash' : undefined }, hovertemplate: '%{y:$.3f}' }))}
            layout={{ yaxis: { tickprefix: '$', tickformat: '.2f' } }} />
          <Legend items={lineOrder.map((k) => ({ label: label(k), color: color(k), dash: k === 'optimum' }))} />
        </Card>
        <Card title="Share of the possible saving captured" sub="(unhedged − policy) ÷ (unhedged − perfect foresight)">
          <div style={{ marginTop: 12 }}>
            {['constant_50', 'reported', 'risk', 'optimum'].map((k) => (
              <HBar key={k} label={k === 'risk' ? 'Risk-aware (illustrative)' : ROWS.find((r) => r.k === k).label} value={captured(k)} max={1}
                color={color(k)} strong={k === 'risk'} right={pct(captured(k))} />
            ))}
          </div>
          <div className="note" style={{ marginTop: 14 }}>100% is the ceiling: no rule that decides before prices are known can beat perfect foresight. The bar to clear is unhedged (0%) and the static rules (~{pct((captured('constant_50') + captured('reported')) / 2)}).</div>
        </Card>
      </div>

      <div className="grid g-2-1">
        <Card title={<>Coverage chosen each month <span className="tag illus" style={{ marginLeft: 6 }}>Illustrative</span></>} sub="Bars: risk-aware choice. Blue ticks: MTA reported. Diamonds: hindsight answer (0% or 100%).">
          <Chart height={250} data={[
            { x, y: rule.map((r) => r.h), type: 'bar', name: 'Risk-aware (illus.)', marker: { color: color('risk') }, customdata: rule.map((r) => r.known),
              hovertemplate: '%{y:.0%} · knew last spot %{customdata:$.2f}' },
            { x, y: months.map((m) => m.reported_coverage), type: 'scatter', mode: 'markers', name: 'MTA reported', marker: { symbol: 'line-ew', size: 22, line: { color: color('reported'), width: 3 } }, hovertemplate: '%{y:.0%}' },
            { x, y: months.map((m) => m.optimum_coverage), type: 'scatter', mode: 'markers', name: 'Hindsight answer', marker: { symbol: 'diamond', size: 8, color: color('optimum') }, hovertemplate: '%{y:.0%}' },
          ]} layout={{ yaxis: { tickformat: '.0%', range: [-0.02, 1.08] } }} />
          <Legend items={[{ label: 'Risk-aware (illus.)', color: color('risk') }, { label: 'MTA reported', color: color('reported') }, { label: 'Hindsight answer', color: color('optimum') }]} />
        </Card>
        <Card title="Fair-test rules">
          <ul className="checks">
            {[
              [true, 'Same hedge price K and same gallons for every policy'],
              [true, 'Decision for month t uses data up to t−1 only'],
              [true, 'Scored on realized NY Harbor spot'],
              [false, 'Budget cap from the operations data (notebook to-do)'],
              [false, 'Hedges placed within the same fiscal year (notebook to-do)'],
              [false, 'Replay the real model, not this stand-in rule'],
            ].map(([done, t]) => (
              <li key={t} className={done ? '' : 'todo'}><span className={`box${done ? ' on' : ''}`}>{done ? '✓' : ''}</span>{t}</li>
            ))}
          </ul>
        </Card>
      </div>

      <Card title="Scorecard" sub="Average cost hides the tail, so the worst month and the gap to foresight are shown too." style={{ marginBottom: 16 }}>
        <table className="t">
          <thead><tr><th>Policy</th><th className="num">Avg $/gal</th><th className="num">Worst month</th><th className="num">Avg gap to foresight</th><th className="num">Captured</th></tr></thead>
          <tbody>
            {['unhedged', 'constant_50', 'reported', 'risk', 'optimum'].map((k) => {
              const w = worst(k)
              return (
                <tr key={k} className={k === 'risk' ? 'hl' : ''}>
                  <td><span className="dot8" style={{ background: color(k) }} />{k === 'risk' ? 'Risk-aware (illustrative)' : ROWS.find((r) => r.k === k).label.replace(' (backtest)', '')}</td>
                  <td className="num">{usd(avg[k], 4)}</td>
                  <td className="num">{usd(w.v, 3)}&nbsp; ({monthLabel(w.month).replace("'", '')})</td>
                  <td className="num">{k === 'optimum' ? '—' : `+${usd(gapToForesight(k), 3)}`}</td>
                  <td className="num">{pct(captured(k))}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </Card>

      <Takeaway label="Back to the start ↺" onNext={onRestart}>
        <b>Takeaway.</b> The test a real model has to pass: beat unhedged and the static rules on past data without seeing the future, and get as close to the foresight ceiling as it can. Real numbers land here once the notebook backtest runs.
      </Takeaway>
    </>
  )
}
