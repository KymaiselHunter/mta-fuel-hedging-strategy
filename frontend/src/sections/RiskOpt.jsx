import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { INK, GOOD, BAD } from '../theme'
import { pct, toDate } from '../format'
import { fmtM, tiltToday, signPct } from '../riskModel'
import { usePageViews } from '../components/Filters'
import { riskOf } from './Tracks'

// Risk-aware optimization (notebook Parts 4-7): where the Scoreboard's optimization rows come from.
// Track A: the Part 6 optimizer picks total coverage each MTA decision month at risk dial 0 / 0.5 / 1.
// Track B: the futures tilt sets the margin over 50% from where the four scenarios sit vs the hedge price.
const DIAL = [
  { m: 'Optimization: cheapest on average', label: 'Cheapest (dial 0)', dial: 0, color: '#a78bfa' },
  { m: 'Optimization: balanced', label: 'Balanced (dial 0.5)', dial: 0.5, color: '#7c3aed' },
  { m: 'Optimization: safest', label: 'Safest (dial 1)', dial: 1, color: '#4c1d95' },
]
const TILT = [
  { m: 'Futures tilt: neutral', label: 'Tilt: neutral', fear: 0, color: '#0891b2' },
  { m: 'Futures tilt: fear of a spike', label: 'Tilt: fear of a spike', fear: 1, color: '#7c3aed' },
]
const signM = (v) => `${v >= 0 ? '+' : '−'}${fmtM(Math.abs(v))}`
const gr = (v) => (Math.abs(v) < 5e4 ? undefined : v > 0 ? 'var(--good)' : 'var(--bad)')

export default function RiskOpt({ data, section, total, next, onNext, setContext }) {
  const rm = data.risk_model
  const T = rm.tracks
  const [kind, setKind] = useState('dial')
  const views = usePageViews({ setContext, page: 'riskopt', names: { how: 'How the optimizer decides', dial: 'The risk dial, today', past: 'What each setting hedged, 2021–26' } })
  const focus = views.focus
  const row = (tr, m) => T.table.find((r) => r.track === tr && r.method === m)
  const xm = T.months.map(toDate)
  const set = kind === 'dial' ? DIAL : TILT
  const tr = kind === 'dial' ? 'A' : 'B'
  const mta = T.series.A['MTA as reported'].coverage
  const F = rm.frontier
  const at = (d) => F.reduce((b, f) => (Math.abs(f.dial - d) < Math.abs(b.dial - d) ? f : b))
  const stop = (el) => <span onClick={(e) => e.stopPropagation()}>{el}</span>

  const cards = {
    how: (
      <Card key="how" {...views.card('how')} title="How the optimizer decides">
        <ol className="road how">
          <li><span className="road-n">1</span><div><div className="road-q"><b>Possible prices</b></div><div className="road-a">Market today’s four scenarios × 500 random paths = 2,000 possible years.</div></div></li>
          <li><span className="road-n">2</span><div><div className="road-q"><b>The bill on every path</b></div><div className="road-a">For any amount locked in: the average bill, and the bad-year bill (worst 5% of paths).</div></div></li>
          <li><span className="road-n">3</span><div><div className="road-q"><b>The risk dial</b></div><div className="road-a">Score = (1 − dial) × average + dial × bad year, plus a penalty for over-hedging. Dial 0 = <b>cheapest</b>, 0.5 = <b>balanced</b>, 1 = <b>safest</b>.</div></div></li>
          <li><span className="road-n">4</span><div><div className="road-q"><b>Solve</b></div><div className="road-a">A linear program picks each month’s gallons with the lowest score. Backtested at every MTA report since 2021, with only prices known then.</div></div></li>
          <li><span className="road-n">5</span><div><div className="road-q"><b>Futures tilt (50% floor rule)</b></div><div className="road-a">Keep MTA’s 50%, add 0 to +20% = how far the scenarios’ average sits above the hedge price. <b>Fear of a spike</b>: Bull counts double, Bear not at all.</div></div></li>
        </ol>
      </Card>
    ),
    dial: (
      <Card key="dial" {...views.card('dial')} title="The risk dial, today: next 12 months" sub="Turning the dial up locks in more: the average bill barely moves, the bad-year bill drops">
        <Legend items={[{ label: 'Average bill', color: INK.muted }, { label: 'Bad-year bill (worst 5%)', color: BAD }, { label: 'Locked in (right axis)', color: '#7c3aed', dash: true }]} />
        <Chart fill min={150} data={[
          { x: F.map((f) => f.dial), y: F.map((f) => f['expected bill'] / 1e6), type: 'scatter', mode: 'lines+markers', line: { color: INK.muted, width: 2 }, name: 'Average', hovertemplate: 'average %{y:$,.0f}M<extra></extra>' },
          { x: F.map((f) => f.dial), y: F.map((f) => f['bad-year bill (CVaR 95%)'] / 1e6), type: 'scatter', mode: 'lines+markers', line: { color: BAD, width: 2 }, name: 'Bad year', hovertemplate: 'bad year %{y:$,.0f}M<extra></extra>' },
          { x: F.map((f) => f.dial), y: F.map((f) => f.coverage), yaxis: 'y2', type: 'scatter', mode: 'lines', line: { color: '#7c3aed', width: 2, dash: 'dot' }, name: 'Locked in', hovertemplate: 'locked in %{y:.0%}<extra></extra>' },
        ]} layout={{ hovermode: 'x unified', showlegend: false, margin: { r: 50 },
          xaxis: { title: { text: 'Risk dial', font: { size: 10 } }, tickvals: [0, 0.5, 1], ticktext: ['0 cheapest', '0.5 balanced', '1 safest'] },
          yaxis: { tickprefix: '$', ticksuffix: 'M' }, yaxis2: { overlaying: 'y', side: 'right', tickformat: '.0%', range: [0, 1], showgrid: false } }} />
        <div className="note" style={{ marginTop: 4 }}>Today: dial 0 locks in {pct(at(0).coverage)}, dial 1 locks in {pct(at(1).coverage)}. The futures tilt says {signPct(tiltToday(rm, 0))} (neutral) or {signPct(tiltToday(rm, 1))} (fear of a spike) on top of 50%.</div>
      </Card>
    ),
    past: (
      <Card key="past" {...views.card('past')} title="What each setting hedged, 2021–26"
        sub={kind === 'dial' ? 'Share of each month’s fuel locked in · free hedge (0–95%) · gray = what MTA actually locked in' : 'Share locked in = 50% + the tilt’s margin · gray = what MTA actually locked in'}
        right={stop(<Chips value={kind} onChange={setKind} options={[{ value: 'dial', label: 'Risk dial' }, { value: 'tilt', label: 'Futures tilt' }]} />)}>
        <Legend items={[{ label: 'MTA actual', color: INK.muted }, ...set.map((s) => ({ label: s.label, color: s.color }))]} />
        <Chart fill min={150} data={[
          { x: xm, y: mta, type: 'scatter', mode: 'lines', line: { color: INK.muted, width: 2.5 }, name: 'MTA', hovertemplate: 'MTA %{y:.0%}<extra></extra>' },
          ...set.map((s) => ({ x: xm, y: T.series[tr][s.m].coverage, type: 'scatter', mode: 'lines', line: { color: s.color, width: 2, shape: 'hv' }, name: s.label, hovertemplate: `${s.label} %{y:.0%}<extra></extra>` })),
        ]} layout={{ hovermode: 'x unified', showlegend: false, yaxis: { tickformat: '.0%', range: [0, 1] }, xaxis: { tickformat: '%Y' } }} />
        <table className="t tight numnowrap" style={{ marginTop: 4 }}>
          <thead><tr><th>Setting</th><th className="num">Locked</th><th className="num">vs MTA</th><th className="num">Worst yr</th></tr></thead>
          <tbody>{set.map((s) => {
            const r = row(tr, s.m), k = riskOf(T.months, T.series[tr][s.m].saved)
            return <tr key={s.m}><td><span className="fdot" style={{ background: s.color }} />{s.label}</td><td className="num">{pct(r['avg coverage'])}</td>
              <td className="num" style={{ color: gr(r['saved total']), fontWeight: 700 }}>{signM(r['saved total'])}</td>
              <td className="num" style={{ color: gr(k.worstYear) }}><span title={k.worstYearLabel}>{signM(k.worstYear)}</span></td></tr>
          })}</tbody>
        </table>
      </Card>
    ),
  }

  const bal = row('A', 'Optimization: balanced'), spike = row('B', 'Futures tilt: fear of a spike')
  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook Parts 4–7</span>}
        lede="Instead of guessing the price, plan for many possible prices at once and choose how much bad-year risk to accept. This is where the Scoreboard’s optimization rows come from."
        right={<span className="pill">Same 2021–26 months as the Scoreboard</span>} />
      <div className="kpis">
        <Kpi label="Safest, free hedge" value={signM(row('A', 'Optimization: safest')['saved total'])} foot="risk dial 1 · saved vs MTA 2021–26" color="#4c1d95" highlight />
        <Kpi label="Balanced, free hedge" value={signM(bal['saved total'])} foot="risk dial 0.5" color="#7c3aed" />
        <Kpi label="Cheapest, free hedge" value={signM(row('A', 'Optimization: cheapest on average')['saved total'])} foot="risk dial 0" color="#a78bfa" />
        <Kpi label="Futures tilt, fear of a spike" value={signM(spike['saved total'])} foot="50% floor + up to 20% · Scoreboard winner" color="#7c3aed" />
        <Kpi label="Today’s tilt" value={signPct(tiltToday(rm, 1))} foot="margin on top of 50%, next 12 months" />
      </div>
      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1.1fr) minmax(0,0.95fr) minmax(0,1.15fr)' }}>{cards.how}{cards.dial}{cards.past}</div>
      )}
      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> The optimizer never forecasts a price; it weighs an average year against a bad year. Locking in more mostly buys protection from a spike, which is why the safer settings and the fear-of-a-spike tilt did best in 2021–26, years with two big spikes. The tilt with MTA’s 50% floor saved {signM(spike['saved total'])}.
      </Takeaway>
    </>
  )
}
