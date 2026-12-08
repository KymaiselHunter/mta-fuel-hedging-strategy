import { useMemo, useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, SCENARIO, INK, GOOD, BAD, rgba } from '../theme'
import { usd, pct, mgal, monthLabel } from '../format'
import { FY_MONTHS, SCENARIO_WEIGHTS, toyModel } from '../placeholders'

const KEYS = ['bear', 'normal', 'bull', 'stagflation']
const BIN = 0.03
// Histogram counts (the basic Plotly bundle has bars but no histogram trace).
function bins(values) {
  const counts = new Map()
  values.forEach((v) => { const b = Math.round(Math.floor(v / BIN) * BIN * 1000) / 1000; counts.set(b, (counts.get(b) || 0) + 1) })
  const xs = [...counts.keys()].sort((a, b) => a - b)
  return { x: xs.map((b) => b + BIN / 2), y: xs.map((b) => counts.get(b)), width: xs.map(() => BIN) }
}

function Slider({ label, value, min, max, step, fmt, ends, onChange }) {
  return (
    <div className="slider">
      <div className="row"><span>{label}</span><b>{fmt(value)}</b></div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
      <div className="ends"><span>{ends[0]}</span><span>{ends[1]}</span></div>
    </div>
  )
}

export default function Risk({ data, section, total, next, onNext }) {
  const [lambda, setLambda] = useState(0.6)
  const [alpha, setAlpha] = useState(0.95)
  const [cap, setCap] = useState(0.8)
  const [premium, setPremium] = useState(0.05)
  const [budgetM, setBudgetM] = useState(30)
  const [compare, setCompare] = useState('risk')
  const fy = data.exposure.positions.filter((p) => FY_MONTHS.includes(p.month))
  const spot = data.explore.fred_history.at(-1).spot
  const m = useMemo(() => toyModel({ spot, fy, lambda, alpha, cap, premium, budgetM }), [spot, lambda, alpha, cap, premium, budgetM])
  const { best, none } = m
  const x = fy.map((p) => monthLabel(p.month))
  const tailPct = Math.round((1 - alpha) * 100)
  const newCov = compare === 'risk' ? m.newCoverage : compare === 'even' ? m.evenCoverage : fy.map(() => 0)

  return (
    <>
      <SectionHead section={section} total={total} lede="How much more to hedge for FY 2027, chosen before prices are known"
        tag={<span className="tag illus">Illustrative</span>} right={<span className="pill">FY 2027 · Jan – Dec 2027</span>} />
      <div className="banner illus"><b>Toy model on placeholder scenarios.</b> MTA's FY 2027 positions are real; the futures strip and scenario paths are illustrative. The controls re-solve a simplified version of the planned model in your browser so the page can be explored. The real model will be solved in the notebook.</div>
      <div className="kpis">
        <Kpi label="New gallons to hedge" value={mgal(m.newGallons)} foot={`+${(100 * (m.coverageAfter - m.coverageExisting)).toFixed(0)} pts of FY 2027 demand`} color={POLICY.risk.color} highlight />
        <Kpi label="FY 2027 coverage" value={`${pct(m.coverageExisting)} → ${pct(m.coverageAfter)}`} foot="existing (real) → recommended" />
        <Kpi label="Expected cost" value={`${usd(best.E)}/gal`} foot={`vs ${usd(none.E)} existing only`} />
        <Kpi label={`CVaR${Math.round(alpha * 100)} (worst ${tailPct}%)`} value={`${usd(best.cvar)}/gal`} foot={`vs ${usd(none.cvar)} existing only`} />
        <Kpi label="Budget used" value={`$${mgal(best.spend)}`} foot={`of $${budgetM.toFixed(1)}M for new hedges`} />
      </div>

      <div className="grid g-1-2 fill" style={{ flexGrow: 1.75 }}>
        <Card title="Assumptions" sub="Move a control and the toy model re-solves">
          <div className="scroll">
          <Slider label="Risk aversion λ" value={lambda} min={0} max={3} step={0.1} fmt={(v) => v.toFixed(1)} ends={['0 · cost only', '3 · mostly risk']} onChange={setLambda} />
          <Slider label="CVaR level α" value={alpha} min={0.8} max={0.99} step={0.01} fmt={pct} ends={['80%', '99%']} onChange={setAlpha} />
          <Slider label="Max coverage per month" value={cap} min={0.5} max={1} step={0.05} fmt={pct} ends={['50%', '100%']} onChange={setCap} />
          <Slider label="New-hedge premium over futures" value={premium} min={0} max={0.2} step={0.01} fmt={(v) => `+${usd(v)}`} ends={['$0.00', '+$0.20']} onChange={setPremium} />
          <Slider label="Budget for new hedges B" value={budgetM} min={0} max={80} step={1} fmt={(v) => `$${v.toFixed(0)}M`} ends={['$0', '$80M']} onChange={setBudgetM} />
          <div className="sub" style={{ margin: '4px 0 6px' }}>Scenario weights (assumed)</div>
          <div className="weights">
            {KEYS.map((s) => <div key={s} style={{ width: pct(SCENARIO_WEIGHTS[s]), background: SCENARIO[s].color }}>{pct(SCENARIO_WEIGHTS[s])}</div>)}
          </div>
          <div style={{ marginTop: 6 }}><Legend items={KEYS.map((s) => ({ label: SCENARIO[s].label, color: SCENARIO[s].color, box: true }))} /></div>
          </div>
        </Card>
        <div className="col">
          <Card title="Formulation" right={<span className="tag illus">Planned model</span>}>
            <div className="grid g-1-1-1-1 tightf" style={{ marginBottom: 0, gap: 8 }}>
              <div className="formula mono"><div className="lbl">INPUTS</div>Q<sub>t</sub> expected gallons · H<sub>t</sub>, K<sub>t</sub> existing hedges (fixed)<br />F<sub>t</sub> new-hedge price = futures + premium<br />S<sub>t,s</sub> spot in scenario s, weight p<sub>s</sub></div>
              <div className="formula mono"><div className="lbl">DECISION</div>x<sub>t</sub> ≥ 0 additional gallons for FY 2027 months, chosen <b>before</b> s is known</div>
              <div className="formula mono"><div className="lbl">OBJECTIVE</div>min E[C] + λ·CVaR<sub>α</sub>(C)<br />C<sub>s</sub> = Σ<sub>t</sub> H<sub>t</sub>K<sub>t</sub> + x<sub>t</sub>F<sub>t</sub> + (Q<sub>t</sub>−H<sub>t</sub>−x<sub>t</sub>)S<sub>t,s</sub></div>
              <div className="formula mono"><div className="lbl">CONSTRAINTS</div>H<sub>t</sub> + x<sub>t</sub> ≤ cap·Q<sub>t</sub> · Σ x<sub>t</sub>F<sub>t</sub> ≤ B<br />t ∈ FY 2027 only<br />fair test: same Σ x<sub>t</sub>, different months</div>
            </div>
          </Card>
          <Card className="grow" title="Recommended coverage, FY 2027"
            right={<Chips value={compare} onChange={setCompare} options={[{ value: 'risk', label: 'Risk-aware' }, { value: 'even', label: 'Same gallons, spread evenly' }, { value: 'none', label: 'Existing only' }]} />}>
            <Legend items={[{ label: 'Existing hedges (fixed, real)', color: POLICY.reported.color, box: true }, { label: 'New hedges (toy model)', color: POLICY.risk.color, box: true }]} />
            <Chart fill min={72} data={[
              { x, y: fy.map((p) => p.coverage), type: 'bar', name: 'Existing', marker: { color: POLICY.reported.color }, hovertemplate: '%{y:.0%} existing' },
              { x, y: newCov, type: 'bar', name: 'New', marker: { color: POLICY.risk.color }, hovertemplate: '+%{y:.0%} new' },
            ]} layout={{ barmode: 'stack', yaxis: { tickformat: '.0%', range: [0, 1] },
              shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: cap, y1: cap, line: { color: INK.muted, dash: 'dash', width: 1 } }],
              annotations: [{ xref: 'paper', x: 1, y: cap, text: `cap ${pct(cap)}`, showarrow: false, yshift: 9, xanchor: 'right', font: { size: 10 } }] }} />
          </Card>
        </div>
      </div>

      <div className="grid fill" style={{ gridTemplateColumns: '1.15fr 0.9fr 1.25fr' }}>
        <Card title="Distribution of FY 2027 cost per gallon" sub="Simulated paths on the illustrative scenarios · 4,000 paths">
          <Legend items={[{ label: 'Risk-aware plan', color: POLICY.risk.color, box: true }, { label: 'Existing hedges only', color: POLICY.reported.color, box: true }, { label: `CVaR (avg of worst ${tailPct}%)`, color: INK.text, dash: true }]} />
          <Chart fill min={110} data={[
            { ...bins(none.costs), type: 'bar', name: 'Existing only', marker: { color: rgba(POLICY.reported.color, 0.45) }, hovertemplate: '%{x:$.2f}: %{y} paths<extra>Existing only</extra>' },
            { ...bins(best.costs), type: 'bar', name: 'Risk-aware', marker: { color: rgba(POLICY.risk.color, 0.7) }, hovertemplate: '%{x:$.2f}: %{y} paths<extra>Risk-aware</extra>' },
          ]} layout={{ barmode: 'overlay', bargap: 0.05, hovermode: 'closest', xaxis: { tickprefix: '$', tickformat: '.2f' },
            shapes: [[best.cvar, POLICY.risk.color], [none.cvar, POLICY.reported.color]].map(([v, c]) => ({ type: 'line', x0: v, x1: v, yref: 'paper', y0: 0, y1: 1, line: { color: c, dash: 'dash', width: 1.5 } })),
            annotations: [{ x: best.cvar, yref: 'paper', y: 1, text: `CVaR ${usd(best.cvar)}`, showarrow: false, xanchor: 'right', font: { size: 10, color: INK.text } },
              { x: none.cvar, yref: 'paper', y: 0.9, text: `${usd(none.cvar)}`, showarrow: false, xanchor: 'left', font: { size: 10, color: INK.text } }] }} />
        </Card>
        <Card title="Cost vs. risk frontier" sub="Each dot is a different amount of new hedging · down-left is better">
          <Chart fill min={110} data={[
            { x: m.grid.filter((g) => g.feasible).map((g) => g.E), y: m.grid.filter((g) => g.feasible).map((g) => g.cvar), customdata: m.grid.filter((g) => g.feasible).map((g) => g.d),
              type: 'scatter', mode: 'lines+markers', line: { color: POLICY.risk.color, width: 2 }, marker: { size: 6, color: POLICY.risk.color },
              hovertemplate: '+%{customdata:.0%} avg coverage<br>E %{x:$.3f} · CVaR %{y:$.3f}<extra></extra>' },
            { x: [best.E], y: [best.cvar], type: 'scatter', mode: 'markers+text', text: [`λ = ${lambda.toFixed(1)}`], textposition: 'top center', cliponaxis: false,
              marker: { size: 14, color: POLICY.risk.color, line: { color: INK.card, width: 2 } }, hovertemplate: 'Current choice<extra></extra>' },
            { x: [none.E], y: [none.cvar], type: 'scatter', mode: 'markers+text', text: ['Existing only'], textposition: 'bottom right', cliponaxis: false,
              marker: { size: 10, color: POLICY.reported.color }, hovertemplate: 'Existing only<extra></extra>' },
          ]} layout={{ hovermode: 'closest', xaxis: { tickprefix: '$', tickformat: '.3f', nticks: 5, title: { text: 'Expected cost ($/gal)', font: { size: 11 } } }, yaxis: { tickprefix: '$', tickformat: '.2f', title: { text: 'CVaR ($/gal)', font: { size: 11 } } }, margin: { l: 56, r: 30, t: 24, b: 44 } }} />
        </Card>

      <Card title="Worst and best case by scenario" sub="FY 2027 avg cost at each scenario's median path, $/gal · illustrative">
        <div className="scroll">
        <table className="t">
          <thead><tr><th>Scenario</th><th className="num">No hedges</th><th className="num">Existing</th><th className="num">Risk-aware</th><th className="num">Δ</th></tr></thead>
          <tbody>{KEYS.map((k) => {
            const d = best.byScenario[k] - none.byScenario[k]
            return (
              <tr key={k}>
                <td><span className="cov"><span className="swatch" style={{ background: SCENARIO[k].color }} /><b title={SCENARIO[k].note}>{SCENARIO[k].label}</b></span></td>
                <td className="num">{usd(m.unhedged[k])}</td><td className="num">{usd(none.byScenario[k])}</td>
                <td className="num" style={{ color: POLICY.risk.color, fontWeight: 700 }}>{usd(best.byScenario[k])}</td>
                <td className="num" style={{ color: Math.abs(d) < 0.005 ? INK.muted : d > 0 ? BAD : GOOD, fontWeight: 700 }}>{d > 0.005 ? '+' : d < -0.005 ? '−' : ''}{usd(Math.abs(d))}</td>
              </tr>
            )
          })}</tbody>
        </table>
        <p className="sub" style={{ marginTop: 6 }}>A bull spike hurts when under-hedged and a bear drop hurts when over-hedged. Extra hedges give up a little in the bear case to save more in the bad cases.</p>
        </div>
      </Card>
      </div>
      <Takeaway next={next && 'Backtest, the verdict'} onNext={onNext}>
        <b>Takeaway (toy model).</b> At λ = {lambda.toFixed(1)}, adding {mgal(m.newGallons)} gallons, mostly for spring and summer 2027, lifts FY 2027 coverage from {pct(m.coverageExisting)} to {pct(m.coverageAfter)}. Expected cost changes by {usd(best.E - none.E, 3)}/gal while the worst-{tailPct}% cost changes by {usd(best.cvar - none.cvar, 3)}/gal. The Backtest checks whether this kind of rule would have worked on past data.
      </Takeaway>
    </>
  )
}
