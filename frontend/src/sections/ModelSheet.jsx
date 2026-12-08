import Chart from '../components/Chart'
import { Card, Takeaway } from '../components/ui'
import { POLICY, INK } from '../theme'
import { usd, pct, monthLong, monthLabel } from '../format'

const SHORT = (ym) => monthLabel(ym).replace("'", ' ')
const OK = '✓'

// 02 · Model sheet: the hindsight LP in the class Excel format.
// Inputs dark gray · decision variables yellow · constraints green · objective blue · formulas uncolored.
// Every cell is a notebook value; nothing is re-solved here.
export default function ModelSheet({ data, sel, setSel, all, setAll, next, onNext }) {
  const { months, averages, bounds } = data.hindsight
  const [lo, hi] = bounds
  const m = months[sel]
  const span = `${monthLabel(months[0].month)} – ${monthLabel(months.at(-1).month)}`

  return (
    <>
      <div className="card" style={{ marginBottom: 14, padding: '14px 16px' }}>
        <div className="legend-bar">
          <b style={{ color: INK.text, marginRight: 4 }}>Cell color code (from class):</b>
          <span className="cellchip c-input">Inputs</span> given
          <span className="cellchip c-decision" style={{ marginLeft: 6 }}>Decision variables</span> Solver changes
          <span className="cellchip c-constraint" style={{ marginLeft: 6 }}>Constraints</span> rules
          <span className="cellchip c-objective" style={{ marginLeft: 6 }}>Objective</span> minimized
          <span className="cellchip c-calc" style={{ marginLeft: 6 }}>Calculated</span> formulas
        </div>
      </div>

      <div className="filter" role="toolbar" aria-label="Filter months">
        Filter
        <button className={`chip${all ? ' sel' : ''}`} onClick={() => setAll(true)}>All months</button>
        {months.map((r, i) => (
          <button key={r.month} className={`chip${!all && i === sel ? ' sel' : ''}`} onClick={() => setSel(i)}>{SHORT(r.month)}</button>
        ))}
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1.55fr 1fr', alignItems: 'start' }}>
        <Card title={`Model sheet · all ${months.length} months`} sub="Each row is one month. Solver changes the yellow cells to minimize the blue cell, within the green rules. Click a row to load it on the right.">
          <table className="sheet">
            <thead>
              <tr><th>Month</th><th>Spot S</th><th>Hedge K</th><th>Coverage h</th><th>h ≥ {pct(lo)}</th><th>h ≤ {pct(hi)}</th><th>Cost (1−h)S+hK</th><th>MTA actual h</th></tr>
              <tr className="role"><td>role</td><td className="c-input">input</td><td className="c-input">input</td><td className="c-decision">decision</td>
                <td className="c-constraint ok">constraint</td><td className="c-constraint ok">constraint</td><td>calculated</td><td>reference</td></tr>
            </thead>
            <tbody>
              {months.map((r, i) => (
                <tr key={r.month} className={!all && i === sel ? 'sel' : ''} onClick={() => setSel(i)}>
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
                <td colSpan={6} className="c-objective" style={{ fontFamily: 'Public Sans, sans-serif', fontWeight: 600 }}>OBJECTIVE · minimize average cost per gallon over {months.length} months</td>
                <td className="c-objective" style={{ fontWeight: 700, fontSize: 14, border: '2px solid var(--cell-objective-line)' }}>{usd(averages.optimum, 4)}</td>
                <td className="ref">MTA {usd(averages.reported, 4)}</td>
              </tr>
            </tbody>
          </table>
        </Card>

        <div style={{ display: 'grid', gap: 16 }}>
          <Card title="Solver parameters" sub="Same dialog as in class">
            <div className="param"><div className="lbl">Set objective</div><div className="box c-objective">Avg cost&nbsp; (blue cell)</div></div>
            <div className="param"><div className="lbl">To</div><div className="box c-objective">Min</div></div>
            <div className="param"><div className="lbl">By changing</div><div className="box c-decision">h, {span}&nbsp; ({months.length} yellow cells)</div></div>
            <div className="param"><div className="lbl">Subject to</div><div className="box c-constraint" style={{ borderColor: 'transparent' }}>{pct(lo)} ≤ h ≤ {pct(hi)} each month&nbsp; (green)</div></div>
            <div className="param"><div className="lbl">Method</div><div className="box">Simplex LP (linear)</div></div>
          </Card>

          {all ? (
            <Card title={`All ${months.length} months`} sub="Pick a month in the filter or click a row to load one month here.">
              <div className="kv-h">OBJECTIVE</div>
              <div className="kv"><div>Avg cost, Solver h</div><div className="c-objective">{usd(averages.optimum, 4)} / gal</div></div>
              <div className="kv"><div>Avg cost, MTA actual h</div><div>{usd(averages.reported, 4)} / gal</div></div>
              <div className="kv-h">DECISIONS</div>
              <div className="kv"><div>Months at {pct(hi)}</div><div className="c-decision">{data.hindsight.months_at_upper}</div></div>
              <div className="kv"><div>Months at {pct(lo)}</div><div className="c-decision">{data.hindsight.months_at_lower}</div></div>
            </Card>
          ) : (
            <Card title={`Filtered: ${monthLong(m.month)}`} sub="Click any month to load it here. Same model, one month at a time.">
              <div className="kv-h">INPUTS</div>
              <div className="kv"><div>Spot S</div><div className="c-input">{usd(m.spot, 3)}</div></div>
              <div className="kv"><div>Hedge price K</div><div className="c-input">{usd(m.hedge, 3)}</div></div>
              <div className="kv-h">DECISION VARIABLE</div>
              <div className="kv"><div>Coverage h</div><div className="c-decision">{pct(m.optimum_coverage)}</div></div>
              <div className="kv-h">CONSTRAINTS</div>
              <div className="kv"><div>h ≥ {pct(lo)}</div><div className="c-constraint">{pct(m.optimum_coverage)} ≥ {pct(lo)}&nbsp; {OK}</div></div>
              <div className="kv"><div>h ≤ {pct(hi)}</div><div className="c-constraint">{pct(m.optimum_coverage)} ≤ {pct(hi)}&nbsp; {OK}</div></div>
              <div className="kv-h">OBJECTIVE</div>
              <div className="kv"><div>Cost (1−h)S + hK</div><div className="c-objective">{usd(m.optimum, 3)} / gal</div></div>
              <Chart height={130} data={[
                { x: [lo, hi], y: [(1 - lo) * m.spot + lo * m.hedge, (1 - hi) * m.spot + hi * m.hedge], type: 'scatter', mode: 'lines', line: { color: INK.text, width: 1.5 }, hoverinfo: 'skip', name: 'Cost' },
                { x: [m.reported_coverage], y: [m.reported], type: 'scatter', mode: 'markers+text', text: [`MTA ${pct(m.reported_coverage)} → ${usd(m.reported, 3)}`], textposition: 'top right',
                  textfont: { color: POLICY.reported.color, size: 10 }, marker: { color: POLICY.reported.color, size: 7 }, hovertemplate: 'MTA actual<extra></extra>', cliponaxis: false },
                { x: [m.optimum_coverage], y: [m.optimum], type: 'scatter', mode: 'markers+text', text: [`Solver ${pct(m.optimum_coverage)} → ${usd(m.optimum, 3)}`],
                  textposition: m.optimum_coverage > 0.5 ? 'bottom left' : 'bottom right', textfont: { color: INK.text, size: 10 },
                  marker: { color: 'rgba(252,204,10,1)', size: 11, line: { color: INK.text, width: 1.5 } }, hovertemplate: 'Solver<extra></extra>', cliponaxis: false },
              ]} layout={{ hovermode: 'closest', margin: { l: 10, r: 10, t: 14, b: 22 }, xaxis: { tickformat: '.0%', tickvals: [lo, hi], range: [lo - 0.05, hi + 0.05] }, yaxis: { visible: false } }} />
            </Card>
          )}
        </div>
      </div>

      <Takeaway next={next} onNext={onNext}>
        <b>Why every yellow cell is {pct(lo)} or {pct(hi)}.</b> Each month's cost is a straight line in h and no constraint links the months, so Solver pushes each h to whichever end is cheaper. A model that has to decide before prices are known, with a budget and risk limits, can land in between; the Backtest station tests that.
      </Takeaway>
    </>
  )
}
