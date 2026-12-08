import Chart from '../components/Chart'
import { Card, HBar, Kpi, Legend, Takeaway } from '../components/ui'
import { POLICY, SERIES, INK, GOOD, HINDSIGHT_ORDER as ORDER } from '../theme'
import { usd, pct, monthLong, toDate } from '../format'

const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// 02 · Month by month. Every number is a real notebook value for the picked month.
export default function HindsightMonth({ data, sel, setSel, next, onNext }) {
  const { months, bounds } = data.hindsight
  const [lo, hi] = bounds
  const m = months[sel]
  const name = monthLong(m.month)
  const gapSK = m.spot - m.hedge           // spot minus hedge: > 0 means hedging paid
  const paid = gapSK > 0
  const nUpper = months.filter((x) => x.optimum_coverage === hi).length
  const maxAbs = Math.max(...months.map((x) => Math.abs(x.spot - x.hedge)))
  const avgCov = data.explore.kpis.avg_coverage
  const rest = months.slice(sel + 1)
  const sameRest = rest.length > 0 && rest.every((x) => x.optimum_coverage === m.optimum_coverage)
  const flip = rest.find((x) => x.optimum_coverage !== m.optimum_coverage)

  // Cost vs coverage: the straight line C(h) = (1 - h)·S + h·K, with each policy's point from the notebook.
  const hs = Array.from({ length: 21 }, (_, i) => lo + (hi - lo) * i / 20)
  const points = [
    { k: 'unhedged', h: 0, label: `Unhedged ${usd(m.unhedged, 3)}` },
    { k: 'constant_50', h: 0.5, label: `Constant 50% ${usd(m.constant_50, 3)}` },
    { k: 'reported', h: m.reported_coverage, label: `Reported ${pct(m.reported_coverage)} ${usd(m.reported, 3)}` },
    { k: 'optimum', h: m.optimum_coverage, label: `Optimum ${pct(m.optimum_coverage)} ${usd(m.optimum, 3)}` },
  ]
  const yMin = Math.min(m.spot, m.hedge), yMax = Math.max(m.spot, m.hedge)
  const pad = Math.max(0.1, (yMax - yMin) * 0.15)
  const maxPolicy = Math.max(...ORDER.map((k) => m[k]))
  const scaleMax = Math.ceil(maxPolicy * 1.06 * 5) / 5

  const x = months.map((r) => toDate(r.month))

  return (
    <>
      <div className="banner hind"><b>Benchmark, not a strategy.</b> Each month is solved on its own with that month's realized spot price, which nobody knew when hedges were placed. The Overview tab keeps the {months.length}-month charts.</div>

      <Card title="Pick a month" sub={`Bar = spot minus MTA's hedge price. Up (green): hedging paid, so the optimum is ${pct(hi)}. Gray: spot was cheaper, so the optimum is ${pct(lo)}.`} style={{ marginBottom: 16 }}>
        <div className="picker">
          <button className="round" aria-label="Previous month" disabled={sel === 0} onClick={() => setSel(sel - 1)}>‹</button>
          <div className="months" style={{ gridTemplateColumns: `repeat(${months.length}, 1fr)` }}>
            {months.map((r, i) => {
              const g = r.spot - r.hedge
              const full = r.optimum_coverage === hi
              const [y, mo] = r.month.split('-')
              const showYear = i === 0 || mo === '01'
              return (
                <button key={r.month} className={`mcol${i === sel ? ' sel' : ''}`} onClick={() => setSel(i)}
                  title={`${monthLong(r.month)}: spot ${usd(r.spot, 3)}, hedge ${usd(r.hedge, 3)}, optimum ${pct(r.optimum_coverage)}`}>
                  <div className="barzone">
                    {i === sel && <span className="delta" style={{ color: g > 0 ? GOOD : INK.muted }}>{g > 0 ? '+' : '−'}{usd(Math.abs(g))}</span>}
                    <div className="bar" style={{ height: Math.max(3, Math.abs(g) / maxAbs * 44), background: g > 0 ? GOOD : INK.faint, opacity: i === sel ? 1 : 0.8 }} />
                  </div>
                  <div className="axis" />
                  <span className={`mdot${full ? ' full' : ''}`} />
                  <span>{SHORT[+mo - 1]}</span>
                  <span className="yr">{showYear ? y : ''}</span>
                </button>
              )
            })}
          </div>
          <button className="round" aria-label="Next month" disabled={sel === months.length - 1} onClick={() => setSel(sel + 1)}>›</button>
        </div>
        <div className="picker-legend">
          <span><i className="o" style={{ background: GOOD }} />Optimum {pct(hi)} ({nUpper} months)</span>
          <span><i className="o" style={{ border: `2px solid ${INK.faint}` }} />Optimum {pct(lo)} ({months.length - nUpper} months)</span>
          <span><i className="o" style={{ background: 'var(--accent)' }} />Selected</span>
          <span className="kbd">Keys ← → step through months</span>
        </div>
      </Card>

      <div className="kpis">
        <Kpi label="Spot price (realized)" value={usd(m.spot, 3)} foot={`NY Harbor ULSD, ${name}`} color={SERIES.spot} />
        <Kpi label="MTA hedge price" value={usd(m.hedge, 3)} foot="avg locked-in price" color={POLICY.reported.color} />
        <Kpi label="Reported coverage" value={pct(m.reported_coverage)} foot="share of gallons MTA hedged" color={POLICY.reported.color} />
        <Kpi label="Hindsight optimum" value={pct(m.optimum_coverage)} foot={paid ? 'spot > hedge, so hedge all' : 'spot < hedge, so hedge none'} color={POLICY.optimum.color} highlight />
        <Kpi label="Hindsight gap" value={usd(m.reported - m.optimum, 3)} foot="per gallon, reported vs optimum" />
      </div>

      <div className="grid g-2-1">
        <Card title={`Cost vs coverage · ${name}`} sub="Modeled cost per gallon at every coverage level. Straight line, so the cheapest point is an end.">
          <Chart height={300} data={[
            { x: hs, y: hs.map((h) => (1 - h) * m.spot + h * m.hedge), type: 'scatter', mode: 'lines', line: { color: SERIES.spot, width: 2 }, name: 'Cost', hovertemplate: '%{y:$.3f} at %{x:.0%}<extra></extra>' },
            ...points.map((p) => ({ x: [p.h], y: [m[p.k]], type: 'scatter', mode: 'markers', name: POLICY[p.k].label,
              marker: { color: POLICY[p.k].color, size: p.k === 'optimum' ? 10 : 8, line: { color: INK.card, width: 1.5 } }, hovertemplate: `${POLICY[p.k].label}: %{y:$.3f} at %{x:.0%}<extra></extra>` })),
          ]} layout={{ hovermode: 'closest', margin: { l: 52, r: 20, t: 10, b: 46 },
            xaxis: { tickformat: '.0%', range: [lo - 0.03, hi + 0.03], title: { text: `Coverage h (share of ${SHORT[+m.month.slice(5) - 1]} gallons hedged)`, font: { size: 11 } } },
            yaxis: { tickprefix: '$', tickformat: '.2f', range: [yMin - pad, yMax + pad] },
            shapes: [{ type: 'line', x0: m.reported_coverage, x1: m.reported_coverage, y0: yMin - pad, y1: m.reported, line: { color: POLICY.reported.color, width: 1 } }],
            annotations: points.map((p) => ({ x: p.h, y: m[p.k], text: p.label, showarrow: false, font: { size: 11, color: p.k === 'unhedged' ? INK.muted : POLICY[p.k].color },
              xanchor: p.h > 0.8 || p.k === 'constant_50' ? 'right' : 'left', yshift: p.k === 'constant_50' || p.k === 'optimum' ? -14 : 12, xshift: p.k === 'constant_50' ? -6 : p.h > 0.8 ? -10 : 6 })) }} />
          <div className="note">
            Slope: every extra 10 points of coverage {paid ? 'saved' : 'cost'} {usd(Math.abs(gapSK) / 10, 3)}/gal this month.
            Because the line is straight, MTA's {pct(m.reported_coverage)} {paid ? 'captured' : 'gave up'} exactly {pct(m.reported_coverage)} of the {paid ? 'possible saving' : 'difference'}.
          </div>
        </Card>
        <Card title="Cost per gallon by policy" sub={`${name} · gap vs the hindsight optimum`}>
          <div style={{ marginTop: 12 }}>
            {ORDER.map((k) => (
              <HBar key={k} label={POLICY[k].label} value={m[k]} max={scaleMax} color={POLICY[k].color} strong={k === 'optimum'}
                right={k === 'optimum' ? <>{usd(m[k], 3)}&nbsp;&nbsp;best</> : <>{usd(m[k], 3)}&nbsp;&nbsp;+{usd(m[k] - m.optimum, 3)}</>} />
            ))}
          </div>
          <p className="sub" style={{ color: INK.faint }}>Bars start at $0. Scale: $0–{usd(scaleMax)} per gallon.</p>
        </Card>
      </div>

      <div className="grid g-2-1">
        <Card title={`Where ${name} sits`} sub={`Spot vs MTA hedge price, all ${months.length} months. Highlighted column = selected month.`}>
          <Chart height={230} data={[
            { x, y: months.map((r) => r.spot), type: 'scatter', mode: 'lines', name: 'Spot (realized)', line: { color: SERIES.spot, width: 2 }, hovertemplate: '%{y:$.3f}' },
            { x, y: months.map((r) => r.hedge), type: 'scatter', mode: 'lines', name: 'MTA hedge price', line: { color: POLICY.reported.color, width: 2 }, hovertemplate: '%{y:$.3f}' },
            { x: [x[sel], x[sel]], y: [m.spot, m.hedge], type: 'scatter', mode: 'markers', hoverinfo: 'skip', name: 'Selected',
              marker: { size: 8, color: [SERIES.spot, POLICY.reported.color], line: { color: INK.card, width: 1.5 } } },
          ]} layout={{ yaxis: { tickprefix: '$', tickformat: '.2f' },
            shapes: [{ type: 'rect', xref: 'x', yref: 'paper', x0: shift(m.month, -0.5), x1: shift(m.month, 0.5), y0: 0, y1: 1, fillcolor: INK.highlight, line: { width: 0 }, layer: 'below' }] }} />
          <Legend items={[{ label: 'Spot (realized)', color: SERIES.spot }, { label: 'MTA hedge price', color: POLICY.reported.color }]} />
        </Card>
        <Card title="Reading this month">
          <div className="formula mono" style={{ marginTop: 10 }}>
            <div className="lbl">COST PER GALLON</div>
            C(h) = (1 − h)·S + h·K<br />
            &nbsp;&nbsp;&nbsp;&nbsp; = {m.spot.toFixed(3)} {paid ? '−' : '+'} {Math.abs(gapSK).toFixed(3)}·h
          </div>
          <ul className="dots">
            <li>Spot was {usd(Math.abs(gapSK), 3)} {paid ? 'above' : 'below'} the hedge price, so every hedged gallon {paid ? 'saved money' : 'cost extra'}. The slope is {paid ? 'negative' : 'positive'} and h* = {pct(m.optimum_coverage)}.</li>
            <li>MTA hedged {pct(m.reported_coverage)}, {Math.abs(m.reported_coverage - avgCov) < 0.06 ? `close to its usual ~${pct(avgCov)}` : `against its usual ~${pct(avgCov)}`}. That is a sensible rule when you cannot see the future.</li>
            <li>{sameRest
              ? `From here to ${monthLong(months.at(-1).month)}, ${paid ? 'hedging fully' : 'staying unhedged'} would have won every month.`
              : flip ? `The answer next flips in ${monthLong(flip.month)}, to ${pct(flip.optimum_coverage)}.` : `${name} is the last evaluated month.`}</li>
          </ul>
        </Card>
      </div>

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> In {name} perfect foresight would have paid {usd(m.optimum, 3)}/gal against MTA's {usd(m.reported, 3)}. That ceiling is unreachable in practice; the final Backtest station checks how close a real model gets.
      </Takeaway>
    </>
  )
}

// A date `d` months (fractional) from the first of `ym`, for highlighting one month column.
function shift(ym, d) {
  const [y, mo] = ym.split('-').map(Number)
  const t = new Date(Date.UTC(y, mo - 1, 1)).getTime() + d * 30.44 * 864e5
  return new Date(t).toISOString().slice(0, 10)
}

