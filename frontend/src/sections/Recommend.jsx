import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Legend, SectionHead, Takeaway } from '../components/ui'
import { usePageViews } from '../components/Filters'
import { POLICY, SERIES, INK, GOOD, BAD, SCENARIO, rgba } from '../theme'
import { usd, pct, mgal, monthLabel } from '../format'
import { fmtM } from '../riskModel'
import { planFor, prefTech, DEFAULT_PREF } from '../riskPrefs'
import { riskOf } from './Tracks'
import { TRACK_NAME } from './Scoreboard'
import { methodName } from './HeadToHead'

// 12 · Recommendation: what MTA could do next, and what it would cost or protect. Forward-looking only.
// The method picker lists the Scoreboard methods the notebook can run forward from MTA's latest report
// (risk_model.impact: fixed rules, scenario rules and optimizations on today's prices; forecasting models run on
// today's inputs). Perfect foresight is a historical benchmark and cannot be picked.
// The default is chosen on validation (2021–24) only: the method that saved the most against MTA there under the
// selected hedge rule. The 2026 test and the all-months total are shown as checks, never used to choose.
//   Top left: the strategy and why. Top right: next 12 months on the 2,000 simulated futures vs existing hedges only.
//   Bottom left: what to lock in now and later, through the last month in MTA's report.
//   Bottom right: the four price scenarios, scenario average or worst 5%, vs existing hedges only.
const COL = '#7c3aed'
const MTA = 'MTA as reported'
const signM = (v, d = 1) => `${v >= 0 ? '+' : '−'}${fmtM(Math.abs(v), d)}`
const nm = (k) => (k === MTA ? 'MTA’s usual buying' : methodName(k))
const FUT = [
  { k: 'Bull', label: 'Diesel prices rise (Bull)', tick: 'Diesel prices rise<br>(Bull)', c: 'bull' },
  { k: 'Bear', label: 'Diesel prices fall (Bear)', tick: 'Diesel prices fall<br>(Bear)', c: 'bear' },
  { k: 'Flat', label: 'Diesel prices remain flat', tick: 'Diesel prices<br>remain flat', c: 'flat' },
  { k: 'Hedge price', label: 'Prices follow the estimated hedge curve', tick: 'Prices follow the<br>hedge curve', c: 'normal' },
]
// How each method decides, in plain words.
const HOW = (m, fam) => {
  if (m === MTA) return 'Keep buying as MTA does today: small layers each month (about 4% of a month’s fuel per report) that build each delivery month up to roughly half.'
  if (m === 'Flat 50%') return 'Hedge half of every month’s expected fuel. No forecast and no model.'
  if (m === 'Fixed +20% margin') return 'Always hedge 70% of each month’s expected fuel: MTA’s 50% plus a fixed 20 points. No forecast and no model; the 20 points were chosen on 2021–24.'
  if (m.startsWith('Optimization')) return `The risk-aware optimization: it tests coverage levels against simulated futures-price scenarios and weighs the average bill against bad years (${m.includes('cheapest') ? 'here only the average bill counts' : m.includes('safest') ? 'here only the bad years count' : 'here both count equally'}).`
  if (m.startsWith('Futures tilt')) return `A scenario rule, not the optimization: it compares the futures-price scenarios with today’s hedge price and adds up to 20 points on top of 50% when the scenarios sit above it${m.includes('spike') ? ', with the price-spike scenario counted double' : ''}.`
  if (fam === 'machine learning' || fam === 'smoothing') return `A forecasting model (${fam === 'smoothing' ? 'smoothing' : 'machine learning'}, trained on 2012–2020) estimates from today’s prices how likely it is that locking in pays off; the rule turns that chance into extra coverage.`
  return ''
}

export default function Recommend({ data, section, total, setContext, onRestart, pref: prefIn }) {
  const rm = data.risk_model
  const T = rm.tracks, I = rm.impact
  const [track, setTrack] = useState('B')
  const [pick, setPick] = useState(null)
  const [scen, setScen] = useState('avg')
  const views = usePageViews({ setContext, page: 'recommend', names: { why: 'Recommended hedging strategy', money: 'Expected financial impact', plan: 'What to lock in now', wrong: 'What happens if we’re wrong?' } })
  const focus = views.focus
  if (!I) return <div className="loading">Rerun the notebook to load the Recommendation page.</div>

  const row = (k) => T.table.find((r) => r.track === track && r.method === k)
  // Forward-looking methods for this rule (no Unhedged: existing hedges are never sold, so it equals "existing hedges only").
  const list = Object.keys(I.methods[track]).filter((k) => k !== 'Unhedged' && row(k))
  // The validation pick: most saved vs MTA on 2021–24 under this rule (fixed rules, optimizations and forecasts alike).
  const contenders = list.filter((k) => k !== MTA)
  const valOrder = [...contenders].sort((p, q) => row(q)['saved 2021-24'] - row(p)['saved 2021-24'])
  const valPick = valOrder[0]
  const m = list.includes(pick) ? pick : valPick
  const r = row(m), fam = r.family
  const M = I.methods[track][m], usual = I.methods[track][MTA], none = rm.today.benchmarks['No new hedges']
  const months = I.months, n12 = I.horizon, N = months.length
  const existing = months.map((v) => v.hedged / v.expected)
  const target = M.coverage
  const now = target.map((c, i) => (i < n12 ? Math.max(0, c - existing[i]) : 0))
  const later = target.map((c, i) => (i >= n12 ? Math.max(0, c - existing[i]) : 0))
  const gal = (a, from, to) => a.slice(from, to).reduce((s, v, i) => s + v * months[from + i].expected, 0)
  const Q12 = months.slice(0, n12).reduce((s, v) => s + v.expected, 0)
  const avgCov = (c, from, to) => gal(c, from, to) / months.slice(from, to).reduce((s, v) => s + v.expected, 0)
  const cov0 = avgCov(existing, 0, n12), cov1 = avgCov(target, 0, n12)
  const addNow = gal(now, 0, n12)
  const open1 = Q12 - gal(target, 0, n12), open0 = Q12 - gal(existing, 0, n12)
  const x = months.map((v) => monthLabel(v.month))
  const hp = months.map((v) => usd(v.new_hedge_price))
  const pLo = Math.min(...months.slice(0, n12).map((v) => v.new_hedge_price)), pHi = Math.max(...months.slice(0, n12).map((v) => v.new_hedge_price))
  const horizon = `${monthLabel(months[0].month)} – ${monthLabel(months[n12 - 1].month)}`
  const budget = rm.mta_budget
  const name = nm(m)
  const stop = (el) => <span onClick={(e) => e.stopPropagation()}>{el}</span>

  // History, as checks (the pick uses validation only).
  const valRank = valOrder.indexOf(m) + 1
  const k = riskOf(T.months, T.series[track][m]?.saved)
  const lp = planFor(rm, prefIn || DEFAULT_PREF)
  const lpCov = lp ? (months.slice(0, n12).reduce((a, v) => a + v.hedged, 0) + lp.x.reduce((a, v) => a + v, 0)) / Q12 : null
  // Methods that would hedge almost the same today under this rule (within 2 points over the next 12 months).
  const alike = contenders.filter((q) => q !== m && Math.abs(avgCov(I.methods[track][q].coverage, 0, n12) - cov1) < 0.02)

  // ---------- Top left: the strategy ----------
  const why = (
    <Card key="why" {...views.card('why')} className="rec-why" title="Recommended hedging strategy"
      sub={`${track === 'B' ? 'Hedge rule: keep MTA’s 50% floor and add 0 to 20 points' : 'Hedge rule: free hedge, any coverage from 0% to 95%'} · ${m === valPick ? 'chosen on validation 2021–24 only (most saved against modeled MTA coverage under this rule)' : 'exploring an alternative, not the recommendation; the validation pick is marked ★ in the list'}`}>
      <div className="rec-body">
        <div className="rec-name"><span className="fdot" style={{ background: COL }} /><b>{name}</b>{m === valPick && <span className="rec-star">★ validation pick</span>}</div>
        <div className="rec-stats">
          <div><span>Coverage, next 12 months</span><b>{pct(cov0)} → <em style={{ color: COL }}>{pct(cov1)}</em></b><i>already hedged → proposed</i></div>
          <div><span>Additional fuel to hedge now</span><b>{mgal(addNow)} gal</b><i>{horizon}</i></div>
          <div><span>Price of a new hedge today</span><b>{usd(pLo)}–{usd(pHi)}</b><i>per gallon, by month</i></div>
        </div>
        <dl className="rec-dl">
          <dt>How it decides</dt><dd>{HOW(m, fam)}</dd>
          <dt>Why management might choose it</dt>
          <dd>{m === MTA ? 'It changes nothing: no new process and no new exposure to falling prices, but no extra protection either.' : <>
            On validation 2021–24 it ranked <b>#{valRank} of {contenders.length}</b> eligible fixed and adaptive policies, {signM(r['saved 2021-24'])} against modeled MTA coverage; on the Jan–Oct 2026 test, never used to choose, {signM(r['saved 2026'])}{r['saved 2026'] < -5e4 ? <b style={{ color: BAD }}> (a test loss)</b> : null}.
            {k ? ` Worst calendar year against MTA: ${signM(k.worstYear)} (${k.worstYearLabel}).` : ''}
            {fam === 'reference' ? ' It is simple to explain, audit and follow.' : fam === 'optimization' ? ' It responds to the market but needs scenarios to be rebuilt each report.' : ' It responds to the market but depends on a model trained on 2012–2020.'}
          </>}</dd>
        </dl>
      </div>
    </Card>
  )

  // ---------- Top right: next 12 months vs existing hedges only ----------
  const metr = [
    { label: 'Expected 12-month fuel bill', a: M.expected, b: none.expected, money: true },
    { label: 'Worst-5% average (CVaR 95)', a: M.cvar, b: none.cvar, money: true },
    { label: 'Worst-5% average above the budget proxy', a: M.cvar - budget, b: none.cvar - budget, money: true },
    { label: 'Fuel protected (coverage)', a: cov1, b: cov0, pctRow: true },
    { label: 'Gallons still at market prices', a: open1, b: open0, gal: true },
  ]
  const fmt = (q, v) => (q.money ? fmtM(v) : q.pctRow ? pct(v) : `${mgal(v)} gal`)
  const dif = (q) => { const d = q.a - q.b; if (q.pctRow) return `${d >= 0 ? '+' : '−'}${Math.round(Math.abs(d) * 100)} pts`; if (q.gal) return `${d >= 0 ? '+' : '−'}${mgal(Math.abs(d))} gal`; return signM(d) }
  const difCol = (q) => { const d = q.a - q.b; if (Math.abs(d) < (q.money ? 5e4 : q.pctRow ? 0.005 : 5e4)) return undefined; return q.pctRow ? (d > 0 ? GOOD : BAD) : d < 0 ? GOOD : BAD }
  const money = (
    <Card key="money" {...views.card('money')} title={<><span className="when fut">Simulated future</span>Expected financial impact</>}
      sub={`Next 12 months (${horizon}) on 2,000 simulated futures (four price scenarios × 500, equally weighted) · baseline = existing hedges only (no new hedges) · modeled estimates, not guaranteed`}>
      <div className="rec-table-wrap">
        <table className="t tight numnowrap rec-table">
          <thead><tr><th /><th className="num" style={{ color: COL }}>{name.length > 26 ? 'Selected strategy' : name}</th><th className="num">Existing hedges only</th><th className="num">Difference</th></tr></thead>
          <tbody>{metr.map((q) => (
            <tr key={q.label}><td>{q.label}</td><td className="num" style={{ fontWeight: 700 }}>{fmt(q, q.a)}</td><td className="num">{fmt(q, q.b)}</td><td className="num" style={{ color: difCol(q), fontWeight: 700 }}>{dif(q)}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <div className="note rec-note">Budget proxy = MTA’s budget price × expected gallons ({fmtM(budget)}); check its scope before reading a shortfall into it. Worst-5% average = mean of the 100 most expensive of the 2,000 simulated years. Swap fees and collateral are not included. Pages 07–08’s joint 12-month optimization ({prefTech(prefIn || DEFAULT_PREF)}{lpCov != null ? `, ${pct(lpCov)} covered` : ''}) is a separate model. Here, rules set a target for each month; the optimization options solve the {N} upcoming months jointly and are clipped to the selected rule; only the first {n12} months enter this cost comparison.</div>
    </Card>
  )

  // ---------- Bottom left: what to lock in, now and later (unchanged from the former Impact page) ----------
  const plan = (
    <Card key="plan" {...views.card('plan')} title={`What to lock in: now for ${horizon}, later through ${monthLabel(months.at(-1).month)}`}
      sub="Every fuel month in MTA’s latest report · hover a month for the price of a new hedge today · the next 12 months are the decision now; later months are topped up report by report, as MTA does today">
      <Legend items={[{ label: 'Already hedged', color: SERIES.budget, box: true }, { label: 'Add now', color: COL, box: true }, { label: 'Buy in later reports', color: rgba(COL, 0.3), box: true }, { label: 'MTA’s usual buying', color: POLICY.constant_50.color }]} />
      <Chart fill min={130} data={[
        { x, y: existing, type: 'bar', marker: { color: SERIES.budget }, customdata: hp, hovertemplate: '%{y:.0%} already hedged · new hedge %{customdata}/gal<extra></extra>' },
        { x, y: now, base: existing, type: 'bar', marker: { color: COL }, customdata: target, hovertemplate: '+%{y:.0%} now → %{customdata:.0%}<extra></extra>' },
        { x, y: later, base: existing, type: 'bar', marker: { color: rgba(COL, 0.22), line: { color: COL, width: 1 } }, customdata: target, hovertemplate: 'target %{customdata:.0%}, bought in later reports<extra></extra>' },
        { x, y: usual.coverage, type: 'scatter', mode: 'markers', marker: { symbol: 'line-ew-open', size: 12, line: { width: 3, color: POLICY.constant_50.color } }, hovertemplate: '%{y:.0%} with MTA’s usual buying<extra></extra>' },
      ]} layout={{ barmode: 'overlay', bargap: 0.18, hovermode: 'x unified', showlegend: false, xaxis: { tickfont: { size: 10 }, type: 'category', tickangle: 0, tickvals: x.filter((_, i) => i % 3 === 0) }, yaxis: { tickformat: '.0%', range: [0, 1.12] },
        shapes: [
          { type: 'rect', xref: 'x', yref: 'paper', x0: n12 - 0.5, x1: N - 0.5, y0: 0, y1: 1, fillcolor: rgba(INK.muted, 0.08), line: { width: 0 } },
          { type: 'line', xref: 'x', yref: 'paper', x0: n12 - 0.5, x1: n12 - 0.5, y0: 0, y1: 1, line: { color: INK.muted, width: 1 } },
          { type: 'line', xref: 'paper', x0: 0, x1: 1, y0: 0.5, y1: 0.5, line: { color: INK.muted, dash: 'dash', width: 1 } },
        ],
        annotations: [
          { x: (n12 - 1) / 2, y: 1.06, text: `<b>Decide now</b> · next ${n12} months`, showarrow: false, font: { size: 10.5 } },
          { x: (n12 + N - 1) / 2, y: 1.06, text: `<b>Planning horizon</b> · later ${N - n12}`, showarrow: false, font: { size: 10.5 } },
        ] }} />
    </Card>
  )

  // ---------- Bottom right: the four scenarios ----------
  const key = scen === 'avg' ? 'expected' : 'cvar'
  const bars = [
    { name: 'Existing hedges only (baseline)', color: INK.faint, v: (s) => none.by_scenario[s][key] },
    ...(m === MTA ? [] : [{ name: 'MTA’s usual buying', color: POLICY.constant_50.color, v: (s) => usual.by_scenario[s][key] }]),
    { name, color: COL, v: (s) => M.by_scenario[s][key], sel: true },
  ]
  const top = Math.max(budget, ...bars.flatMap((q) => FUT.map((f) => q.v(f.k)))) / 1e6
  const dS = (s) => M.by_scenario[s][key] - none.by_scenario[s][key]
  const wrong = (
    <Card key="wrong" {...views.card('wrong')} title={<><span className="when fut">Simulated future</span>What happens if we’re wrong?</>}
      sub={`Next 12 months in each price scenario · ${scen === 'avg' ? 'scenario average: the mean of its 500 simulated years' : 'worst 5%: the mean of its 25 most expensive simulated years'} · label = selected strategy vs existing hedges only`}
      right={stop(<Chips value={scen} onChange={setScen} options={[{ value: 'avg', label: 'Scenario average' }, { value: 'cvar', label: 'Worst 5%' }]} />)}>
      <Legend items={[...bars.map((q) => ({ label: q.name, color: q.color, box: true })), { label: `Budget proxy ${fmtM(budget)}`, color: INK.text, dash: true }]} />
      <Chart fill locked min={120} data={bars.map((q) => ({ x: FUT.map((f) => f.label), y: FUT.map((f) => q.v(f.k) / 1e6), type: 'bar', name: q.name, marker: { color: q.color },
        ...(q.sel ? { text: FUT.map((f) => `<b>${signM(dS(f.k), 0)}</b>`), textposition: 'outside', cliponaxis: false, textfont: { size: 12, color: FUT.map((f) => (dS(f.k) <= 0 ? GOOD : BAD)) } } : {}),
        hovertemplate: `${q.name}: $%{y:,.0f}M<extra></extra>` }))}
        layout={{ barmode: 'group', hovermode: 'closest', bargroupgap: 0.08, margin: { t: 8, b: 40 },
          xaxis: { type: 'category', tickvals: FUT.map((f) => f.label), tickangle: 0, ticktext: FUT.map((f) => `<span style="color:${SCENARIO[f.c]?.color}">●</span> ${f.tick}`), tickfont: { size: 10.5 } },
          yaxis: { tickprefix: '$', ticksuffix: 'M', range: [0, top * 1.15] },
          shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: budget / 1e6, y1: budget / 1e6, line: { color: INK.text, dash: 'dash', width: 1.2 } }] }} />
    </Card>
  )
  const cards = { why, money, plan, wrong }

  const bull = M.by_scenario.Bull.expected - none.by_scenario.Bull.expected, bear = M.by_scenario.Bear.expected - none.by_scenario.Bear.expected
  // 70% vs the page 07 joint plan at the default preferences (a different model that allows up to 95%).
  const lp0 = planFor(rm, DEFAULT_PREF)
  const lp0Cov = lp0 ? (months.slice(0, n12).reduce((a, v) => a + v.hedged, 0) + lp0.x.reduce((a, v) => a + v, 0)) / Q12 : null
  const isFixed70 = m === 'Fixed +20% margin' && track === 'B'
  const banner = isFixed70 && lp0 ? (
    <div className="banner rec-banner">
      <b>Decision.</b> Evaluate a 70% target within the 50%–70% policy range: the strongest validation choice and the highest coverage tested in that range. <b>Downside:</b> if diesel falls (Bear) it costs about {fmtM(bear)} more than keeping existing hedges; if it rises (Bull) it saves about {fmtM(-bull)}. <b>Why not {pct(lp0Cov)}?</b> The page 07 joint plan at default preferences allows up to 95%: it lowers the simulated mean by another {fmtM(M.expected - lp0.expected)} and the worst-5% average by {fmtM(M.cvar - lp0.cvar)}, but adds about {mgal(lp0.x.reduce((a, v) => a + v, 0) - addNow)} more gallons and costs {fmtM(lp0.by_scenario.Bear.expected - M.by_scenario.Bear.expected)} more on average if prices fall. That is a decision about the cap, which the historical test cannot settle. Before changing policy, confirm swap quotes, expected volumes and approved limits.
    </div>
  ) : m === valPick && r['saved 2026'] < -5e4 ? (
    <div className="banner rec-banner"><b>Validation pick, not an endorsement.</b> {name} led this rule on 2021–24 but cost {fmtM(-r['saved 2026'])} more than modeled MTA coverage on the Jan–Oct 2026 test.</div>
  ) : null
  const bullC = M.by_scenario.Bull.cvar - none.by_scenario.Bull.cvar
  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook Section 12 · forward-looking</span>}
        keepLede lede="Given everything the earlier pages showed, what could MTA do next, and what would it cost or protect? The default is chosen on validation 2021–24 only; pick any other method to see its consequences."
        right={stop(<span className="imp-pick">
          <Chips value={track} onChange={(v) => { setTrack(v); setPick(null) }} options={[{ value: 'A', label: 'Free hedge' }, { value: 'B', label: '50% floor + margin' }]} />
          <span className="mstep"><select value={m} onChange={(e) => setPick(e.target.value)} aria-label="Strategy">
            {[MTA, ...valOrder].map((q) => <option key={q} value={q}>{`${nm(q)}${q === valPick ? '  ★ validation choice' : ''}`}</option>)}
            <option disabled value="__pf">Perfect foresight: historical benchmark only</option>
          </select></span></span>)} />
      {!focus && banner}
      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <>
          <div className="grid fill rec-top">{why}{money}</div>
          <div className="grid fill rec-bottom">{plan}{wrong}</div>
        </>
      )}
      <Takeaway next={null} onNext={onRestart} label="Back to the start ↺">
        <b>Recommendation.</b> {m === MTA ? <>Keeping MTA’s usual buying adds no new hedges now and leaves the next 12 months {pct(cov0)} protected.</> : <>{name} would add {mgal(addNow)} gallons of hedges now, protecting {pct(cov1)} of the next 12 months’ fuel instead of {pct(cov0)}.</>}{' '}
        Modeled over 2,000 simulated futures, the expected 12-month bill is {fmtM(M.expected)} ({signM(M.expected - none.expected)} vs existing hedges only) and the worst-5% average {fmtM(M.cvar)} ({signM(M.cvar - none.cvar)}).{' '}
        If diesel prices rise (Bull) it {bull <= 0 ? `saves about ${fmtM(-bull)}` : `costs about ${fmtM(bull)} more`} on average and {bullC <= 0 ? `cuts the worst 5% by ${fmtM(-bullC)}` : `raises the worst 5% by ${fmtM(bullC)}`}; if they fall (Bear) it {bear > 0 ? `costs about ${fmtM(bear)} more` : `saves about ${fmtM(-bear)}`}, the price of the protection.{' '}
        {alike.length ? <>{alike.length} other method{alike.length > 1 ? 's' : ''} ({alike.map(nm).join(', ')}) would hedge within 2 points of this today, so the choice is less about today’s coverage than how each reacts when prices change. </> : null}
        Limits: 2021–26 had two price spikes that rewarded hedging more, the scenarios are equally weighted assumptions, and fees, collateral and volume changes are not modeled.
      </Takeaway>
    </>
  )
}
