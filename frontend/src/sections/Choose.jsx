import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { INK, GOOD, BAD, SERIES, rgba } from '../theme'
import { pct, toDate } from '../format'
import { fmtM, tiltToday, totals } from '../riskModel'
import { usePageViews } from '../components/Filters'
import { refName, riskOf, PLAIN } from './Tracks'
import { TRACK_NAME } from './Scoreboard'
import { backdrop, BACKDROP_OPTIONS } from './backdrop'

// Method deep dive: one Scoreboard method against MTA, month by month on 2021-26. Top: how much of each month's
// fuel it locked in vs MTA, with what it saved (green) or cost (red) behind. Bottom: what that made each gallon
// cost (locked share at the hedge price + the rest at the market price) vs what MTA paid.
const COL = '#7c3aed'
const signM = (v) => `${v >= 0 ? '+' : '−'}${fmtM(Math.abs(v))}`
const gr = (v) => (Math.abs(v) < 5e4 ? undefined : v > 0 ? 'var(--good)' : 'var(--bad)')
const nice = refName

export default function Choose({ data, section, total, setContext, next, onNext }) {
  const rm = data.risk_model
  const T = rm.tracks
  const past = rm.margin.past
  const [track, setTrack] = useState('B')
  const [unit, setUnit] = useState('pct')
  const [bg, setBg] = useState('saved')
  const [picked, setPicked] = useState(T.best.B)
  const views = usePageViews({ setContext, page: 'plan', names: { list: 'Pick a method', cov: 'How much it locked in vs MTA', price: 'What each gallon cost vs MTA' } })
  const focus = views.focus
  const rows = T.table.filter((r) => r.track === track && r.method !== 'MTA as reported' && T.series[track][r.method])
    .sort((a, b) => b['saved total'] - a['saved total'])
  const m = rows.some((r) => r.method === picked) ? picked : rows.find((r) => r.family !== 'ceiling').method
  const xm = T.months.map(toDate)
  const cov = T.series[track][m].coverage, mtaCov = T.series.A['MTA as reported'].coverage
  const cash = (c) => c.map((v, i) => (v * past.gallons[i] * past.F[i]) / 1e6)
  const y = (c) => (unit === 'pct' ? c : cash(c))
  const sv = T.series[track][m].saved
  const k = riskOf(T.months, sv), r0 = T.table.find((r) => r.track === track && r.method === m)
  const mtaRow = T.table.find((r) => r.track === track && r.method === 'MTA as reported')
  const helped = sv.filter((v) => v > 5e3).length, cost = sv.filter((v) => v < -5e3).length
    // From the notebook: MTA's holdings at the decision report at their price, the extra at the report's hedge price, the rest at spot.
  const pm = T.series[track][m].cost || past.cost_reported, pmta = past.cost_reported
  const avg = (a) => a.reduce((s, v, i) => s + v * past.gallons[i], 0) / past.gallons.reduce((s, g) => s + g, 0)

  // Next 12 months: only methods that need no price forecast can plan ahead.
  const existing = totals(rm, rm.months.map((x) => x.hedged / x.expected)).existing
  const dialOf = { 'Optimization: cheapest on average': 0, 'Optimization: balanced': 0.5, 'Optimization: safest': 1 }
  const front = (d) => rm.frontier.reduce((b, f) => (Math.abs(f.dial - d) < Math.abs(b.dial - d) ? f : b)).coverage
  const ahead = m in dialOf ? (track === 'A' ? front(dialOf[m]) : Math.min(0.7, Math.max(0.5, front(dialOf[m]))))
    : m === 'Futures tilt: neutral' ? 0.5 + Math.max(0, tiltToday(rm, 0)) : m === 'Futures tilt: fear of a spike' ? 0.5 + Math.max(0, tiltToday(rm, 1))
    : m === 'Flat 50%' ? 0.5 : m.startsWith('Fixed +') ? 0.5 + rm.margin.default : null
  const back = backdrop(bg, { x: xm, past, methods: [sv], colors: [COL], names: [nice(m)] })
  const stop = (el) => <span onClick={(e) => e.stopPropagation()}>{el}</span>
  // The split, read from the notebook: selection months (validation) and the untouched test months.
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const selM = T.months.filter((_, i) => T.select[i]), testM = past.months.filter((_, i) => past.test[i])
  const splitTag = `Selected on ${selM[0].slice(0, 4)}–${selM.at(-1).slice(2, 4)} · tested ${MON[+testM[0].slice(5, 7) - 1]}–${MON[+testM.at(-1).slice(5, 7) - 1]} ${testM[0].slice(0, 4)}`

  const cards = {
    list: (
      <Card key="list" {...views.card('list')} title="Pick a method" sub="Sorted by saved vs MTA, 2021–26">
        <div onClick={(e) => e.stopPropagation()} style={{ marginBottom: 4 }}><Chips value={track} onChange={setTrack} options={[{ value: 'A', label: 'Free hedge' }, { value: 'B', label: '50% floor' }]} /></div>
        <div className="scroll">
          <table className="t tight numnowrap pick">
            <tbody>{rows.map((r) => (
              <tr key={r.method} className={r.method === m ? 'hl' : ''} style={{ cursor: 'pointer' }} onClick={() => setPicked(r.method)} title={PLAIN[r.method] || r.note}>
                <td style={{ width: 22 }}><span className={`pick-box round${r.method === m ? ' on' : ''}`} style={r.method === m ? { background: COL, borderColor: COL } : undefined} /></td>
                <td>{nice(r.method)}</td>
                <td className="num" style={{ color: gr(r['saved total']), fontWeight: 700 }}>{signM(r['saved total'])}</td>
              </tr>))}</tbody>
          </table>
        </div>
      </Card>
    ),
    cov: (
      <Card key="cov" {...views.card('cov')} title={`How much ${nice(m)} locked in vs MTA`}
        sub={`${TRACK_NAME[track]} · lines = ${unit === 'pct' ? 'share of each month’s fuel locked in' : 'dollars of fuel locked in (gallons × hedge price)'} · bars = ${bg === 'saved' ? 'saved (green) or cost (red) vs MTA that month' : 'diesel minus the hedge price that month (blue = locking in paid)'}`}
        right={stop(<span style={{ display: 'inline-flex', gap: 6 }}><Chips value={bg} onChange={setBg} options={BACKDROP_OPTIONS} /><Chips value={unit} onChange={setUnit} options={[{ value: 'pct', label: '%' }, { value: 'usd', label: '$' }]} /></span>)}>
        <Legend items={[{ label: 'MTA actual', color: INK.text }, { label: nice(m), color: COL }, ...back.legend]} />
        <Chart fill min={120} data={[
          ...back.traces,
          { x: xm, y: y(mtaCov), type: 'scatter', mode: 'lines', line: { color: INK.text, width: 2.5, shape: 'hv' }, name: 'MTA', hovertemplate: unit === 'pct' ? 'MTA %{y:.0%}<extra></extra>' : 'MTA %{y:$,.1f}M<extra></extra>' },
          { x: xm, y: y(cov), type: 'scatter', mode: 'lines', line: { color: COL, width: 2, shape: 'hv' }, name: nice(m), hovertemplate: `${nice(m)} ${unit === 'pct' ? '%{y:.0%}' : '%{y:$,.1f}M'}<extra></extra>` },
        ]} layout={{ hovermode: 'x unified', showlegend: false, margin: { r: 56 }, bargap: 0.1,
          yaxis: unit === 'pct' ? { tickformat: '.0%', range: [0, 1] } : { tickprefix: '$', ticksuffix: 'M', rangemode: 'tozero' },
          yaxis2: { overlaying: 'y', side: 'right', showgrid: false, zeroline: true, zerolinecolor: INK.faint, ...back.y2 },
          xaxis: { tickformat: '%Y' } }} />
      </Card>
    ),
    price: (
      <Card key="price" {...views.card('price')} title={`What each gallon cost: ${nice(m)} vs MTA`}
        sub="Locked share at the hedge price + the rest at what diesel really cost that month · $/gal">
        <Legend items={[{ label: `MTA paid (avg $${avg(pmta).toFixed(2)})`, color: INK.text }, { label: `${nice(m)} (avg $${avg(pm).toFixed(2)})`, color: COL }, { label: 'Hedge price', color: SERIES.hedge || INK.muted, dash: true }, { label: 'Market price', color: INK.faint }]} />
        <Chart fill min={120} data={[
          { x: xm, y: past.realised, type: 'scatter', mode: 'lines', line: { color: INK.faint, width: 1 }, name: 'Market', hovertemplate: 'market %{y:$.2f}<extra></extra>' },
          { x: xm, y: past.F, type: 'scatter', mode: 'lines', line: { color: SERIES.hedge || INK.muted, width: 1.5, dash: 'dot' }, name: 'Hedge price', hovertemplate: 'hedge price %{y:$.2f}<extra></extra>' },
          { x: xm, y: pmta, type: 'scatter', mode: 'lines', line: { color: INK.text, width: 2.5 }, name: 'MTA', hovertemplate: 'MTA paid %{y:$.2f}<extra></extra>' },
          { x: xm, y: pm, type: 'scatter', mode: 'lines', line: { color: COL, width: 2 }, name: nice(m), hovertemplate: `${nice(m)} %{y:$.2f}<extra></extra>` },
        ]} layout={{ hovermode: 'x unified', showlegend: false, yaxis: { tickprefix: '$', tickformat: '.2f' }, xaxis: { tickformat: '%Y' } }} />
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus" title="2025 is a gap: the 2026 decisions started in MTA’s January 2025 report, so 2025 is scored but not used to select.">{splitTag}</span>}
        keepLede lede="One method at a time against MTA. 2025 is a gap between selection and test: the 2026 decisions started in January 2025, so 2025 is scored but not used to select."
        right={<span className="pill">{TRACK_NAME[track]}</span>} />
      <div className="kpis">
        <Kpi label={`${nice(m)} vs MTA`} value={signM(r0['saved total'])} foot={`saved 2021–26 · 2025 alone ${signM(r0['saved 2025'])}`} color={COL} highlight />
        <Kpi label="Locked in on average" value={`${pct(r0['avg coverage'])} vs ${pct(mtaRow['avg coverage'])}`} foot="this method vs MTA" />
        <Kpi label="Cost per gallon" value={`$${avg(pm).toFixed(2)} vs $${avg(pmta).toFixed(2)}`} foot="this method vs MTA, 2021–26 average" />
        <Kpi label="Months it helped / cost" value={<><span style={{ color: 'var(--good)' }}>{helped}</span> / <span style={{ color: 'var(--bad)' }}>{cost}</span></>} foot={`worst year ${signM(k.worstYear)} (${k.worstYearLabel})`} />
        <Kpi label="Next 12 months with this method" value={ahead == null ? 'Needs a forecast' : `${pct(existing)} → ${pct(ahead)}`} foot={ahead == null ? 'only rules and optimizations plan ahead here' : 'locked in now → with this method'} />
      </div>
      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,0.55fr) minmax(0,1.6fr)' }}>
          {cards.list}
          <div className="stack">{cards.cov}{cards.price}</div>
        </div>
      )}
      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> {nice(m)} locked in {r0['avg coverage'] > mtaRow['avg coverage'] ? 'more' : 'less'} than MTA on average ({pct(r0['avg coverage'])} vs {pct(mtaRow['avg coverage'])}), so each gallon cost ${avg(pm).toFixed(2)} instead of ${avg(pmta).toFixed(2)}: {r0['saved total'] >= 0 ? 'saved' : 'lost'} {fmtM(Math.abs(r0['saved total']))} against MTA over 2021–26, helping in {helped} months and costing money in {cost}. {ahead != null ? `For the next 12 months it would lock in ${pct(ahead)}, up from the ${pct(existing)} MTA holds now.` : ''}
      </Takeaway>
    </>
  )
}
