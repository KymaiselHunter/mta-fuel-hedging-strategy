import { useEffect, useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { usePageViews, useMonthRange } from '../components/Filters'
import { INK, rgba } from '../theme'
import { usd, pct, monthLabel, toDate } from '../format'
import { fmtM } from '../riskModel'
import { refName } from './Tracks'
import { TRACK_NAME } from './Scoreboard'

// 11 · Head-to-head: any two Scoreboard methods on the same months, the same fuel and the same hedge rule.
// Every number is the notebook's Part 8 replay (risk_model.tracks): each method's monthly coverage and its saving
// against MTA as reported. A method's monthly fuel cost = MTA's modeled cost that month (gallons × MTA's cost per
// gallon) − the method's saving that month, so the totals here equal the Scoreboard's "Total fuel cost" exactly and
// the cumulative difference ends at Cost B − Cost A. Unhedged (all fuel at spot) does not depend on the rule.
//   Top left: monthly hedge coverage. Top right: monthly fuel cost.
//   Bottom left: monthly advantage of A = cost of B − cost of A. Bottom right: its running total.
const MTA = 'MTA as reported'
export const COL_A = '#2563eb'
export const COL_B = '#d97706'
const TIE = 5e3 // months within $5,000 count as a tie
const signM = (v) => `${v >= 0 ? '+' : '−'}${fmtM(Math.abs(v))}`
// Names in plain words; the Fixed +20% margin rule is MTA's 50% plus 20 points, i.e. a fixed 70% hedge.
export const methodName = (m) => (m === MTA ? 'MTA as reported' : m === 'Fixed +20% margin' ? 'Fixed 70% hedge (50% + 20%)' : m === 'Perfect foresight' ? 'Perfect foresight' : refName(m))
const short = (m) => (m === 'Fixed +20% margin' ? 'Fixed 70% hedge' : methodName(m))
const GROUPS = [
  { label: 'Baselines', fam: (r, m) => m === MTA || m === 'Unhedged' },
  { label: 'Fixed rules (no forecast)', fam: (r, m) => r?.family === 'reference' && m !== MTA && m !== 'Unhedged' },
  { label: 'Optimization & scenario rules', fam: (r) => r?.family === 'optimization' },
  { label: 'Smoothing forecasts', fam: (r) => r?.family === 'smoothing' },
  { label: 'Machine learning', fam: (r) => r?.family === 'machine learning' },
  { label: 'Hindsight benchmark (not a real strategy)', fam: (r) => r?.family === 'ceiling' },
]
export const PERIODS = [
  { value: 'val', label: 'Validation 2021–24', in: (m) => m < '2025' },
  { value: '2025', label: '2025', in: (m) => m.startsWith('2025') },
  { value: 'test', label: 'Test Jan–Oct 2026', in: (m) => m >= '2026' },
  { value: 'all', label: 'All months', in: () => true },
]

export default function HeadToHead({ data, section, total, next, onNext, setContext, compare }) {
  const rm = data.risk_model, T = rm.tracks, past = rm.margin.past
  const keys = T.months
  const time = useMonthRange(keys)
  const [track, setTrack] = useState(compare?.track || 'B')
  const [pickA, setA] = useState(compare?.a || T.best[compare?.track || 'B'])
  const [pickB, setB] = useState(compare?.b || MTA)
  const [covUnit, setCovUnit] = useState('pct')
  const [costUnit, setCostUnit] = useState('usd')
  const span = (v) => { const p = PERIODS.find((x) => x.value === v), ix = keys.map((m, i) => (p.in(m) ? i : -1)).filter((i) => i >= 0); return [ix[0], ix.at(-1)] }
  // Arriving from the Scoreboard: its period becomes this page's month range.
  useEffect(() => { if (compare?.period) time.set(...span(compare.period)) }, [compare?.at])

  // Methods available under the selected rule (Unhedged is the same under both rules).
  const seriesOf = (m) => (m === 'Unhedged' ? T.series.A.Unhedged : T.series[track][m])
  const rowOf = (m) => T.table.find((r) => r.track === track && r.method === m) || (m === 'Unhedged' ? { family: 'reference' } : null)
  const avail = [...Object.keys(T.series[track]), ...(T.series[track].Unhedged ? [] : ['Unhedged'])]
  const fallbackA = T.best[track]
  const a = avail.includes(pickA) ? pickA : fallbackA === pickB ? MTA : fallbackA
  const b = avail.includes(pickB) ? pickB : a === MTA ? fallbackA : MTA
  const sA = seriesOf(a), sB = seriesOf(b)

  // The selected months (period preset or a custom From/To range, or a drag across any monthly chart).
  const { from, to } = time
  const idx = keys.map((_, i) => i).filter((i) => i >= from && i <= to)
  const preset = PERIODS.find((p) => { const [x, y] = span(p.value); return x === from && y === to })?.value || 'custom'
  const periodLabel = preset === 'custom' ? `${monthLabel(keys[from])} – ${monthLabel(keys[to])}` : PERIODS.find((p) => p.value === preset).label
  const x = idx.map((i) => toDate(keys[i]))
  const gal = idx.map((i) => past.gallons[i])
  const mtaUsd = (i) => past.cost_reported[i] * past.gallons[i]
  const usdOf = (s) => idx.map((i) => mtaUsd(i) - s.saved[i])
  const cA = usdOf(sA), cB = usdOf(sB)
  const adv = idx.map((_, j) => cB[j] - cA[j]) // + = A was cheaper that month
  const cum = adv.reduce((acc, v) => [...acc, (acc.at(-1) || 0) + v], [])
  const sum = (v) => v.reduce((t, y) => t + y, 0)
  const totA = sum(cA), totB = sum(cB), net = totB - totA, gTot = sum(gal)
  const covOf = (s) => sum(idx.map((i, j) => s.coverage[i] * gal[j])) / gTot
  const covA = covOf(sA), covB = covOf(sB)
  const winsA = adv.filter((v) => v > TIE).length, winsB = adv.filter((v) => v < -TIE).length, ties = adv.length - winsA - winsB
  const better = Math.abs(net) < TIE ? null : net > 0 ? 'A' : 'B'
  const nameOf = { A: short(a), B: short(b) }
  const colOf = { A: COL_A, B: COL_B }

  // Concentration: how much of the net difference the three best months for the leader supply, and the best year.
  const lead = better === 'B' ? -1 : 1
  const order = adv.map((v, j) => [v * lead, j]).sort((p, q) => q[0] - p[0])
  const top3 = order.slice(0, 3).filter(([v]) => v > 0)
  const top3Sum = sum(top3.map(([v]) => v))
  const years = [...new Set(idx.map((i) => keys[i].slice(0, 4)))]
  const byYear = years.map((y) => [y, sum(adv.filter((_, j) => keys[idx[j]].startsWith(y)))])
  const topYear = byYear.reduce((p, q) => (q[1] * lead > p[1] * lead ? q : p), byYear[0])

  const views = usePageViews({ setContext, page: 'compare', label: `${short(a)} vs ${short(b)} · ${TRACK_NAME[track]} · ${periodLabel}`,
    extra: [a, b, track, from, to],
    names: { cov: 'Monthly hedge coverage', cost: 'Monthly fuel cost', diff: 'Monthly savings difference', cum: 'Cumulative savings difference' } })
  const focus = views.focus
  const stop = (el) => <span onClick={(e) => e.stopPropagation()}>{el}</span>
  const nameLegend = [{ label: `A · ${short(a)}`, color: COL_A }, { label: `B · ${short(b)}`, color: COL_B }]
  // One fixed time axis for all four charts (half a month of padding each side), so switching methods, rules or
  // units never shifts one chart's axis against the others.
  const pad = (k, dd) => { const t = new Date(`${k}-01T00:00:00Z`); t.setUTCDate(t.getUTCDate() + dd); return t.toISOString().slice(0, 10) }
  const xAxis = time.xrange ? { range: time.xrange } : idx.length ? { range: [pad(keys[idx[0]], -16), pad(keys[idx.at(-1)], 16)] } : {}

  const pickSel = (val, set, other, label, color) => (
    <label className="h2h-sel">
      <span className="h2h-tag" style={{ background: color }}>{label}</span>
      <select value={val} onChange={(e) => set(e.target.value)} aria-label={`Method ${label}`}>
        {GROUPS.map((g) => {
          const ms = avail.filter((m) => g.fam(rowOf(m), m))
          return ms.length ? (
            <optgroup key={g.label} label={g.label}>
              {ms.map((m) => <option key={m} value={m} disabled={m === other}>{methodName(m)}</option>)}
            </optgroup>
          ) : null
        })}
      </select>
    </label>
  )

  const cards = {
    cov: (
      <Card key="cov" {...views.card('cov')} title="Monthly hedge coverage"
        sub={covUnit === 'pct' ? `Share of each month’s fuel locked in · ${short(a)} ${pct(covA)}, ${short(b)} ${pct(covB)} on average (gallon-weighted)` : 'Gallons locked in each month · dotted = all fuel used (est.)'}
        right={stop(<Chips value={covUnit} onChange={setCovUnit} options={[{ value: 'pct', label: '% of fuel' }, { value: 'gal', label: 'Gallons' }]} />)}>
        <Legend items={[...nameLegend, ...(covUnit === 'gal' ? [{ label: 'All fuel used (est.)', color: INK.muted, dash: true }] : [])]} />
        <Chart fill min={100} onRange={time.onRelayout} data={[
          ...[['A', sA], ['B', sB]].map(([k, s]) => ({ x, y: idx.map((i, j) => (covUnit === 'pct' ? s.coverage[i] : s.coverage[i] * gal[j])), type: 'scatter', mode: 'lines',
            line: { color: colOf[k], width: k === 'A' ? 2.6 : 2.2, shape: 'hv', dash: k === 'B' ? 'dot' : undefined }, name: `${k} · ${nameOf[k]}`,
            hovertemplate: covUnit === 'pct' ? '%{y:.0%}' : '%{y:.3s} gal' })),
          ...(covUnit === 'gal' ? [{ x, y: gal, type: 'scatter', mode: 'lines', name: 'All fuel used', line: { color: INK.muted, dash: 'dot', width: 1, shape: 'hv' }, hovertemplate: '%{y:.3s} gal' }] : []),
        ]} layout={{ hovermode: 'x unified', xaxis: xAxis, yaxis: covUnit === 'pct' ? { tickformat: '.0%', range: [0, 1.05] } : { tickformat: '~s', ticksuffix: ' gal', rangemode: 'tozero' } }} />
      </Card>
    ),
    cost: (
      <Card key="cost" {...views.card('cost')} title="Monthly fuel cost"
        sub={costUnit === 'usd' ? `Estimated dollars each month · ${short(a)} ${fmtM(totA)}, ${short(b)} ${fmtM(totB)} in total` : `Cost per gallon each month · ${short(a)} ${usd(totA / gTot, 3)}, ${short(b)} ${usd(totB / gTot, 3)} on average`}
        right={stop(<Chips value={costUnit} onChange={setCostUnit} options={[{ value: 'usd', label: '$ total' }, { value: 'gal', label: '$ / gal' }]} />)}>
        <Legend items={nameLegend} />
        <Chart fill min={100} onRange={time.onRelayout} data={[['A', cA], ['B', cB]].map(([k, c]) => ({
          x, y: costUnit === 'usd' ? c : c.map((v, j) => v / gal[j]), type: 'scatter', mode: 'lines+markers', marker: { size: idx.length > 36 ? 3 : 5 },
          line: { color: colOf[k], width: k === 'A' ? 2.6 : 2.2, dash: k === 'B' ? 'dot' : undefined }, name: `${k} · ${nameOf[k]}`,
          hovertemplate: costUnit === 'usd' ? '%{y:$.3s}' : '%{y:$.3f}/gal' }))}
          layout={{ hovermode: 'x unified', xaxis: xAxis, yaxis: costUnit === 'usd' ? { tickprefix: '$', tickformat: '~s' } : { tickprefix: '$', tickformat: '.2f' } }} />
      </Card>
    ),
    diff: (
      <Card key="diff" {...views.card('diff')} title="Monthly savings difference"
        sub={`Advantage of A each month = cost of B − cost of A · above zero: ${short(a)} was cheaper · below zero: ${short(b)} was cheaper`}>
        <Legend items={[{ label: `A cheaper (${winsA} ${winsA === 1 ? 'month' : 'months'})`, color: COL_A, box: true }, { label: `B cheaper (${winsB} ${winsB === 1 ? 'month' : 'months'})`, color: COL_B, box: true }, ...(ties ? [{ label: `${ties} within $5k (${ties === 1 ? 'tie' : 'ties'})`, color: INK.faint, box: true }] : [])]} />
        <Chart fill min={100} onRange={time.onRelayout} data={[{
          x, y: adv, type: 'bar', marker: { color: adv.map((v) => (v > TIE ? COL_A : v < -TIE ? COL_B : INK.faint)) },
          customdata: adv.map((v) => (v > TIE ? `${short(a)} cheaper` : v < -TIE ? `${short(b)} cheaper` : 'tie')),
          hovertemplate: '%{y:$.3s} · %{customdata}<extra></extra>' }]}
          layout={{ hovermode: 'closest', bargap: 0.15, xaxis: xAxis, margin: { t: 24 },
            yaxis: { tickprefix: '$', tickformat: '~s', zeroline: true, zerolinecolor: INK.text, zerolinewidth: 1.2 },
            annotations: [
              { xref: 'paper', yref: 'paper', x: 0, y: 1, yanchor: 'bottom', yshift: 4, xanchor: 'left', showarrow: false, text: `▲ ${short(a)} cheaper`, font: { size: 10.5, color: COL_A } },
              { xref: 'paper', yref: 'paper', x: 0.005, y: -0.005, yanchor: 'bottom', xanchor: 'left', showarrow: false, text: `▼ ${short(b)} cheaper`, font: { size: 10.5, color: COL_B }, bgcolor: INK.card },
            ] }} />
      </Card>
    ),
    cum: (() => {
      // Starts at $0 just before the first selected month; ends at Cost B − Cost A for the selected months.
      const x0 = idx.length ? pad(keys[idx[0]], -15) : null
      const cx = [x0, ...x], cy = [0, ...cum]
      const fin = cum.at(-1) || 0
      return (
        <Card key="cum" {...views.card('cum')} title="Cumulative savings difference"
          sub={`Running total of the monthly difference from $0 · ends at ${better ? `${nameOf[better]} ahead by ${fmtM(Math.abs(fin))}` : 'about even'} = total cost of B − total cost of A`}>
          <Legend items={[{ label: `${short(a)} ahead`, color: COL_A, box: true }, { label: `${short(b)} ahead`, color: COL_B, box: true }]} />
          <Chart fill min={100} onRange={time.onRelayout} data={[
            { x: cx, y: cy.map((v) => Math.max(0, v)), type: 'scatter', mode: 'lines', line: { width: 0, shape: 'hv' }, fill: 'tozeroy', fillcolor: rgba(COL_A, 0.22), hoverinfo: 'skip' },
            { x: cx, y: cy.map((v) => Math.min(0, v)), type: 'scatter', mode: 'lines', line: { width: 0, shape: 'hv' }, fill: 'tozeroy', fillcolor: rgba(COL_B, 0.22), hoverinfo: 'skip' },
            { x: cx, y: cy, type: 'scatter', mode: 'lines', line: { color: INK.text, width: 2, shape: 'hv' }, name: 'Cumulative',
              hovertemplate: `%{y:$.3s} (+ = ${short(a)} ahead)<extra></extra>` },
            { x: [cx.at(-1)], y: [fin], type: 'scatter', mode: 'markers+text', marker: { size: 9, color: fin >= 0 ? COL_A : COL_B, line: { color: INK.card, width: 1.5 } },
              text: [`<b>${signM(fin)}</b>`], textposition: fin >= 0 ? 'top left' : 'bottom left', textfont: { size: 12, color: fin >= 0 ? COL_A : COL_B }, hoverinfo: 'skip', cliponaxis: false },
          ]} layout={{ hovermode: 'x unified', xaxis: xAxis, margin: { t: 14 },
            yaxis: { tickprefix: '$', tickformat: '~s', zeroline: true, zerolinecolor: INK.text, zerolinewidth: 1.2 } }} />
        </Card>
      )
    })(),
  }

  const winLine = better
    ? `${better} cheaper: ${nameOf[better]}`
    : 'about even (within $5k)'

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook Section 11 · same months, fuel and rule</span>}
        lede="Any two methods on the same months, the same fuel demand and the same hedge rule: where their hedging differed, and when that saved or cost money. MTA as reported is the default comparison."
        right={stop(<div className="h2h-pick">
          {pickSel(a, setA, b, 'A', COL_A)}
          <button className="chip h2h-swap" title="Swap A and B" aria-label="Swap methods A and B" onClick={() => { setA(b); setB(a) }}>⇄</button>
          {pickSel(b, setB, a, 'B', COL_B)}
        </div>)} />
      <div className="res-bar">
        <div className="res-kpis h2h-kpis">
          <Kpi label="Total fuel cost · A" value={fmtM(totA)} foot={short(a)} color={COL_A} highlight={better === 'A'} />
          <Kpi label="Total fuel cost · B" value={fmtM(totB)} foot={short(b)} color={COL_B} highlight={better === 'B'} />
          <Kpi label="Net savings difference" value={better ? fmtM(Math.abs(net)) : '$0.0M'} foot={winLine} color={better ? colOf[better] : undefined} />
          <Kpi label="Average hedge coverage" value={<><span style={{ color: COL_A }}>{pct(covA)}</span><span className="kv-sep"> / </span><span style={{ color: COL_B }}>{pct(covB)}</span></>} foot="A / B, gallon-weighted" />
          <Kpi label="Months won" value={<><span style={{ color: COL_A }}>{winsA}</span><span className="kv-sep"> / </span><span style={{ color: COL_B }}>{winsB}</span></>} foot={`A / B of ${idx.length}${ties ? ` · ${ties} tied (< $5k)` : ''}`} />
        </div>
        <div className="xf">
          <div className="xf-row">
            <span className="chip-lbl">Period</span>
            <Chips value={preset} onChange={(v) => time.set(...span(v))} options={PERIODS.map((p) => ({ value: p.value, label: p.label }))} />
          </div>
          <div className="xf-row range">
            <span className="chip-lbl">Rule</span>
            <Chips value={track} onChange={setTrack} options={[{ value: 'A', label: 'Free hedge' }, { value: 'B', label: '50% floor + margin' }]} />
            <span className="chip-lbl">Months</span>
            <select value={from} onChange={(e) => time.set(+e.target.value, Math.max(+e.target.value, to))} aria-label="From month">
              {keys.map((k, i) => <option key={k} value={i}>{monthLabel(k)}</option>)}
            </select>
            <span>to</span>
            <select value={to} onChange={(e) => time.set(Math.min(from, +e.target.value), +e.target.value)} aria-label="To month">
              {keys.map((k, i) => <option key={k} value={i}>{monthLabel(k)}</option>)}
            </select>
          </div>
        </div>
      </div>
      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <>
          <div className="grid g-1-1 fill">{cards.cov}{cards.cost}</div>
          <div className="grid g-1-1 fill">{cards.diff}{cards.cum}</div>
        </>
      )}
      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> {periodLabel}, {TRACK_NAME[track].toLowerCase()}: {better
          ? <>{nameOf[better]} cost {fmtM(Math.abs(net))} less ({fmtM(better === 'A' ? totA : totB)} vs {fmtM(better === 'A' ? totB : totA)}) and was cheaper in {better === 'A' ? winsA : winsB} of {idx.length} {idx.length === 1 ? 'month' : 'months'} ({better === 'A' ? winsB : winsA} went the other way{ties ? `, ${ties} ${ties === 1 ? 'was' : 'were'} within $5k` : ''}).</>
          : <>the two methods cost about the same ({fmtM(totA)} vs {fmtM(totB)}).</>}{' '}
        {short(a)} hedged {pct(covA)} of the fuel on average and {short(b)} {pct(covB)}.{' '}
        {better && top3.length ? <>The three best months for {nameOf[better]} ({top3.map(([, j]) => monthLabel(keys[idx[j]])).join(', ')}) account for {fmtM(top3Sum)}{Math.abs(net) > 0 ? `, ${Math.round((top3Sum / Math.abs(net)) * 100)}% of the net difference` : ''}{years.length > 1 ? `; by year the largest share came in ${topYear[0]} (${signM(topYear[1] * lead)})` : ''}, so {top3Sum / Math.abs(net) > 0.6 ? 'the advantage was concentrated in a few months.' : 'the advantage was spread across many months.'}</> : null}
        {' '}{a === 'Perfect foresight' || b === 'Perfect foresight' ? 'Perfect foresight knows each month’s price in advance; it is a benchmark, not a strategy MTA could follow.' : ''}
        {a.startsWith('Futures tilt') || b.startsWith('Futures tilt') ? ' The futures tilt is a scenario-weighted rule, not the linear-programming optimization.' : ''}
        {' '}Historical replay on modeled costs; past results do not guarantee future savings.
      </Takeaway>
    </>
  )
}

