import { useEffect, useState } from 'react'
import Chart from '../components/Chart'
import { Card, SectionHead, Takeaway, Tip } from '../components/ui'
import { POLICY, SERIES, INK, GOOD } from '../theme'
import { usd, pct, monthLong, monthLabel } from '../format'

// 02 · Optimization: the hindsight LP laid out like the class Excel models.
// Inputs dark gray · decision variables yellow · constraints green · objective blue · formulas uncolored.
// Every number is a notebook value for that month; nothing is re-solved in the browser.
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const OK = '✓'
const TIPS = {
  spot: 'NY Harbor diesel price that month (FRED). Any gallon MTA did not hedge is bought at this price.',
  hedge: 'MTA\'s average locked-in price for that month\'s hedged gallons, from MTA\'s hedging report.',
  coverage: 'Share of the month\'s gallons that are hedged. This is the cell Solver changes.',
  cost: 'Cost per gallon = (1 − coverage) × spot price + coverage × hedge price.',
  actual: 'The coverage MTA actually reported, shown for comparison. Not part of the model.',
  objective: 'Solver minimizes the average cost per gallon over all months.',
}

export default function Optimization({ data, section, total, setContext, next, onNext }) {
  const { months, averages, bounds } = data.hindsight
  const [lo, hi] = bounds
  const [sel, setSel] = useState(() => { const i = months.findIndex((m) => m.month === '2026-03'); return i >= 0 ? i : months.length - 1 })
  const m = months[sel]
  const name = monthLong(m.month)
  const paid = m.spot > m.hedge
  const nUpper = months.filter((x) => x.optimum_coverage === hi).length
  const maxAbs = Math.max(...months.map((x) => Math.abs(x.spot - x.hedge)))

  // Tell the assistant which month is open; the explanations that used to sit on the page live there now.
  useEffect(() => {
    const flip = months.find((x) => x.optimum_coverage !== m.optimum_coverage)
    setContext({ label: name, suggest: [
      `Why is ${name} ${pct(m.optimum_coverage)}?`,
      'What are the spot price and hedge price?',
      flip ? `Why ${pct(m.optimum_coverage)} here but ${pct(flip.optimum_coverage)} in ${monthLong(flip.month)}?` : 'Why is every answer 0% or 100%?',
    ] })
  }, [sel])
  useEffect(() => () => setContext(null), [])

  // Left/right arrow keys step through months.
  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return
      if (e.key === 'ArrowLeft') setSel((i) => Math.max(0, i - 1))
      if (e.key === 'ArrowRight') setSel((i) => Math.min(months.length - 1, i + 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const hs = [lo, hi]
  const costAt = (h) => (1 - h) * m.spot + h * m.hedge
  const yMin = Math.min(m.spot, m.hedge), yMax = Math.max(m.spot, m.hedge)
  const pad = Math.max(0.08, (yMax - yMin) * 0.2)

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag hind">Hindsight</span>}
        lede="The hindsight model in the class format: inputs, decision, constraints, objective. Pick a month to see it solved."
        right={<span className="pill">{monthLong(months[0].month)} – {monthLong(months.at(-1).month)} · {months.length} months</span>} />

      <div className="card" style={{ marginBottom: 12, padding: '12px 16px' }}>
        <div className="legend-bar">
          <b style={{ color: INK.text, marginRight: 4 }}>Cell colors (from class):</b>
          <span className="cellchip c-input">Inputs</span> given
          <span className="cellchip c-decision" style={{ marginLeft: 6 }}>Decision variables</span> Solver changes
          <span className="cellchip c-constraint" style={{ marginLeft: 6 }}>Constraints</span> rules
          <span className="cellchip c-objective" style={{ marginLeft: 6 }}>Objective</span> minimized
          <span className="cellchip c-calc" style={{ marginLeft: 6 }}>Calculated</span> formulas
          <span style={{ marginLeft: 'auto' }}><b style={{ color: INK.text }}>Benchmark, not a strategy:</b> each month uses its realized spot price, which nobody knew in advance.</span>
        </div>
      </div>

      <Card title="Pick a month" sub={`Bar = spot minus MTA's hedge price. Green: hedging paid, so the answer is ${pct(hi)}. Gray: spot was cheaper, so the answer is ${pct(lo)}. Keys ← → step through months.`} style={{ marginBottom: 12 }}>
        <div className="picker">
          <button className="round" aria-label="Previous month" disabled={sel === 0} onClick={() => setSel(sel - 1)}>‹</button>
          <div className="months" style={{ gridTemplateColumns: `repeat(${months.length}, 1fr)` }}>
            {months.map((r, i) => {
              const g = r.spot - r.hedge
              const [y, mo] = r.month.split('-')
              return (
                <button key={r.month} className={`mcol${i === sel ? ' sel' : ''}`} onClick={() => setSel(i)}
                  title={`${monthLong(r.month)}: spot ${usd(r.spot, 3)}, hedge ${usd(r.hedge, 3)}, answer ${pct(r.optimum_coverage)}`}>
                  <div className="barzone" style={{ height: 40 }}>
                    {i === sel && <span className="delta" style={{ color: g > 0 ? GOOD : INK.muted }}>{g > 0 ? '+' : '−'}{usd(Math.abs(g))}</span>}
                    <div className="bar" style={{ height: Math.max(3, Math.abs(g) / maxAbs * 32), background: g > 0 ? GOOD : INK.faint }} />
                  </div>
                  <div className="axis" />
                  <span className={`mdot${r.optimum_coverage === hi ? ' full' : ''}`} />
                  <span>{SHORT[+mo - 1]}</span>
                  <span className="yr">{i === 0 || mo === '01' ? y : ''}</span>
                </button>
              )
            })}
          </div>
          <button className="round" aria-label="Next month" disabled={sel === months.length - 1} onClick={() => setSel(sel + 1)}>›</button>
        </div>
        <div className="picker-legend">
          <span><i className="o" style={{ background: GOOD }} />Answer {pct(hi)} ({nUpper} months)</span>
          <span><i className="o" style={{ border: `2px solid ${INK.faint}` }} />Answer {pct(lo)} ({months.length - nUpper} months)</span>
          <span><i className="o" style={{ background: 'var(--accent)' }} />Selected</span>
        </div>
      </Card>

      <div className="opt-grid">
        <Card title={`Model sheet · all ${months.length} months`} sub="Each row is one month. Solver changes the yellow cells to make the blue cell as small as possible, within the green rules. Click a row to select it.">
          <table className="sheet">
            <thead>
              <tr>
                <th>Month</th>
                <th>Spot price<Tip text={TIPS.spot} /></th>
                <th>Hedge price<Tip text={TIPS.hedge} /></th>
                <th>Coverage<Tip text={TIPS.coverage} /></th>
                <th>≥ {pct(lo)}</th>
                <th>≤ {pct(hi)}</th>
                <th>Cost / gal<Tip text={TIPS.cost} /></th>
                <th>MTA actual<Tip text={TIPS.actual} /></th>
              </tr>
              <tr className="role"><td>role</td><td className="c-input">input</td><td className="c-input">input</td><td className="c-decision">decision</td>
                <td className="c-constraint ok">constraint</td><td className="c-constraint ok">constraint</td><td>calculated</td><td>reference</td></tr>
            </thead>
            <tbody>
              {months.map((r, i) => (
                <tr key={r.month} className={i === sel ? 'sel' : ''} onClick={() => setSel(i)}>
                  <td>{monthLabel(r.month)}</td>
                  <td className="c-input">{usd(r.spot, 3)}</td>
                  <td className="c-input">{usd(r.hedge, 3)}</td>
                  <td className="c-decision">{pct(r.optimum_coverage)}</td>
                  <td className="c-constraint ok">{r.optimum_coverage >= lo - 1e-9 ? OK : '✗'}</td>
                  <td className="c-constraint ok">{r.optimum_coverage <= hi + 1e-9 ? OK : '✗'}</td>
                  <td>{usd(r.optimum, 3)}</td>
                  <td className="ref">{pct(r.reported_coverage)}</td>
                </tr>
              ))}
              <tr className="objective">
                <td colSpan={6} className="c-objective" style={{ fontFamily: 'Public Sans, sans-serif', fontWeight: 600 }}>OBJECTIVE · minimize average cost per gallon<Tip text={TIPS.objective} /></td>
                <td className="c-objective" style={{ fontWeight: 700, fontSize: 14, border: '2px solid var(--cell-objective-line)' }}>{usd(averages.optimum, 4)}</td>
                <td className="ref">MTA {usd(averages.reported, 4)}</td>
              </tr>
            </tbody>
          </table>
        </Card>

        <Card title={`Selected: ${name}`} sub="Same model, one month at a time.">
          <div className="solver-line">
            Solver: <span className="cellchip c-objective">Min</span> average cost · by changing <span className="cellchip c-decision">coverage</span> · <span className="cellchip c-calc">Simplex LP (linear)</span>
          </div>
          <div className="kv-h">INPUTS</div>
          <div className="kv"><div>Spot price<Tip text={TIPS.spot} /></div><div className="c-input">{usd(m.spot, 3)}</div></div>
          <div className="kv"><div>Hedge price<Tip text={TIPS.hedge} /></div><div className="c-input">{usd(m.hedge, 3)}</div></div>
          <div className="kv-h">DECISION VARIABLE</div>
          <div className="kv"><div>Coverage<Tip text={TIPS.coverage} /></div><div className="c-decision">{pct(m.optimum_coverage)}</div></div>
          <div className="kv-h">CONSTRAINTS</div>
          <div className="kv"><div>Coverage ≥ {pct(lo)}</div><div className="c-constraint">{pct(m.optimum_coverage)} ≥ {pct(lo)}&nbsp; {OK}</div></div>
          <div className="kv"><div>Coverage ≤ {pct(hi)}</div><div className="c-constraint">{pct(m.optimum_coverage)} ≤ {pct(hi)}&nbsp; {OK}</div></div>
          <div className="kv-h">OBJECTIVE</div>
          <div className="kv"><div>Cost per gallon<Tip text={TIPS.cost} /></div><div className="c-objective">{usd(m.optimum, 3)} / gal</div></div>

          <Chart height={150} data={[
            { x: hs, y: hs.map(costAt), type: 'scatter', mode: 'lines', line: { color: SERIES.spot, width: 1.5 }, name: 'Cost', hoverinfo: 'skip' },
            { x: [m.reported_coverage], y: [m.reported], type: 'scatter', mode: 'markers', name: 'MTA actual',
              marker: { color: POLICY.reported.color, size: 8 }, hovertemplate: `MTA actual ${pct(m.reported_coverage)}: %{y:$.3f}<extra></extra>` },
            { x: [m.optimum_coverage], y: [m.optimum], type: 'scatter', mode: 'markers', name: 'Solver',
              marker: { color: '#FCCC0A', size: 12, line: { color: INK.text, width: 1.5 } }, hovertemplate: `Solver ${pct(m.optimum_coverage)}: %{y:$.3f}<extra></extra>` },
          ]} layout={{ hovermode: 'closest', margin: { l: 44, r: 12, t: 10, b: 30 },
            xaxis: { tickformat: '.0%', tickvals: [0, 0.25, 0.5, 0.75, 1], range: [lo - 0.04, hi + 0.04], title: { text: 'Coverage', font: { size: 10 }, standoff: 4 } },
            yaxis: { tickprefix: '$', tickformat: '.2f', range: [yMin - pad, yMax + pad], nticks: 4 } }} />
          <div className="vs">
            <div>Solver ({pct(m.optimum_coverage)})<b>{usd(m.optimum, 3)}</b></div>
            <div>MTA actual ({pct(m.reported_coverage)})<b>{usd(m.reported, 3)} <span style={{ fontSize: 12, color: INK.muted, fontWeight: 500 }}>+{usd(m.reported - m.optimum, 3)}</span></b></div>
          </div>
          <p className="sub" style={{ marginTop: 8 }}>{paid ? `Spot was above the hedge price, so every hedged gallon saved money.` : `Spot was below the hedge price, so every hedged gallon cost extra.`} Ask the assistant why the answer is always an end point.</p>
        </Card>
      </div>

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> In {name} Solver picks {pct(m.optimum_coverage)} coverage for {usd(m.optimum, 3)}/gal against MTA's {usd(m.reported, 3)}. Over all {months.length} months the objective is {usd(averages.optimum, 4)}/gal. The next station shows what that is worth against simpler rules.
      </Takeaway>
    </>
  )
}
