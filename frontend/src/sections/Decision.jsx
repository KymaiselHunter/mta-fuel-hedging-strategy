import { useState } from 'react'
import { Card, Chips, Kpi, SectionHead, Takeaway } from '../components/ui'
import { POLICY, SCENARIO, INK } from '../theme'
import { pct, monthLabel } from '../format'
import { SCEN, SCEN_KEY, fmtM, planAt, stops, stopIndex, perfectInfo } from '../riskModel'
import { usePageViews } from '../components/Filters'

// 05 · Decision. The hedging choice drawn like a TreePlan decision tree in Excel: a decision node (how much of
// the next 12 months to lock in), a chance node per branch (which price scenario happens, 0.25 each), and the
// 12-month bill at the end of every path. The amount is continuous, so each branch is not a guess from a list:
// it is the optimal plan (a notebook linear program over every month's hedge) for one question:
//   · Lock in the max: best on average and best in the worst scenario (both give the same plan here)
//   · Least regret: the exact minimax-regret plan (risk_model.today.minimax_regret)
//   · Your plan: the optimum at the strip's setting (risk_model.dial_grid)
//   · Add nothing: MTA's position today, for reference
// A decision rule rolls the tree back (expected value, worst case, or max regret) and marks the winning branch.
// The scoreboard beside it is the same tree as an Excel payoff table.
const col = (n) => SCENARIO[SCEN_KEY[n]].color
const RULES = {
  ev: { label: 'Expected value', short: 'Expected', score: (b) => b.ev, note: 'probability-weighted average of the four bills' },
  worst: { label: 'Worst case', short: 'Worst case', score: (b) => b.worst, note: 'the highest of the four bills (maximin)' },
  regret: { label: 'Least regret', short: 'Max regret', score: (b) => b.regret, note: 'the most it overpays against knowing the scenario (minimax regret)' },
}
const TSC = SCEN.filter((n) => n !== 'Hedge price') // same bill on every branch, so the table names it once
const TP = { square: '#F5E663', circle: '#3CC24A', tri: '#2EA3E3' } // TreePlan's node colors

function Tree({ branches, rule, winner, perfect, probs }) {
  const W = 820, leafH = 19, gap = 12, top = 18
  let y = top
  const rows = branches.map((b) => {
    const ys = SCEN.map((_, k) => y + k * leafH + leafH / 2)
    const r = { ...b, ys, mid: (ys[0] + ys.at(-1)) / 2 }
    y += SCEN.length * leafH + gap
    return r
  })
  const fy = y + 8, H = fy + 22
  const dy = (rows[0].mid + rows.at(-1).mid) / 2
  const R = RULES[rule]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style={{ position: 'absolute', inset: 0, display: 'block', fontFamily: 'inherit' }}>
      <text x={W - 4} y={11} fontSize={10} fill={INK.faint} textAnchor="end">12-MONTH BILL{rule === 'regret' ? ' · REGRET' : ''}</text>
      {rows.map((r) => {
        const win = r.key === winner
        const stroke = win ? INK.text : INK.faint
        const sw = win ? 2.4 : 1.1
        return (
          <g key={r.key}>
            <path d={`M34 ${dy} L80 ${r.mid} H382`} fill="none" stroke={stroke} strokeWidth={sw} />
            <text x={86} y={r.mid - 6} fontSize={12.5} fontWeight={win ? 700 : 500} fill={r.mine ? POLICY.risk.color : INK.text}>{r.label}</text>
            <text x={86} y={r.mid + 14} fontSize={11} fill={INK.muted}>lock in {pct(r.coverage)}{r.sub ? ` · ${r.sub}` : ''}</text>
            <text x={390} y={r.mid - 11} fontSize={10.5} textAnchor="middle" fontWeight={win ? 700 : 400} fill={win ? INK.text : INK.muted}>{fmtM(R.score(r) * 1e6)}</text>
            {SCEN.map((n, k) => {
              const bill = r.bills[n], rg = r.regrets[n]
              const hot = rule === 'worst' ? bill === Math.max(...SCEN.map((m) => r.bills[m])) : rule === 'regret' ? rg === r.regret && rg > 0.05 : false
              return (
                <g key={n}>
                  <path d={`M398 ${r.mid} L428 ${r.ys[k]} H640`} fill="none" stroke={win ? INK.muted : INK.line} strokeWidth={win ? 1.3 : 1} />
                  <text x={434} y={r.ys[k] - 3} fontSize={10.5} fill={INK.faint}>{probs[n].toFixed(2)}</text>
                  <text x={462} y={r.ys[k] - 3} fontSize={11.5} fill={col(n)} fontWeight={600}>{n}</text>
                  <polygon points={`${640},${r.ys[k]} ${650},${r.ys[k] - 5} ${650},${r.ys[k] + 5}`} fill={TP.tri} />
                  <text x={736} y={r.ys[k] + 4} fontSize={11.5} textAnchor="end" fill={INK.text} fontWeight={hot ? 700 : 400}>{fmtM(bill * 1e6)}</text>
                  {rule === 'regret' && <text x={W - 4} y={r.ys[k] + 4} fontSize={10.5} textAnchor="end" fill={hot ? INK.text : INK.faint} fontWeight={hot ? 700 : 400}>{rg < 0.05 ? '—' : `+${fmtM(rg * 1e6)}`}</text>}
                </g>
              )
            })}
            <circle cx={390} cy={r.mid} r={8} fill={TP.circle} stroke={INK.text} strokeWidth={0.8} />
          </g>
        )
      })}
      <path d={`M34 ${dy} L80 ${fy} H382`} fill="none" stroke={INK.faint} strokeWidth={1.1} strokeDasharray="4 3" />
      <text x={86} y={fy - 5} fontSize={12} fill={INK.muted}>Wait for a perfect forecast</text>
      <text x={390} y={fy + 4} fontSize={11} fill={INK.muted}>then pick the best plan for that scenario · average {fmtM(perfect * 1e6)}</text>
      <rect x={14} y={dy - 10} width={20} height={20} fill={TP.square} stroke={INK.text} strokeWidth={0.8} />
      <text x={24} y={dy - 15} fontSize={10.5} textAnchor="middle" fill={INK.text} fontWeight={700}>{branches.findIndex((b) => b.key === winner) + 1}</text>
    </svg>
  )
}

export default function Decision({ data, section, total, next, onNext, model, strip, setContext }) {
  const rm = data.risk_model
  const s = rm.settings
  const probs = s.weights
  const list = stops(rm)
  const i = stopIndex(list, model)
  const st = list[i]
  const g = planAt(rm, { ...model, band: false }) || st.g
  const best = Object.fromEntries(SCEN.map((n) => [n, rm.today.best_if_known[n].expected / 1e6]))
  const perfect = perfectInfo(rm) / 1e6
  const [rule, setRule] = useState('regret')

  const mk = (key, label, coverage, by, extra = {}) => {
    const bills = Object.fromEntries(SCEN.map((n) => [n, by[n].expected / 1e6]))
    const regrets = Object.fromEntries(SCEN.map((n) => [n, Math.max(0, bills[n] - best[n])]))
    return { key, label, coverage, bills, regrets, ev: SCEN.reduce((a, n) => a + probs[n] * bills[n], 0),
      worst: Math.max(...Object.values(bills)), regret: Math.max(...Object.values(regrets)), ...extra }
  }
  const none = rm.today.benchmarks['No new hedges']
  const maxPlan = list.at(-1)
  const mmr = rm.today.minimax_regret
  let branches = [
    mk('none', 'Add nothing', none.coverage, none.by_scenario, { sub: 'today’s position' }),
    mk('mine', 'Your plan', st.coverage, st.g.by_scenario, { mine: true, sub: 'optimal at your slider setting' }),
    ...(mmr ? [mk('mmr', 'Least regret', mmr.total_coverage, mmr.by_scenario, { sub: 'optimal: smallest worst overpay' })] : []),
    mk('max', 'Lock in the max', maxPlan.coverage, maxPlan.g.by_scenario, { sub: 'optimal on average and in the worst case' }),
  ]
  // Your plan can coincide with another branch; keep one branch and say so.
  const same = branches.find((b) => b.key !== 'mine' && b.key !== 'none' && Math.abs(b.coverage - st.coverage) < 0.004)
  if (same) branches = branches.filter((b) => b.key !== 'mine').map((b) => (b === same ? { ...b, label: `${b.label} (your plan)`, mine: true } : b))
  branches.sort((a, b) => a.coverage - b.coverage)
  const R = RULES[rule]
  const win = branches.reduce((a, b) => (R.score(b) < R.score(a) - 1e-9 ? b : a))
  const mine = branches.find((b) => b.mine)

  const views = usePageViews({ setContext, page: 'decision', names: { tree: 'The decision tree', table: 'Scoreboard' } })
  const focus = views.focus
  const stop = (el) => <span onClick={(e) => e.stopPropagation()}>{el}</span>
  const ruleChips = <Chips value={rule} onChange={setRule} options={Object.entries(RULES).map(([value, r]) => ({ value, label: r.label }))} />
  const cards = {
    tree: (
      <Card key="tree" {...views.card('tree')} title="The decision tree"
        sub={`Square: how much to lock in · circle: which scenario happens · triangle: the 12-month bill · number over each circle: ${R.note} · bold branch: the rule’s choice`}
        right={stop(ruleChips)}>
        <div style={{ flex: '1 1 0', minHeight: 220, position: 'relative' }}>
          <Tree branches={branches} rule={rule} winner={win.key} perfect={perfect} probs={probs} />
        </div>
      </Card>
    ),
    table: (
      <Card key="table" {...views.card('table')} title="Scoreboard" sub={`The same tree as a payoff table · $M · best in each column in bold · Hedge price is $${branches[0].bills['Hedge price'].toFixed(1)}M for every row`}>
        <div className="scroll">
          <table className="t payoff">
            <thead><tr><th>Lock in</th>{TSC.map((n) => <th key={n} className="num" style={{ color: col(n) }}>{n}</th>)}<th className="num">Avg</th><th className="num">Worst</th><th className="num">Regret</th></tr></thead>
            <tbody>
              {branches.map((b) => (
                <tr key={b.key} className={b.key === win.key ? 'hl' : ''}>
                  <td style={b.mine ? { color: POLICY.risk.color, fontWeight: 600 } : undefined}>{pct(b.coverage)} <span className="fine">{b.label.replace(' (your plan)', '')}</span></td>
                  {TSC.map((n) => <td key={n} className="num" style={{ fontWeight: b.bills[n] === Math.min(...branches.map((x) => x.bills[n])) ? 700 : 400 }}>{b.bills[n].toFixed(1)}</td>)}
                  {['ev', 'worst', 'regret'].map((k) => <td key={k} className="num" style={{ fontWeight: b[k] === Math.min(...branches.map((x) => x[k])) ? 700 : 400 }}>{b[k].toFixed(1)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="note" style={{ marginTop: 8 }}>
          Each row is the optimal plan for its question, solved over every month’s hedge amount, not picked from a list. Expected value and worst case both pick the maximum; only least regret holds back, because locking in before a fall (Bear) is the one mistake left. A perfect forecast would average {fmtM(perfect * 1e6)}.
        </div>
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook numbers</span>}
        lede="The hedging choice as a decision tree. Every branch is an optimal plan; the decision rule you pick decides which one wins."
        right={<span className="pill">Next {s.horizon_months} months · {monthLabel(rm.months[0].month)} – {monthLabel(rm.months.at(-1).month)}</span>} />
      {strip}
      <div className="kpis">
        <Kpi label={`${R.label} picks`} value={pct(win.coverage)} foot={win.label} color={POLICY.risk.color} highlight />
        <Kpi label="Your plan locks in" value={pct(mine.coverage)} foot={win.mine ? 'the rule’s choice' : 'move the slider to change it'} />
        <Kpi label="Your expected bill" value={fmtM(mine.ev * 1e6, 0)} foot={`vs ${fmtM(none.expected, 0)} adding nothing`} />
        <Kpi label="Your worst mistake" value={fmtM(mine.regret * 1e6)} foot={`if ${SCEN.find((n) => mine.regrets[n] === mine.regret)} happens`} />
        <Kpi label="A perfect forecast is worth" value={fmtM((g.expected / 1e6 - perfect) * 1e6)} foot="at most, against your plan" />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1.6fr) minmax(0,1fr)' }}>{cards.tree}{cards.table}</div>
      )}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> Rolled back by {R.label.toLowerCase()}, the tree picks <b>{win.label.toLowerCase()}</b>: lock in {pct(win.coverage)} ({R.short.toLowerCase()} {fmtM(R.score(win) * 1e6)}). Your plan locks in {pct(mine.coverage)}; its worst mistake is {fmtM(mine.regret * 1e6)}.
      </Takeaway>
    </>
  )
}
