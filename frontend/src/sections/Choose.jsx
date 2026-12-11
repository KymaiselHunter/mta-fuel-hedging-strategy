import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { INK, GOOD, BAD, rgba } from '../theme'
import { pct, toDate } from '../format'
import { fmtM, tiltToday, totals } from '../riskModel'
import { usePageViews } from '../components/Filters'
import { refName, riskOf, PLAIN } from './Tracks'
import { TRACK_NAME } from './Scoreboard'

// Decision: pick Scoreboard methods and see, month by month on 2021-26, how much MTA locked in vs how much
// each method would have, with the first method's saving vs MTA (green = helped, red = cost) behind the lines.
const LINE = ['#7c3aed', '#d97706', '#0891b2']
const signM = (v) => `${v >= 0 ? '+' : '−'}${fmtM(Math.abs(v))}`
const gr = (v) => (Math.abs(v) < 5e4 ? undefined : v > 0 ? 'var(--good)' : 'var(--bad)')
const nice = refName

export default function Choose({ data, section, total, next, onNext, setContext, onRestart }) {
  const rm = data.risk_model
  const T = rm.tracks
  const past = rm.margin.past
  const [track, setTrack] = useState('B')
  const [unit, setUnit] = useState('pct')
  const [picked, setPicked] = useState([T.best.B])
  const views = usePageViews({ setContext, page: 'plan', names: { list: 'Pick methods', chart: 'MTA vs the method, month by month' } })
  const focus = views.focus
  const rows = T.table.filter((r) => r.track === track && r.method !== 'MTA as reported' && T.series[track][r.method])
    .sort((a, b) => b['saved total'] - a['saved total'])
  const sel = picked.filter((m) => rows.some((r) => r.method === m))
  const show = sel.length ? sel : [rows.find((r) => r.family !== 'ceiling').method]
  const toggle = (m) => setPicked((p) => (p.includes(m) ? p.filter((x) => x !== m) : [...p.filter((x) => rows.some((r) => r.method === x)), m].slice(-3)))
  const xm = T.months.map(toDate)
  const cash = (cov) => cov.map((c, i) => (c * past.gallons[i] * past.F[i]) / 1e6) // $M of fuel locked in that month
  const y = (cov) => (unit === 'pct' ? cov : cash(cov))
  const mtaCov = T.series.A['MTA as reported'].coverage
  const first = show[0], sv = T.series[track][first].saved
  const k = riskOf(T.months, sv), r0 = T.table.find((r) => r.track === track && r.method === first)
  const helped = sv.filter((v) => v > 5e3).length, cost = sv.filter((v) => v < -5e3).length

  // Next 12 months for the first method: only the optimizations can plan ahead (no price forecast needed).
  const existing = totals(rm, rm.months.map((m) => m.hedged / m.expected)).existing
  const dialOf = { 'Optimization: cheapest on average': 0, 'Optimization: balanced': 0.5, 'Optimization: safest': 1 }
  const front = (d) => rm.frontier.reduce((b, f) => (Math.abs(f.dial - d) < Math.abs(b.dial - d) ? f : b)).coverage
  const ahead = first in dialOf ? (track === 'A' ? front(dialOf[first]) : Math.min(0.7, Math.max(0.5, front(dialOf[first]))))
    : first === 'Futures tilt: neutral' ? 0.5 + Math.max(0, tiltToday(rm, 0)) : first === 'Futures tilt: fear of a spike' ? 0.5 + Math.max(0, tiltToday(rm, 1))
    : first === 'Flat 50%' ? 0.5 : first.startsWith('Fixed +') ? 0.5 + rm.margin.default : null

  const cards = {
    list: (
      <Card key="list" {...views.card('list')} title="Pick up to 3 methods" sub="Sorted by saved vs MTA, 2021–26 · the first one picked sets the green/red bars">
        <div onClick={(e) => e.stopPropagation()} style={{ marginBottom: 4 }}><Chips value={track} onChange={setTrack} options={[{ value: 'A', label: 'Free hedge' }, { value: 'B', label: '50% floor' }]} /></div>
        <div className="scroll">
          <table className="t tight numnowrap pick">
            <tbody>{rows.map((r) => {
              const i = show.indexOf(r.method)
              return (
                <tr key={r.method} className={i >= 0 ? 'hl' : ''} style={{ cursor: 'pointer' }} onClick={() => toggle(r.method)} title={PLAIN[r.method] || r.note}>
                  <td style={{ width: 22 }}><span className={`pick-box${i >= 0 ? ' on' : ''}`} style={i >= 0 ? { background: LINE[i], borderColor: LINE[i] } : undefined}>{i >= 0 ? i + 1 : ''}</span></td>
                  <td>{nice(r.method)}</td>
                  <td className="num" style={{ color: gr(r['saved total']), fontWeight: 700 }}>{signM(r['saved total'])}</td>
                </tr>)
            })}</tbody>
          </table>
        </div>
      </Card>
    ),
    chart: (
      <Card key="chart" {...views.card('chart')} title={`MTA vs ${show.map(nice).join(', ')}`}
        sub={`${TRACK_NAME[track]} · lines = ${unit === 'pct' ? 'share of each month’s fuel locked in' : 'dollars of fuel locked in that month (gallons × hedge price)'} · bars = what ${nice(first)} saved (green) or cost (red) vs MTA that month`}
        right={<span onClick={(e) => e.stopPropagation()}><Chips value={unit} onChange={setUnit} options={[{ value: 'pct', label: '% of fuel' }, { value: 'usd', label: '$ locked in' }]} /></span>}>
        <Legend items={[{ label: 'MTA actual', color: INK.text }, ...show.map((m, i) => ({ label: nice(m), color: LINE[i] })), { label: 'Saved', color: GOOD, box: true }, { label: 'Cost', color: BAD, box: true }]} />
        <Chart fill min={170} data={[
          { x: xm, y: sv.map((v) => v / 1e6), type: 'bar', yaxis: 'y2', marker: { color: sv.map((v) => rgba(v >= 0 ? GOOD : BAD, 0.35)) }, name: 'Saved vs MTA', hovertemplate: 'saved vs MTA %{y:$,.2f}M<extra></extra>' },
          { x: xm, y: y(mtaCov), type: 'scatter', mode: 'lines', line: { color: INK.text, width: 2.5, shape: 'hv' }, name: 'MTA', hovertemplate: unit === 'pct' ? 'MTA %{y:.0%}<extra></extra>' : 'MTA %{y:$,.1f}M<extra></extra>' },
          ...show.map((m, i) => ({ x: xm, y: y(T.series[track][m].coverage), type: 'scatter', mode: 'lines', line: { color: LINE[i], width: 2, shape: 'hv' }, name: nice(m),
            hovertemplate: `${nice(m)} ${unit === 'pct' ? '%{y:.0%}' : '%{y:$,.1f}M'}<extra></extra>` })),
        ]} layout={{ hovermode: 'x unified', showlegend: false, margin: { r: 56 }, bargap: 0.1,
          yaxis: unit === 'pct' ? { tickformat: '.0%', range: [0, 1], title: { text: 'locked in', font: { size: 10 } } } : { tickprefix: '$', ticksuffix: 'M', rangemode: 'tozero', title: { text: 'locked in', font: { size: 10 } } },
          yaxis2: { overlaying: 'y', side: 'right', tickprefix: '$', ticksuffix: 'M', showgrid: false, zeroline: true, zerolinecolor: INK.faint, title: { text: 'saved that month', font: { size: 10 } } },
          xaxis: { tickformat: '%Y' } }} />
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Validation 2021–26</span>}
        lede="Pick any method from the Scoreboard: how much would it have locked in each month compared with MTA, and in which months did that help or cost money?"
        right={<span className="pill">{TRACK_NAME[track]}</span>} />
      <div className="kpis">
        <Kpi label={`${nice(first)} vs MTA`} value={signM(r0['saved total'])} foot="saved 2021–26, months no model trained on" color={LINE[0]} highlight />
        <Kpi label="Locked in on average" value={`${pct(r0['avg coverage'])} vs ${pct(T.table.find((r) => r.track === track && r.method === 'MTA as reported')['avg coverage'])}`} foot="this method vs MTA" />
        <Kpi label="Months it helped / cost" value={<><span style={{ color: 'var(--good)' }}>{helped}</span> / <span style={{ color: 'var(--bad)' }}>{cost}</span></>} foot={`of ${sv.length} months`} />
        <Kpi label="Worst year vs MTA" value={signM(k.worstYear)} foot={k.worstYearLabel} color={k.worstYear < -5e4 ? '#dc2626' : '#059669'} />
        <Kpi label="Next 12 months with this method" value={ahead == null ? 'Needs a forecast' : `${pct(existing)} → ${pct(ahead)}`} foot={ahead == null ? 'only the optimizations plan ahead here' : 'locked in now → with this method'} />
      </div>
      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,0.62fr) minmax(0,1.6fr)' }}>{cards.list}{cards.chart}</div>
      )}
      <Takeaway next={null} onNext={onRestart} label="Back to the start ↺">
        <b>Takeaway.</b> {nice(first)} locked in {r0['avg coverage'] > T.table.find((r) => r.track === track && r.method === 'MTA as reported')['avg coverage'] ? 'more' : 'less'} than MTA on average ({pct(r0['avg coverage'])}) and {r0['saved total'] >= 0 ? 'saved' : 'lost'} {fmtM(Math.abs(r0['saved total']))} against MTA over 2021–26: it helped in {helped} months and cost money in {cost}. {ahead != null ? `For the next 12 months it would lock in ${pct(ahead)}, up from the ${pct(existing)} MTA holds now.` : ''}
      </Takeaway>
    </>
  )
}
