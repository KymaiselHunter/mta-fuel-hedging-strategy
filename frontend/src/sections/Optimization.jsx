import { useEffect, useRef, useState } from 'react'
import Chart from '../components/Chart'
import { Card, SectionHead, Takeaway, Tip } from '../components/ui'
import { POLICY, SERIES, INK, GOOD } from '../theme'
import { usd, pct, monthLong, monthLabel } from '../format'
import { usePageViews } from '../components/Filters'

// 02 · Optimization: the hindsight LP laid out like an Excel Solver model.
// Inputs dark gray · decision variables yellow · constraints green · objective blue · formulas uncolored.
// Every number is a notebook value for that month; nothing is re-solved in the browser.
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const OK = '✓'
const TIPS = {
  spot: 'NY Harbor diesel price that month (FRED). Any gallon MTA did not hedge is bought at this price.',
  hedge: 'MTA’s average price across all hedges held for this month, a blend of about 12 monthly purchases, from the last report before the month. The model assumes extra gallons could be bought at this same price (a simplification).',
  coverage: 'Share of the month\'s gallons that are hedged. This is the cell Solver changes.',
  cost: 'Cost per gallon = (1 − coverage) × spot price + coverage × hedge price.',
  actual: 'The coverage MTA reportedly reported, shown for comparison. Not part of the model.',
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
  const dense = months.length > 30
  // [year, first column, months in that year] for the year labels under a dense picker
  const years = months.reduce((acc, x, i) => { const y = x.month.slice(0, 4); const l = acc.at(-1); if (l && l[0] === y) l[2] += 1; else acc.push([y, i, 1]); return acc }, [])
  const sheetRef = useRef(null)
  // Keep the selected row visible in the model sheet (it scrolls: one row per month).
  // Centre it in the scroller so the sticky header and objective footer never cover it.
  useEffect(() => {
    const box = sheetRef.current, row = box?.querySelector('tbody tr.sel')
    if (box && row) box.scrollTop = row.offsetTop - (box.clientHeight - row.offsetHeight) / 2
  }, [sel])

  // Tell the assistant which month is open; the explanations that used to sit on the page live there now.
  // Month questions carry their prepared answer (shown when the assistant has no API key). A picked view
  // (picker, model sheet, selected month) swaps in that view's questions.
  const flip = months.find((x) => x.optimum_coverage !== m.optimum_coverage)
  const why = (x) => (x.spot > x.hedge
    ? `spot (${usd(x.spot)}) was above MTA’s hedge price (${usd(x.hedge)}), so every hedged gallon saved ${usd(x.spot - x.hedge)} and the cheapest choice is the upper bound, ${pct(x.optimum_coverage)}`
    : `spot (${usd(x.spot)}) was at or below MTA’s hedge price (${usd(x.hedge)}), so every hedged gallon cost ${usd(x.hedge - x.spot)} extra and the cheapest choice is the lower bound, ${pct(x.optimum_coverage)}`)
  const monthQs = [
    { q: `Why is ${name} ${pct(m.optimum_coverage)}?`, a: `In ${name} ${why(m)}. Cost per gallon is a straight line in coverage, so the answer is always one of the bounds.` },
    'What are the spot price and hedge price?',
    flip ? { q: `Why ${pct(m.optimum_coverage)} here but ${pct(flip.optimum_coverage)} in ${monthLong(flip.month)}?`,
      a: `In ${name} ${why(m)}. In ${monthLong(flip.month)} ${why(flip)}. Only the sign of spot minus hedge price decides it.` } : 'Why is every answer 0% or 100%?',
  ]
  const views = usePageViews({ setContext, page: 'optimization', label: name, suggest: monthQs, extra: [sel],
    names: { picker: 'Pick a month', sheet: 'Model sheet', selected: `Selected month · ${name}` } })
  const focus = views.focus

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

  const sheetCard = (
        <Card key="sheet" {...views.card('sheet')} title={`Model sheet · all ${months.length} months`} sub="Solver changes the yellow cells to make the blue cell as small as possible, within the green rules. Each month is solved on its own; a joint check over all months agrees because nothing links the months. Click a row to select it."
          right={<div className="minilegend"><span className="cellchip c-input">Input</span><span className="cellchip c-decision">Decision</span><span className="cellchip c-constraint">Constraint</span><span className="cellchip c-objective">Objective</span><span className="cellchip c-calc">Calculated</span></div>}>
          <div className="scroll sheet-scroll" ref={sheetRef}>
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
                <th>MTA reported<Tip text={TIPS.actual} /></th>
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
            </tbody>
            <tfoot>
              <tr className="objective">
                <td colSpan={6} className="c-objective" style={{ fontFamily: 'Public Sans, sans-serif', fontWeight: 600 }}>OBJECTIVE · minimize average cost per gallon<Tip text={TIPS.objective} /></td>
                <td className="c-objective" style={{ fontWeight: 700, fontSize: 14, border: '2px solid var(--cell-objective-line)' }}>{usd(averages.optimum, 4)}</td>
                <td className="ref">MTA {usd(averages.reported, 4)}</td>
              </tr>
            </tfoot>
          </table>
          </div>
        </Card>
  )
  const selCard = (
        <Card key="selected" {...views.card('selected')} title={`Selected: ${name}`}>
          <div className="solver-line">
            Solver: <span className="cellchip c-objective">Min</span> average cost · by changing <span className="cellchip c-decision">coverage</span> · <span className="cellchip c-calc">Simplex LP (linear)</span>
          </div>
          {/* The month's model in four rows, same cell colors as the sheet */}
          <div className="selsheet">
            <div className="role-l">Inputs</div>
            <div>Spot<Tip text={TIPS.spot} /><b className="c-input">{usd(m.spot, 3)}</b></div>
            <div>Hedge<Tip text={TIPS.hedge} /><b className="c-input">{usd(m.hedge, 3)}</b></div>
            <div className="role-l">Decision</div>
            <div>Coverage<Tip text={TIPS.coverage} /><b className="c-decision">{pct(m.optimum_coverage)}</b></div>
            <div />
            <div className="role-l">Constraints</div>
            <div className="span2"><b className="c-constraint">{pct(lo)} ≤ {pct(m.optimum_coverage)} ≤ {pct(hi)}&nbsp; {OK}</b></div>
            <div className="role-l">Objective</div>
            <div className="span2">Cost per gallon<Tip text={TIPS.cost} /><b className="c-objective">{usd(m.optimum, 3)} / gal</b></div>
          </div>

          <Chart fill min={70} data={[
            { x: hs, y: hs.map(costAt), type: 'scatter', mode: 'lines', line: { color: SERIES.spot, width: 1.5 }, name: 'Cost', hoverinfo: 'skip' },
            { x: [m.reported_coverage], y: [m.reported], type: 'scatter', mode: 'markers', name: 'MTA reported',
              marker: { color: POLICY.reported.color, size: 8 }, hovertemplate: `MTA reported ${pct(m.reported_coverage)}: %{y:$.3f}<extra></extra>` },
            { x: [m.optimum_coverage], y: [m.optimum], type: 'scatter', mode: 'markers', name: 'Solver',
              marker: { color: '#FCCC0A', size: 12, line: { color: INK.text, width: 1.5 } }, hovertemplate: `Solver ${pct(m.optimum_coverage)}: %{y:$.3f}<extra></extra>` },
          ]} layout={{ hovermode: 'closest', margin: { l: 44, r: 12, t: 10, b: 30 },
            xaxis: { tickformat: '.0%', tickvals: [0, 0.25, 0.5, 0.75, 1], range: [lo - 0.04, hi + 0.04], title: { text: 'Coverage', font: { size: 10 }, standoff: 4 } },
            yaxis: { tickprefix: '$', tickformat: '.2f', range: [yMin - pad, yMax + pad], nticks: 4 } }} />
          <div className="vs" style={{ marginTop: 6 }}>
            <div>Solver ({pct(m.optimum_coverage)})<b>{usd(m.optimum, 3)}</b></div>
            <div>MTA reported ({pct(m.reported_coverage)})<b>{usd(m.reported, 3)} <span style={{ fontSize: 12, color: INK.muted, fontWeight: 500 }}>+{usd(m.reported - m.optimum, 3)}</span></b></div>
          </div>
          <p className="sub fine-print" style={{ marginTop: 6, marginBottom: 0 }}>{paid ? `Spot was above the hedge price, so every hedged gallon saved money.` : `Spot was below the hedge price, so every hedged gallon cost extra.`} Ask the assistant why the answer is always an end point.</p>
        </Card>
  )

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag hind">Hindsight</span>}
        lede="The hindsight model laid out like an Excel Solver model: inputs, decision, constraints, objective. Pick a month to see it solved."
        right={<span className="pill">{monthLong(months[0].month)} – {monthLong(months.at(-1).month)} · {months.length} months</span>} />

      {!focus && (
      <Card {...views.card('picker', { expand: false })} title="Pick a month" sub={`Bar = spot minus MTA's hedge price. Green: hedging paid, so the answer is ${pct(hi)}. Gray: spot was cheaper, so ${pct(lo)}. Benchmark, not a strategy: it uses prices nobody knew in advance.`}>
        <div className="picker">
          <button className="round" aria-label="Previous month" disabled={sel === 0} onClick={() => setSel(sel - 1)}>‹</button>
          <div className={`months${dense ? ' dense' : ''}`} style={{ gridTemplateColumns: `repeat(${months.length}, minmax(0, 1fr))` }}>
            {months.map((r, i) => {
              const g = r.spot - r.hedge
              const [, mo] = r.month.split('-')
              return (
                <button key={r.month} className={`mcol${i === sel ? ' sel' : ''}`} onClick={() => setSel(i)}
                  title={`${monthLong(r.month)}: spot ${usd(r.spot, 3)}, hedge ${usd(r.hedge, 3)}, answer ${pct(r.optimum_coverage)}`}>
                  <div className="barzone" style={{ height: 26 }}>
                    <div className="bar" style={{ height: Math.max(2, Math.abs(g) / maxAbs * 22), background: g > 0 ? GOOD : INK.faint }} />
                  </div>
                  <div className="axis" />
                  <span className={`mdot${r.optimum_coverage === hi ? ' full' : ''}`} />
                  {!dense && <span>{SHORT[+mo - 1]}</span>}
                </button>
              )
            })}
            {/* Many months: one year label under each year's months instead of a name under every month */}
            {dense && years.map(([y, start, n]) => (
              <span key={y} className="yr-span" style={{ gridColumn: `${start + 1} / span ${n}`, gridRow: 2 }}>{n >= 3 ? y : ''}</span>
            ))}
          </div>
          <button className="round" aria-label="Next month" disabled={sel === months.length - 1} onClick={() => setSel(sel + 1)}>›</button>
        </div>
        <div className="picker-legend">
          <span><i className="o" style={{ background: GOOD }} />Answer {pct(hi)} ({nUpper} months)</span>
          <span><i className="o" style={{ border: `2px solid ${INK.faint}` }} />Answer {pct(lo)} ({months.length - nUpper} months)</span>
          <span><i className="o" style={{ background: 'var(--accent)' }} />Selected: <b>{name}</b>&nbsp;<b style={{ color: paid ? GOOD : INK.muted }}>{paid ? '+' : '−'}{usd(Math.abs(m.spot - m.hedge))}</b></span>
          <span className="kbd">Keys ← → step through months</span>
        </div>
      </Card>
      )}

      <div className="grid fill opt-grid" style={focus ? { gridTemplateColumns: 'minmax(0,1fr)' } : undefined}>{focus === 'selected' ? null : sheetCard}{focus === 'sheet' ? null : selCard}</div>

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> In {name} Solver picks {pct(m.optimum_coverage)} coverage for {usd(m.optimum, 3)}/gal against MTA's {usd(m.reported, 3)}. Over all {months.length} months the objective is {usd(averages.optimum, 4)}/gal. The next station shows what that is worth against simpler rules.
      </Takeaway>
    </>
  )
}
