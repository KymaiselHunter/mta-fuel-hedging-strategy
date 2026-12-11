import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { INK, BAD, SCENARIO, rgba } from '../theme'
import { pct, usd, toDate, monthLabel } from '../format'
import { fmtM, tiltToday, signPct, SCEN, SCEN_KEY } from '../riskModel'
import { usePageViews } from '../components/Filters'

// Risk-aware optimization, built step by step (notebook Parts 4-6):
//   1. scenarios from history: Bear / Bull = 10th / 90th percentile of what diesel did after past high-price months
//   2. 500 random paths around each scenario line = 2,000 possible futures
//   3. the next 12 months' bill on every path, for any plan: average and bad year (worst 5%)
//   4. the risk dial trades the average against the bad year and picks the plan; and what each setting did in 2021-26.
const color = (n) => SCENARIO[SCEN_KEY[n]].color
const DIAL = [
  { m: 'Optimization: cheapest on average', label: 'Dial 0 · cheapest', key: 'dial 0', dial: 0, color: '#a78bfa' },
  { m: 'Optimization: balanced', label: 'Dial 0.5 · balanced', key: 'dial 0.5', dial: 0.5, color: '#7c3aed' },
  { m: 'Optimization: safest', label: 'Dial 1 · safest', key: 'dial 1', dial: 1, color: '#4c1d95' },
]
const TILT = [
  { m: 'Futures tilt: neutral', label: 'Tilt: neutral', color: '#0891b2' },
  { m: 'Futures tilt: fear of a spike', label: 'Tilt: fear of a spike', color: '#7c3aed' },
]
const signM = (v) => `${v >= 0 ? '+' : '−'}${fmtM(Math.abs(v))}`
// Average and bad-year (average of the worst 5%) of a list of equally likely bills.
// Equal-width bins for a bar chart (plotly's own histogram does not draw inside the shared Chart wrapper).
const bins = (v, size, lo) => { const c = new Map(); v.forEach((x) => { const k = lo + size * Math.floor((x - lo) / size); c.set(k, (c.get(k) || 0) + 1) }); const ks = [...c.keys()].sort((a, b) => a - b); return { x: ks.map((k) => k + size / 2), y: ks.map((k) => c.get(k)) } }

export default function RiskOpt({ data, section, total, next, onNext, setContext }) {
  const rm = data.risk_model
  const T = rm.tracks
  const sc = rm.scenarios, past = sc.past, B = rm.build, spot = rm.settings.spot
  const [h, setH] = useState(12)
  const [scen, setScen] = useState('Bull')
  const [dial, setDial] = useState('dial 0.5')
  const [dview, setDview] = useState('today')
  const [kind, setKind] = useState('dial')
  const views = usePageViews({ setContext, page: 'riskopt', names: { hist: '1 · Scenarios from history', paths: '2 · 500 paths per scenario', bills: '3 · The bill on every path', dial: '4 · The dial picks the plan' } })
  const focus = views.focus
  const stop = (el) => <span onClick={(e) => e.stopPropagation()}>{el}</span>
  const k = h - 1
  const outcomes = past.ratios.map((r) => r[k] * spot)
  const at = (n) => sc.centres[n][k]
  const xm = [toDate(rm.settings.spot_month), ...sc.months.map(toDate)]
  const row = (tr, m) => T.table.find((r) => r.track === tr && r.method === m)
  const F = rm.frontier
  const near = (d) => F.reduce((b, f) => (Math.abs(f.dial - d) < Math.abs(b.dial - d) ? f : b))
  const none = rm.today.benchmarks['No new hedges']
  const H_OPTS = [{ value: 6, label: '6 months' }, { value: 12, label: '12 months' }, { value: sc.months.length, label: `${sc.months.length} months` }]

  const years = [...new Set(T.months.map((m) => m.slice(0, 4)))]
  const byYear = (sv) => years.map((y) => T.months.reduce((s, m, i) => s + (m.startsWith(y) ? sv[i] : 0), 0))
  const set = kind === 'dial' ? DIAL : TILT, tr = kind === 'dial' ? 'A' : 'B'

  const cards = {
    hist: (
      <Card key="hist" {...views.card('hist')} title="1 · Where Bear and Bull come from"
        sub={`Each bar: one of the ${past.ratios.length} past months diesel cost over ${usd(past.threshold)}/gal (${past.history_from.slice(0, 4)}–${past.history_to.slice(0, 4)}) · its price ${h} months later ÷ its start price × today’s ${usd(spot)}`}
        right={stop(<Chips value={h} onChange={setH} options={H_OPTS} />)}>
        <Legend items={[{ label: 'Past outcomes, scaled to today', color: INK.faint, box: true }, ...SCEN.map((n) => ({ label: `${n} ${usd(at(n))}`, color: color(n) }))]} />
        <Chart fill min={120} data={[
          { ...bins(outcomes, 0.25, 0), type: 'bar', width: 0.23, marker: { color: rgba(INK.muted, 0.45) }, hovertemplate: '%{y} past months ended near %{x:$.2f}<extra></extra>' },
        ]} layout={{ bargap: 0.05, hovermode: 'closest', showlegend: false, margin: { t: 26 },
          xaxis: { tickprefix: '$', tickformat: '.2f', title: { text: `diesel price ${h} months from now ($/gal)`, font: { size: 10 } } },
          yaxis: { nticks: 3, title: { text: 'past months', font: { size: 10 } } },
          shapes: SCEN.map((n) => ({ type: 'line', x0: at(n), x1: at(n), yref: 'paper', y0: 0, y1: 1, line: { color: color(n), width: 2.5, dash: n === 'Hedge price' || n === 'Flat' ? 'dot' : 'solid' } })),
          annotations: ['Bear', 'Bull'].map((n) => ({ x: at(n), yref: 'paper', y: 1, yanchor: 'bottom', text: `<b>${n}</b> ${n === 'Bull' ? '90th' : '10th'} pct`, showarrow: false, font: { size: 10, color: color(n) } })) }} />
        <div className="note" style={{ marginTop: 4 }}><b style={{ color: color('Bull') }}>Bull</b> is not picked from the simulations: it is the 90th percentile of these real outcomes (1 in 10 went higher), for every month ahead. <b style={{ color: color('Bear') }}>Bear</b> is the 10th.</div>
      </Card>
    ),
    paths: (
      <Card key="paths" {...views.card('paths')} title={`2 · 500 possible paths around ${scen}`}
        sub={`Thin lines: ${B ? B.samples[scen].length : 0} of the ${B ? B.paths_per_scenario : 500} simulated paths · shaded: where 90% of them fall · each path adds real month-to-month moves from 2006–26 at half size, then the cloud is centred on the line`}
        right={stop(<Chips value={scen} onChange={setScen} options={SCEN.map((n) => ({ value: n, label: n }))} />)}>
        <Legend items={[{ label: `${scen} line (centre)`, color: color(scen) }, { label: 'Simulated paths', color: rgba(color(scen), 0.5) }, { label: '90% of paths', color: rgba(color(scen), 0.2), box: true }]} />
        <Chart fill min={120} data={[
          { x: [...xm, ...[...xm].reverse()], y: [spot, ...sc.p95[scen], ...[...sc.p05[scen]].reverse(), spot], type: 'scatter', fill: 'toself', fillcolor: rgba(color(scen), 0.12), line: { width: 0 }, hoverinfo: 'skip' },
          ...(B ? B.samples[scen].map((p) => ({ x: xm, y: [spot, ...p], type: 'scatter', mode: 'lines', line: { color: rgba(color(scen), 0.35), width: 1 }, hoverinfo: 'skip' })) : []),
          { x: xm, y: [spot, ...sc.centres[scen]], type: 'scatter', mode: 'lines', line: { color: color(scen), width: 3 }, hovertemplate: `${scen} %{y:$.2f}<extra></extra>` },
        ]} layout={{ hovermode: 'closest', showlegend: false, yaxis: { tickprefix: '$', tickformat: '.2f' }, xaxis: { tickformat: '%b ’%y' },
          shapes: [{ type: 'line', x0: toDate(rm.months.at(-1).month), x1: toDate(rm.months.at(-1).month), yref: 'paper', y0: 0, y1: 1, line: { color: INK.muted, dash: 'dot', width: 1 } }],
          annotations: [{ x: toDate(rm.months.at(-1).month), yref: 'paper', y: 1, text: '12-month plan ends', showarrow: false, xanchor: 'left', yanchor: 'top', xshift: 3, font: { size: 10 } }] }} />
        <div className="note" style={{ marginTop: 4 }}>Four scenarios × 500 paths = <b>2,000 possible futures</b>, each equally likely. They are not forecasts; they are the range the plan has to survive.</div>
      </Card>
    ),
    bills: (() => {
      const d = DIAL.find((x) => x.key === dial)
      const b0 = B?.bills['No new hedges'], b1 = B?.bills[dial]
      // Average and bad year from the notebook's own risk summary (the frontier), so every page shows the same numbers.
      const s0 = { avg: none.expected / 1e6, bad: none.cvar / 1e6 }, s1 = { avg: near(d.dial)['expected bill'] / 1e6, bad: near(d.dial)['bad-year bill (CVaR 95%)'] / 1e6 }
      return (
        <Card key="bills" {...views.card('bills')} title="3 · Next 12 months’ bill on all 2,000 paths"
          sub={`Every path gives one bill · average = the middle of the pile · bad year = the average of the worst 5% (1 in 20)`}
          right={stop(<Chips value={dial} onChange={setDial} options={DIAL.map((x) => ({ value: x.key, label: x.label.split(' · ')[0] }))} />)}>
          {B ? (<>
          <Legend items={[{ label: `No new hedges (${pct(none.coverage)} locked)`, color: INK.muted, box: true }, { label: `${d.label} (${pct(near(d.dial).coverage)} locked)`, color: d.color, box: true }, { label: 'Bad year (worst 5%)', color: BAD, dash: true }]} />
          <Chart fill min={120} data={[
            { ...bins(b0, 5, 0), type: 'bar', width: 4.6, marker: { color: rgba(INK.muted, 0.45) }, name: 'No new hedges', hovertemplate: 'no new hedges: %{y} paths near $%{x:.0f}M<extra></extra>' },
            { ...bins(b1, 5, 0), type: 'bar', width: 4.6, marker: { color: rgba(d.color, 0.6) }, name: d.label, hovertemplate: `${d.label}: %{y} paths near $%{x:.0f}M<extra></extra>` },
          ]} layout={{ barmode: 'overlay', bargap: 0.04, hovermode: 'closest', showlegend: false, margin: { t: 26 },
            xaxis: { tickprefix: '$', ticksuffix: 'M', title: { text: 'fuel bill, next 12 months', font: { size: 10 } } }, yaxis: { nticks: 3, title: { text: 'paths', font: { size: 10 } } },
            shapes: [[s0.bad, INK.muted], [s1.bad, d.color]].map(([x, c]) => ({ type: 'line', x0: x, x1: x, yref: 'paper', y0: 0, y1: 1, line: { color: c, width: 2, dash: 'dash' } })),
            annotations: [[s0.bad, INK.muted, 'none'], [s1.bad, d.color, 'plan']].map(([x, c, t], i) => ({ x, yref: 'paper', y: 1, yanchor: 'bottom', xanchor: i ? 'right' : 'left', text: `bad year $${x.toFixed(0)}M`, showarrow: false, font: { size: 10, color: c } })) }} />
          <div className="note" style={{ marginTop: 4 }}>Locking in more squeezes the pile: the bad year drops from <b>${s0.bad.toFixed(0)}M</b> to <b>${s1.bad.toFixed(0)}M</b> while the average moves from ${s0.avg.toFixed(0)}M to ${s1.avg.toFixed(0)}M. The right tail is the Bull paths: those are the years a hedge pays for itself.</div>
          </>) : <div className="note">Run the notebook to see the bills.</div>}
        </Card>
      )
    })(),
    dial: (
      <Card key="dial" {...views.card('dial')} title={dview === 'today' ? '4 · The risk dial picks the plan' : 'What each setting did, 2021–26'}
        sub={dview === 'today' ? 'Score = (1 − dial) × average + dial × bad year, plus a penalty for over-hedging · a linear program picks each month’s gallons with the lowest score' : `Saved (+) or cost (−) vs MTA each year · ${kind === 'dial' ? 'free hedge, the plan re-solved at every MTA report with only the prices known then' : '50% floor + the tilt’s margin'}`}
        right={stop(<span style={{ display: 'inline-flex', gap: 6 }}>{dview === 'past' && <Chips value={kind} onChange={setKind} options={[{ value: 'dial', label: 'Dial' }, { value: 'tilt', label: 'Tilt' }]} />}<Chips value={dview} onChange={setDview} options={[{ value: 'today', label: 'Today' }, { value: 'past', label: '2021–26' }]} /></span>)}>
        {dview === 'today' ? (<>
        <Legend items={[{ label: 'Average bill', color: INK.muted }, { label: 'Bad-year bill', color: BAD }, { label: 'Locked in (right)', color: '#7c3aed', dash: true }]} />
        <Chart fill min={120} data={[
          { x: F.map((f) => f.dial), y: F.map((f) => f['expected bill'] / 1e6), type: 'scatter', mode: 'lines+markers', line: { color: INK.muted, width: 2 }, hovertemplate: 'average %{y:$,.0f}M<extra></extra>' },
          { x: F.map((f) => f.dial), y: F.map((f) => f['bad-year bill (CVaR 95%)'] / 1e6), type: 'scatter', mode: 'lines+markers', line: { color: BAD, width: 2 }, hovertemplate: 'bad year %{y:$,.0f}M<extra></extra>' },
          { x: F.map((f) => f.dial), y: F.map((f) => f.coverage), yaxis: 'y2', type: 'scatter', mode: 'lines', line: { color: '#7c3aed', width: 2, dash: 'dot' }, hovertemplate: 'locked in %{y:.0%}<extra></extra>' },
        ]} layout={{ hovermode: 'x unified', showlegend: false, margin: { r: 50 },
          xaxis: { tickvals: [0, 0.5, 1], ticktext: ['0 cheapest', '0.5 balanced', '1 safest'] },
          yaxis: { tickprefix: '$', ticksuffix: 'M' }, yaxis2: { overlaying: 'y', side: 'right', tickformat: '.0%', range: [0, 1], showgrid: false } }} />
        <div className="note" style={{ marginTop: 4 }}>Today dial 0 locks in {pct(near(0).coverage)} of the next 12 months and dial 1 locks in {pct(near(1).coverage)}. With MTA’s 50% kept as a floor, the futures tilt adds {signPct(tiltToday(rm, 1))} (fear of a spike).</div>
        </>) : (<>
        <Legend items={set.map((s) => ({ label: `${s.label} · ${signM(row(tr, s.m)['saved total'])} · avg ${pct(row(tr, s.m)['avg coverage'])} locked`, color: s.color, box: true }))} />
        <Chart fill min={120} data={set.map((s) => ({ x: years.map((y) => (y === '2026' ? '2026 (Jan–Oct)' : y)), y: byYear(T.series[tr][s.m].saved).map((v) => v / 1e6), type: 'bar', name: s.label, marker: { color: s.color },
          hovertemplate: `${s.label} %{y:+$,.1f}M<extra></extra>` }))}
          layout={{ barmode: 'group', hovermode: 'x unified', showlegend: false, xaxis: { type: 'category' }, yaxis: { tickprefix: '$', ticksuffix: 'M', zeroline: true, zerolinecolor: INK.text } }} />
        </>)}
      </Card>
    ),
  }

  const bull12 = sc.centres.Bull[11], bear12 = sc.centres.Bear[11]
  const s05 = { bad: near(0.5)['bad-year bill (CVaR 95%)'] / 1e6 }, s00 = { bad: none.cvar / 1e6 }
  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook Parts 4–6</span>}
        lede="How the risk model is built, step by step: price scenarios from real history, 2,000 possible futures around them, the bill each plan would face on every one, and a dial that picks the plan."
        right={<span className="pill">Next 12 months · {monthLabel(rm.months[0].month)} – {monthLabel(rm.months.at(-1).month)}</span>} />
      <div className="kpis">
        <Kpi label="Past high-price months" value={past.ratios.length} foot={`diesel over ${usd(past.threshold)}/gal, ${past.history_from.slice(0, 4)}–${past.history_to.slice(0, 4)}`} highlight />
        <Kpi label="Bull, 12 months out" value={`${usd(bull12)}/gal`} foot={`90th pct of those outcomes × today’s ${usd(spot)}`} color={color('Bull')} />
        <Kpi label="Bear, 12 months out" value={`${usd(bear12)}/gal`} foot="10th percentile × today’s price" color={color('Bear')} />
        <Kpi label="Possible futures" value="2,000" foot="4 scenarios × 500 simulated paths" />
        <Kpi label="Bad-year bill, next 12 months" value={B ? `$${s00.bad.toFixed(0)}M → $${s05.bad.toFixed(0)}M` : fmtM(none.cvar)} foot="no new hedges → dial 0.5 plan" color={BAD} />
      </div>
      {focus ? <div className="grid fill">{cards[focus]}</div> : (<>
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>{cards.hist}{cards.paths}</div>
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>{cards.bills}{cards.dial}</div>
      </>)}
      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> The risk model never forecasts one price. It takes what diesel really did after past high-price months (Bull {usd(bull12)}, Bear {usd(bear12)} a year out), spreads 2,000 possible futures around those lines, and asks how bad the worst 1 in 20 bills would be. Locking in more barely moves the average bill but cuts the bad year, so the dial is a choice about risk, not a forecast.
      </Takeaway>
    </>
  )
}
