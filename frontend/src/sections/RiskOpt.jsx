import { useEffect, useMemo, useRef, useState } from 'react'
import Chart from '../components/Chart'
import { Card, Kpi, SectionHead, Takeaway, Tip } from '../components/ui'
import { PrefStrip } from '../components/PrefPanel'
import { INK, BAD, rgba } from '../theme'
import { pct, usd, mgal, monthLabel, monthLong } from '../format'
import { fmtM } from '../riskModel'
import { planFor, sheetRows, meanS, badYear, column, monthCost, sumRows, prefLabel, prefTech, lambdaOpt, regretOpt, DEFAULT_PREF } from '../riskPrefs'
import { usePageViews } from '../components/Filters'

// 07 · Risk-aware optimization, laid out like the hindsight Solver sheet on page 03 (notebook Part 5).
// Gray inputs, yellow decisions (new gallons per month), green constraints, blue objective, purple risk preferences
// (chosen by management), white calculated cells. Every plan is the notebook's own solve for the chosen
// (λ, regret) setting: one of 25 solved in Part 5 (dial_grid + explorer); nothing is re-solved in the browser.
const OK = '✓'
const PURPLE = '#7c3aed'
const TIPS = {
  Q: 'Gallons MTA expects to burn that month, from its November 2026 hedge report.',
  H: 'Gallons already locked in by earlier hedges. They are kept: the model never sells them.',
  K: 'Average price of the hedges MTA already holds for that month.',
  F: 'Estimated price MTA could lock in today for that delivery month. Backed out from MTA’s own recent purchases; months closer than ~10 months are interpolated toward today’s spot price.',
  S: 'Average of the 2,000 simulated spot prices for that month (page 06). The solver uses every one of the 2,000, not this average.',
  x: 'Additional gallons to lock in today at the new hedge price. These 12 cells are what the solver changes.',
  open: 'Gallons still bought at the market price when the month arrives: expected − already hedged − new.',
  cov: 'Final coverage = (already hedged + new) ÷ expected.',
  cost: 'Average cost of the month over the 2,000 futures: H × K + x × F + open gallons × average S. The 12 months add up to the average bill.',
  regret: 'Regret charge for the month: regret preference r × strength × d × x² ÷ (Q − H), where d is how far spot can fall below the hedge price. It grows faster with every extra gallon locked in. A penalty that guides the solver, not a payment. The 12 cells add up to the regret penalty.',
  lambda: 'Risk preference λ: the weight on the bad-year bill. The average bill gets 1 − λ. Not a probability; the bad year is always the worst 5%.',
}
const bins = (v, size) => { const c = new Map(); v.forEach((x) => { const k = size * Math.floor(x / size); c.set(k, (c.get(k) || 0) + 1) }); const ks = [...c.keys()].sort((a, b) => a - b); return { x: ks.map((k) => k + size / 2), y: ks.map((k) => c.get(k)) } }
const q = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))))]

export default function RiskOpt({ data, section, total, next, onNext, setContext, pref: prefIn, setPref }) {
  const rm = data.risk_model, s = rm.settings
  // The same preference state as page 08 (App keeps it for the tab); every number below is the saved solve for it.
  const pref = prefIn || DEFAULT_PREF
  const plan = planFor(rm, pref)
  const none = rm.explorer.benchmarks['No new hedges']
  const avgS = useMemo(() => meanS(rm), [rm])
  const rows = sheetRows(rm, plan, avgS)
  const [sel, setSel] = useState(0)
  const [math, setMath] = useState(false)
  const r = rows[sel]
  const views = usePageViews({ setContext, page: 'riskopt', label: `${monthLong(r.month)} · ${prefTech(pref)}`, extra: [sel, pref.dial, pref.regret],
    names: { sheet: 'Model sheet', selected: `Selected month · ${monthLong(r.month)}`, cvar: 'What is a bad year?' } })
  const focus = views.focus
  const stop = (el) => <span onClick={(e) => e.stopPropagation()}>{el}</span>

  const sheetRef = useRef(null)
  useEffect(() => {
    const box = sheetRef.current, row = box?.querySelector('tbody tr.sel')
    if (box && row && (row.offsetTop < box.scrollTop + 40 || row.offsetTop > box.scrollTop + box.clientHeight - 60)) box.scrollTop = row.offsetTop - (box.clientHeight - row.offsetHeight) / 2
  }, [sel])
  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return
      if (e.key === 'Escape') setMath(false)
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') setSel((i) => Math.max(0, i - 1))
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') setSel((i) => Math.min(rows.length - 1, i + 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [rows.length])

  const Qs = sumRows(rows, 'Q'), Hs = sumRows(rows, 'H'), Xs = sumRows(rows, 'x'), Os = sumRows(rows, 'open')
  const dial = pref.dial
  const avg = plan.expected, bad = plan.cvar, pen = plan.regret_penalty, score = plan.objective
  const nPaths = rm.explorer.S.length, N = nPaths.toLocaleString(), nTail = Math.round(nPaths * (1 - s.cvar_level))
  const nLo = rows.filter((x) => x.atLo).length, nHi = rows.filter((x) => x.atHi).length

  // ---------- Constraints (shown under the sheet) ----------
  const minOpen = Math.min(...rows.map((x) => x.open))
  const list = (f) => rows.filter(f).map((x) => monthLabel(x.month)).join(', ')
  const C = [
    { t: 'Existing hedges cannot be sold', m: 'x_t ≥ 0', ok: rows.every((x) => x.x >= -1), bind: null },
    { t: `At least ${pct(s.min_new)} newly hedged each month, if there is room`, m: `x_t ≥ min(${s.min_new} Q_t, room)`, ok: rows.every((x) => x.x >= x.lo - x.Q * 5e-4), bind: nLo ? `binding: ${list((x) => x.atLo)}` : 'not binding' },
    { t: `Coverage at most ${pct(s.max_coverage_effective)}`, m: `H_t + x_t ≤ ${s.max_coverage_effective} Q_t`, ok: rows.every((x) => x.H + x.x <= s.max_coverage_effective * x.Q + x.Q * 5e-4), bind: nHi ? `binding: ${list((x) => x.atHi)}` : 'not binding',
      why: `${pct(s.max_coverage)} × (1 − ${pct(s.volume_range)}): MTA may burn up to ${pct(s.volume_range)} less fuel than expected, so it never locks in more than it is sure to use.` },
    { t: 'Open gallons cannot be negative', m: 'Q_t − H_t − x_t ≥ 0', ok: minOpen >= -1, bind: null },
  ]

  // ---------- Model sheet: inputs, preferences, decisions, constraints and the objective, like page 03 ----------
  const regs = rows.map((x) => x.regret)
  const limitCell = (x) => (x.atHi ? <span className="bind">{pct(s.max_coverage_effective)} cap</span> : x.atLo ? <span className="bind">{pct(s.min_new)} min</span> : OK)
  const key = (
    <div className="opt-key" aria-label="Optimization key">
      <span className="cellchip c-input">Model inputs</span><span className="cellchip c-decision">Decision variables</span><span className="cellchip c-constraint">Constraints</span>
      <span className="cellchip c-objective">Objective</span><span className="cellchip c-pref">Risk preferences</span><span className="cellchip c-calc">Calculated</span>
    </div>
  )
  const sheetCard = (
    <Card key="sheet" {...views.card('sheet')} title={`Model sheet · ${rows.length} delivery months, solved together`} right={key}
      sub="Solver changes the yellow cells (gallons to lock in today) to make the blue objective as small as possible within the green rules. Click a row to inspect it.">
      <div className="scroll sheet-scroll" ref={sheetRef}>
        <table className="sheet risk-sheet">
          <thead>
            <tr>
              <th>Month</th>
              <th>Expected demand<span className="sym">Q</span><Tip text={TIPS.Q} /></th>
              <th>Already hedged<span className="sym">H</span><Tip text={TIPS.H} /></th>
              <th>Existing price<span className="sym">K</span><Tip text={TIPS.K} /></th>
              <th>New hedge price<span className="sym">F</span><Tip text={TIPS.F} /></th>
              <th>Avg future spot<span className="sym">S</span><Tip text={TIPS.S} /></th>
              <th>New hedge<span className="sym">x</span><Tip text={TIPS.x} /></th>
              <th>Coverage<Tip text={TIPS.cov} /></th>
              <th>Limits</th>
              <th>Avg cost<Tip text={TIPS.cost} /></th>
              <th>Regret charge<span className="sym">uses r</span><Tip text={TIPS.regret} /></th>
            </tr>
            <tr className="role"><td>role</td><td className="c-input">input</td><td className="c-input">input</td><td className="c-input">input</td><td className="c-input">input</td>
              <td className="c-input">avg of {N}</td><td className="c-decision">decision</td><td>calculated</td><td className="c-constraint ok">constraint</td><td>calculated</td><td className="c-pref">preference</td></tr>
          </thead>
          <tbody>
            {rows.map((x, i) => (
              <tr key={x.month} className={i === sel ? 'sel' : ''} onClick={(e) => { e.stopPropagation(); setSel(i) }}>
                <td>{monthLabel(x.month)}</td>
                <td className="c-input">{mgal(x.Q, 2)}</td>
                <td className="c-input">{mgal(x.H, 2)}</td>
                <td className="c-input">{usd(x.K)}</td>
                <td className="c-input">{usd(x.F)}</td>
                <td className="c-input">{usd(x.S)}</td>
                <td className="c-decision">{mgal(x.x, 2)}</td>
                <td>{pct(x.cov)}</td>
                <td className="c-constraint ok">{limitCell(x)}</td>
                <td>{fmtM(x.cost)}</td>
                <td className="c-pref">{fmtM(x.regret, 2)}</td>
              </tr>
            ))}
            <tr className="tot">
              <td>Total</td><td>{mgal(Qs)}</td><td>{mgal(Hs)}</td><td /><td /><td /><td className="c-decision">{mgal(Xs)}</td><td>{pct((Hs + Xs) / Qs)}</td><td /><td>{fmtM(sumRows(rows, 'cost'))}</td><td className="c-pref">{fmtM(pen)}</td>
            </tr>
          </tbody>
          <tbody className="objsec">
            <tr><td colSpan={8}><b>Average fuel bill × (1 − λ)</b> · the Avg cost column, summed</td><td className="c-pref w">× {(1 - dial).toFixed(2)}</td><td>{fmtM(avg)}</td><td /></tr>
            <tr><td colSpan={8}><b>Bad-year fuel bill × λ</b> · average of the worst {nTail} of the {N} bills (CVaR95, chart at right)</td><td className="c-pref w">× {dial.toFixed(2)}</td><td>{fmtM(bad)}</td><td /></tr>
            <tr><td colSpan={8}><b>Regret penalty</b> · the purple column, summed</td><td className="w">+</td><td /><td className="c-pref">{fmtM(pen)}</td></tr>
            <tr className="objective">
              <td colSpan={8} className="c-objective">OBJECTIVE · Minimize fuel costs while accounting for price risk and the possibility of over-hedging
                <span className="fine"> · a score the solver ranks plans by, not what MTA spends (that is the average bill)</span></td>
              <td className="c-objective w">min</td>
              <td colSpan={2} className="c-objective score">{fmtM(score)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="crow-line" aria-label="Constraints">
        <span className="params-l">Constraints</span>
        {C.map((c, i) => (
          <span key={i} className={`cchip ${c.ok ? 'ok' : 'no'}`} title={[c.m, c.why].filter(Boolean).join(' · ')}>{c.ok ? OK : '✗'} {c.t}{c.bind && <em>{c.bind}</em>}</span>
        ))}
        <button className="math-btn" onClick={(e) => { e.stopPropagation(); setMath(true) }}>Show the mathematics</button>
      </div>
    </Card>
  )

  // ---------- Selected month ----------
  const col = column(rm, sel).slice().sort((a, b) => a - b)
  const up = q(col, 0.95), down = q(col, 0.05)
  const none12 = (s2) => r.H * r.K + (r.Q - r.H) * s2
  const outcome = (label, price, cls) => {
    const withPlan = monthCost(r, price), without = none12(price), d = withPlan - without
    return (
      <tr className={cls}>
        <td><b>{label}</b><span className="fine">diesel {usd(price)}/gal</span></td>
        <td>{fmtM(without, 2)}</td>
        <td>{fmtM(withPlan, 2)}</td>
        <td className={d <= 0 ? 'good' : 'bad'}>{d <= 0 ? '−' : '+'}{fmtM(Math.abs(d), 2)}</td>
      </tr>
    )
  }
  const selCard = (
    <Card key="selected" {...views.card('selected')} className="selmonth" title={`Selected month: ${monthLong(r.month)}`}
      right={stop(<div className="stepper"><button aria-label="Previous month" disabled={sel === 0} onClick={() => setSel(sel - 1)}>‹</button><button aria-label="Next month" disabled={sel === rows.length - 1} onClick={() => setSel(sel + 1)}>›</button></div>)}>
      <div className="mkv two">
        <div><span>Expected <i>Q</i></span><b className="c-input">{mgal(r.Q, 2)}</b></div>
        <div><span>Hedged <i>H</i> @ <i>K</i></span><b className="c-input">{mgal(r.H, 2)} @ {usd(r.K)}</b></div>
        <div><span>New hedge price <i>F</i></span><b className="c-input">{usd(r.F)}</b></div>
        <div><span>Spot <i>S</i> range</span><b className="c-input">{usd(col[0])} – {usd(col.at(-1))}</b></div>
        <div><span>New hedge <i>x</i></span><b className="c-decision">{mgal(r.x, 2)} gal</b></div>
        <div><span>Still open</span><b className="c-calc">{mgal(r.open, 2)} gal</b></div>
        <div><span>Coverage</span><b className="c-calc">{pct(r.cov)}</b></div>
        <div><span>Avg cost</span><b className="c-calc">{fmtM(r.cost, 2)}</b></div>
      </div>
      <table className="t outcome">
        <thead><tr><th>If diesel in {monthLabel(r.month)}…</th><th>Existing hedges only</th><th>With this plan</th><th>Difference</th></tr></thead>
        <tbody>
          {outcome('Rises · 95th pct', up, 'up')}
          {outcome('Falls · 5th pct', down, 'down')}
        </tbody>
      </table>
    </Card>
  )

  // ---------- CVaR ----------
  const bills = plan.bills
  const by = badYear(bills, s.cvar_level)
  const sortedDesc = useMemo(() => [...bills].sort((a, b) => b - a), [bills])
  const cutoff = sortedDesc[nTail - 1]
  const tail = bills.filter((b) => b >= cutoff), body = bills.filter((b) => b < cutoff)
  const cmpBills = null
  const size = Math.max(1, Math.round((Math.max(...bills, ...(cmpBills || [])) - Math.min(...bills, ...(cmpBills || []))) / 45))
  const cvarCard = (
    <Card key="cvar" {...views.card('cvar')} className="grow cvar-card" title="What do we mean by a bad year?"
      sub={<>Sort this plan’s 12-month bill on all {N} futures and average the worst <b>{nTail}</b> (above {fmtM(cutoff * 1e6)}): <b style={{ color: BAD }}>CVaR95 = {fmtM(by.cvar * 1e6)}</b> · average of all {N}: <b>{fmtM(by.mean * 1e6)}</b></>}>
      <div className="cvar-wrap">
        <div className="cvar-chart">
          <Chart fill min={100} data={[
            ...(cmpBills ? [{ ...bins(cmpBills, size), type: 'bar', marker: { color: rgba(INK.faint, 0.28) }, width: size * 0.92, hovertemplate: `existing hedges only: %{y} futures near $%{x:.0f}M<extra></extra>` }] : []),
            { ...bins(body, size), type: 'bar', marker: { color: rgba(PURPLE, 0.6) }, width: size * 0.92, hovertemplate: 'this plan: %{y} futures near $%{x:.0f}M<extra></extra>' },
            { ...bins(tail, size), type: 'bar', marker: { color: BAD }, width: size * 0.92, hovertemplate: 'worst 5%: %{y} futures near $%{x:.0f}M<extra></extra>' },
          ]} layout={{ barmode: 'overlay', bargap: 0.02, hovermode: 'closest', margin: { t: 24, b: 34 },
            xaxis: { tickprefix: '$', ticksuffix: 'M', title: { text: '12-month fuel bill', font: { size: 11 }, standoff: 2 } }, yaxis: { nticks: 4, title: { text: 'futures', font: { size: 10 } } },
            shapes: [[by.mean, INK.text, 'dot'], [by.cvar, BAD, 'dash'], ...(cmpBills ? [[none.bills.reduce((a, v) => a + v, 0) / none.bills.length, INK.faint, 'dot']] : [])].map(([x, c, d]) => ({ type: 'line', x0: x, x1: x, yref: 'paper', y0: 0, y1: 1, line: { color: c, width: 2, dash: d } })),
            annotations: [
              { x: by.mean, yref: 'paper', y: 1, yanchor: 'bottom', xanchor: 'right', text: `Average ${fmtM(by.mean * 1e6, 0)}`, showarrow: false, font: { size: 11, color: INK.text } },
              { x: by.cvar, yref: 'paper', y: 1, yanchor: 'bottom', xanchor: 'left', text: `<b>Bad year (CVaR95) ${fmtM(by.cvar * 1e6, 0)}</b>`, showarrow: false, font: { size: 11, color: BAD } },
            ] }} />
        </div>
      </div>
      <div className="legend" style={{ marginTop: 2 }}>
        <span><i className="box" style={{ background: rgba(PURPLE, 0.6) }} />Other {(nPaths - nTail).toLocaleString()} futures</span>
        <span><i className="box" style={{ background: BAD }} />Worst {nTail}: their average is CVaR95</span>
      </div>
    </Card>
  )

  const cards = { sheet: sheetCard, selected: selCard, cvar: cvarCard }
  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook Section 7</span>}
        lede="Choose new gallons now to balance the average bill, expensive years and overpaying if prices fall. Same Solver layout as page 03, plus two preferences (purple): λ, the weight on the worst-5% average, and regret, a penalty for locking in too much."
        right={<PrefStrip pref={pref} setPref={setPref} F0={rows[0].F} />} />
      <div className="kpis risk-kpis">
        <Kpi label="Hedged, next 12 months" value={`${pct(Hs / Qs)} → ${pct((Hs + Xs) / Qs)}`} foot={`+${mgal(Xs)} gal locked in today`} />
        <Kpi label="Expected annual bill" value={fmtM(avg)} foot={`average of ${N} futures · was ${fmtM(rm.today.benchmarks['No new hedges'].expected)}`} highlight />
        <Kpi label="Worst-5% average" value={fmtM(bad)} foot={`most expensive ${nTail} futures · was ${fmtM(rm.today.benchmarks['No new hedges'].cvar)}`} color={BAD} />
        <div className="kpi score"><div className="k-label">Regret penalty</div><div className="k-value">{fmtM(pen)}</div><div className="k-foot">steers the solver · not spending</div></div>
        <div className="kpi score"><div className="k-label">Objective score</div><div className="k-value">{fmtM(score)}</div><div className="k-foot">includes the regret penalty · not a bill</div></div>
      </div>
      {focus ? <div className="grid fill">{cards[focus]}</div>
        : <div className="grid fill risk-main">{sheetCard}<div className="col">{selCard}{cvarCard}</div></div>}
      {math && <MathPanel rm={rm} pref={pref} plan={plan} N={N} nTail={nTail} onClose={() => setMath(false)} />}
      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> With a {prefLabel(pref).toLowerCase()} ({prefTech(pref)}), the solver adds {mgal(Xs)} gallons across the 12 months, taking coverage from {pct(Hs / Qs)} to {pct((Hs + Xs) / Qs)}. Mean fuel bill {fmtM(avg)}, worst-5% average {fmtM(bad)}; the objective score {fmtM(score)} adds the {fmtM(pen)} regret penalty and is not a bill (existing hedges only: {fmtM(rm.today.benchmarks['No new hedges'].expected)} and {fmtM(rm.today.benchmarks['No new hedges'].cvar)}). Next: what this plan protects against and what it gives up.
      </Takeaway>
    </>
  )
}

// The full Solver formulation, for readers who want the mathematics (auxiliary variables and linearization).
function MathPanel({ rm, pref, plan, N, nTail, onClose }) {
  const s = rm.settings, T = rm.months.length, seg = 24
  return (
    <div className="math-overlay" onClick={onClose}>
      <div className="math-panel" role="dialog" aria-label="Solver formulation" onClick={(e) => e.stopPropagation()}>
        <div className="card-head"><h3>Solver formulation · one linear program for all {T} months</h3><button className="math-x" onClick={onClose} aria-label="Close">×</button></div>
        <div className="formsheet big">
          <div className="role-l">Indexes</div>
          <div>months t = 1 … {T} ({monthLabel(rm.months[0].month)} – {monthLabel(rm.months.at(-1).month)}) · simulated futures s = 1 … {N}, each with probability p<sub>s</sub> = 1/{N}</div>
          <div className="role-l">Inputs</div>
          <div><span className="cellchip c-input">Q<sub>t</sub> H<sub>t</sub> K<sub>t</sub> F<sub>t</sub></span> from MTA’s report · <span className="cellchip c-input">S<sub>s,t</sub></span> simulated spot price ({N} × {T}, page 06)</div>
          <div className="role-l">Preferences</div>
          <div><span className="cellchip c-pref">λ = {pref.dial}</span> risk preference · <span className="cellchip c-pref">r = {pref.regret}</span> regret preference · confidence level α = {s.cvar_level} (fixed)</div>
          <div className="role-l">Decision</div>
          <div><span className="cellchip c-decision">x<sub>t</sub></span> additional gallons locked in today for month t</div>
          <div className="role-l">Bill per future</div>
          <div className="mono">C<sub>s</sub>(x) = Σ<sub>t</sub> [ H<sub>t</sub>K<sub>t</sub> + x<sub>t</sub>F<sub>t</sub> + (Q<sub>t</sub> − H<sub>t</sub> − x<sub>t</sub>) S<sub>s,t</sub> ]</div>
          <div className="role-l">Objective</div>
          <div><span className="cellchip c-objective">min (1 − λ) · E[C] + λ · CVaR<sub>95</sub>[C] + Regret(x)</span> = <b>{fmtM(plan.objective)}</b> at this setting</div>
          <div className="role-l">Average</div>
          <div className="mono">E[C] = Σ<sub>s</sub> p<sub>s</sub> C<sub>s</sub> = {fmtM(plan.expected)}</div>
          <div className="role-l">CVaR (linear)</div>
          <div><span className="mono">CVaR<sub>95</sub> = min<sub>η</sub> η + Σ<sub>s</sub> p<sub>s</sub> u<sub>s</sub> ÷ (1 − α), with u<sub>s</sub> ≥ C<sub>s</sub> − η, u<sub>s</sub> ≥ 0</span> <span className="fine">(Rockafellar–Uryasev). η is a helper cell that lands on the 95th-percentile bill; each u<sub>s</sub> is how far future s is above it. Only the worst {nTail} futures have u<sub>s</sub> &gt; 0, so this equals the average of the worst 5% = {fmtM(plan.cvar)}.</span></div>
          <div className="role-l">Regret</div>
          <div><span className="mono">Regret(x) = r · {s.regret_strength} · Σ<sub>t</sub> d<sub>t</sub> · x<sub>t</sub>² ÷ (Q<sub>t</sub> − H<sub>t</sub>)</span> <span className="fine">d<sub>t</sub> = root-mean-square of (F<sub>t</sub> − S<sub>s,t</sub>) over futures where spot ends below the hedge price: how much a locked gallon can lose. Quadratic, so each extra gallon is charged more. It is split into {seg} straight pieces per month (slopes rising piece by piece), which keeps the whole problem linear. = {fmtM(plan.regret_penalty)}</span></div>
          <div className="role-l">Constraints</div>
          <div><span className="cellchip c-constraint">min({s.min_new} Q<sub>t</sub>, room) ≤ x<sub>t</sub> ≤ {s.max_coverage_effective} Q<sub>t</sub> − H<sub>t</sub></span> <span className="fine">x<sub>t</sub> ≥ 0 keeps existing hedges; the cap is {pct(s.max_coverage)} × (1 − {pct(s.volume_range)} fuel-use uncertainty)</span></div>
          <div className="role-l">Size</div>
          <div>{T} × {seg} = {T * seg} regret pieces (they add up to x<sub>t</sub>) + η + {N} helpers u<sub>s</sub> = {T * seg + 1 + Number(N.replace(/,/g, ''))} variables, {N} path constraints · solved with HiGHS (scipy linprog), the same kind of Simplex-family LP solver as Excel’s.</div>
          <div className="role-l">Ties</div>
          <div className="fine">A tiny cost on x breaks exact ties toward buying less, the same tie rule as the hindsight model.</div>
        </div>
      </div>
    </div>
  )
}
