import { useState } from 'react'
import { Card, Chips, Kpi, SectionHead, Takeaway } from '../components/ui'
import { POLICY, SCENARIO, INK } from '../theme'
import { pct, usd, monthLabel } from '../format'
import { SCEN, SCEN_KEY, fmtM, marginAt, signPct } from '../riskModel'
import { usePageViews } from '../components/Filters'

// 05 · Decision. The hedging choice drawn like a TreePlan decision tree in Excel. The decision (square) is the
// extra hedge margin on top of MTA's 50% base; each branch is one margin's plan for the next 12 months
// (risk_model.margin.grid). The chance node (circle) is which price scenario happens, 0.25 each; the leaf
// (triangle) is the 12-month bill. A decision rule rolls the tree back and marks the winning branch:
//   · Expected value, Worst case, Least regret: the classic rules, computed on the four scenario bills
//   · Steadiest past: the margin whose cost per gallon swung least over 2009-2026 (Part 7 backtest)
// The scoreboard is the same tree as an Excel payoff table.
const col = (n) => SCENARIO[SCEN_KEY[n]].color
const RULES = {
  ev: { label: 'Expected value', short: 'expected bill', fmt: (v) => fmtM(v * 1e6), score: (b) => b.ev, note: 'probability-weighted average of the four bills' },
  worst: { label: 'Worst case', short: 'worst bill', fmt: (v) => fmtM(v * 1e6), score: (b) => b.worst, note: 'the highest of the four bills (maximin)' },
  regret: { label: 'Least regret', short: 'biggest regret', fmt: (v) => fmtM(v * 1e6), score: (b) => b.regret, note: 'the most it overpays against the best branch for that scenario (minimax regret)' },
  past: { label: 'Steadiest past', short: '2009–26 swing', fmt: (v) => `${usd(v, 3)}/gal`, score: (b) => b.sd, note: 'how much its cost per gallon swung month to month over 2009–2026' },
}
const TP = { square: '#F5E663', circle: '#3CC24A', tri: '#2EA3E3' } // TreePlan's node colors

function Tree({ branches, rule, winner, perfect, probs }) {
  const W = 820, leafH = 19, gap = 10, top = 18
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
        return (
          <g key={r.key}>
            <path d={`M34 ${dy} L80 ${r.mid} H382`} fill="none" stroke={win ? INK.text : INK.faint} strokeWidth={win ? 2.4 : 1.1} />
            <text x={86} y={r.mid - 6} fontSize={12.5} fontWeight={win ? 700 : 500} fill={r.mine ? POLICY.risk.color : INK.text}>{r.label}</text>
            <text x={86} y={r.mid + 14} fontSize={11} fill={INK.muted}>lock in {pct(r.total)} · {r.sub}</text>
            <text x={390} y={r.mid - 11} fontSize={10.5} textAnchor="middle" fontWeight={win ? 700 : 400} fill={win ? INK.text : INK.muted}>{R.fmt(R.score(r))}</text>
            {SCEN.map((n, k) => {
              const bill = r.bills[n], rg = r.regrets[n]
              const hot = rule === 'worst' ? bill === r.worst : rule === 'regret' ? rg === r.regret && rg > 0.05 : false
              return (
                <g key={n}>
                  <path d={`M398 ${r.mid} L428 ${r.ys[k]} H640`} fill="none" stroke={win ? INK.muted : INK.line} strokeWidth={win ? 1.3 : 1} />
                  <text x={434} y={r.ys[k] - 3} fontSize={10.5} fill={INK.faint}>{probs[n].toFixed(2)}</text>
                  <text x={462} y={r.ys[k] - 3} fontSize={11.5} fill={col(n)} fontWeight={600}>{n}</text>
                  <polygon points={`640,${r.ys[k]} 650,${r.ys[k] - 5} 650,${r.ys[k] + 5}`} fill={TP.tri} />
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
      <text x={390} y={fy + 4} fontSize={11} fill={INK.muted}>then take the best branch for that scenario · average {fmtM(perfect * 1e6)}</text>
      <rect x={14} y={dy - 10} width={20} height={20} fill={TP.square} stroke={INK.text} strokeWidth={0.8} />
      <text x={24} y={dy - 15} fontSize={10.5} textAnchor="middle" fill={INK.text} fontWeight={700}>{branches.findIndex((b) => b.key === winner) + 1}</text>
    </svg>
  )
}

export default function Decision({ data, section, total, next, onNext, model, setModel, strip, setContext }) {
  const rm = data.risk_model
  const s = rm.settings
  const M = rm.margin
  const probs = s.weights
  const [rule, setRule] = useState('regret')
  const mine = marginAt(rm, model)

  // Branches: a fall-leaning margin, MTA's plain 50%, the default, two spike-leaning margins, and yours.
  const picks = [...new Set([-0.1, 0, M.default, 0.1, 0.2, mine.margin].map((v) => Math.round(v * 100) / 100))].sort((a, b) => a - b)
  const raw = picks.map((v) => marginAt(rm, { margin: v })).map((g) => {
    const m = g.margin
    const label = Math.abs(m) < 1e-9 ? 'MTA’s 50%, no margin' : `${signPct(m)} margin`
    const sub = Math.abs(m - M.default) < 1e-9 ? 'default: steadiest 2009–26' : m < 0 ? 'fear of a fall' : m > 0 ? 'fear of a spike' : 'MTA’s policy'
    const bills = Object.fromEntries(SCEN.map((n) => [n, g.by_scenario[n].expected / 1e6]))
    return { key: String(m), margin: m, g, label: Math.abs(m - mine.margin) < 1e-9 ? `${label} (yours)` : label, sub, mine: Math.abs(m - mine.margin) < 1e-9,
      total: g.total, bills, ev: SCEN.reduce((a, n) => a + probs[n] * bills[n], 0), worst: Math.max(...Object.values(bills)), sd: g.backtest.long.sd,
      past: g.backtest }
  })
  const bestBy = Object.fromEntries(SCEN.map((n) => [n, Math.min(...raw.map((b) => b.bills[n]))]))
  const branches = raw.map((b) => {
    const regrets = Object.fromEntries(SCEN.map((n) => [n, b.bills[n] - bestBy[n]]))
    return { ...b, regrets, regret: Math.max(...Object.values(regrets)) }
  })
  const perfect = SCEN.reduce((a, n) => a + probs[n] * bestBy[n], 0)
  const R = RULES[rule]
  const win = branches.reduce((a, b) => (R.score(b) < R.score(a) - 1e-12 ? b : a))
  const me = branches.find((b) => b.mine)
  const winners = Object.fromEntries(Object.keys(RULES).map((k) => [k, branches.reduce((a, b) => (RULES[k].score(b) < RULES[k].score(a) - 1e-12 ? b : a))]))

  const views = usePageViews({ setContext, page: 'decision', names: { tree: 'The decision tree', table: 'Scoreboard' } })
  const focus = views.focus
  const stop = (el) => <span onClick={(e) => e.stopPropagation()}>{el}</span>
  const ruleChips = <Chips value={rule} onChange={setRule} options={Object.entries(RULES).map(([value, r]) => ({ value, label: r.label }))} />
  const minOf = (k) => Math.min(...branches.map((x) => x[k]))
  const cards = {
    tree: (
      <Card key="tree" {...views.card('tree')} title="The decision tree"
        sub={`Square: your margin · circle: which scenario happens · triangle: the 12-month bill · number over each circle: ${R.note} · bold branch: the rule’s choice`}
        right={stop(ruleChips)}>
        <div style={{ flex: '1 1 0', minHeight: 220, position: 'relative' }}>
          <Tree branches={branches} rule={rule} winner={win.key} perfect={perfect} probs={probs} />
        </div>
      </Card>
    ),
    table: (
      <Card key="table" {...views.card('table')} title="Scoreboard" sub="The same tree as a payoff table · $M · best in each column in bold · swing = 2009–26 spread in $/gal">
        <div className="scroll">
          <table className="t payoff">
            <thead><tr><th>Margin</th>{['Bear', 'Bull'].map((n) => <th key={n} className="num" style={{ color: col(n) }}>{n}</th>)}<th className="num">Avg</th><th className="num">Regret</th><th className="num">Swing</th></tr></thead>
            <tbody>
              {branches.map((b) => (
                <tr key={b.key} className={b.key === win.key ? 'hl' : ''} style={{ cursor: 'pointer' }} onClick={() => setModel({ ...model, margin: b.margin })} title="Use this margin">
                  <td style={b.mine ? { color: POLICY.risk.color, fontWeight: 600 } : undefined}>{signPct(b.margin)} <span className="fine">{pct(b.total)}</span></td>
                  {['Bear', 'Bull'].map((n) => <td key={n} className="num" style={{ fontWeight: b.bills[n] === bestBy[n] ? 700 : 400 }}>{b.bills[n].toFixed(1)}</td>)}
                  {[['ev', 1], ['regret', 1], ['sd', 3]].map(([k, d]) => <td key={k} className="num" style={{ fontWeight: b[k] === minOf(k) ? 700 : 400 }}>{b[k].toFixed(d)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="note" style={{ marginTop: 8 }}>
          The rules disagree, and that is the point. Expected value picks {signPct(winners.ev.margin)} and worst case {signPct(winners.worst.margin)}: both trust the scenarios, which sit mostly above today’s hedge price. On past months the futures tilt held up best when it leaned toward a spike (Track B). Least regret picks {signPct(winners.regret.margin)}; the past is steadiest at {signPct(winners.past.margin)}. Click a row to use that margin.
        </div>
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook numbers</span>}
        lede={`MTA hedges about ${pct(M.base)}. The decision is how much extra to lock in on top. Each branch is one margin; the rule you pick decides which one wins.`}
        right={<span className="pill">Next {s.horizon_months} months · {monthLabel(rm.months[0].month)} – {monthLabel(rm.months.at(-1).month)}</span>} />
      {strip}
      <div className="kpis">
        <Kpi label={`${R.label} picks`} value={signPct(win.margin)} foot={`${pct(win.total)} locked in · ${R.short} ${R.fmt(R.score(win))}`} color={POLICY.risk.color} highlight />
        <Kpi label="Your margin" value={signPct(me.margin)} foot={`${pct(me.total)} of the next ${s.horizon_months} months locked in`} />
        <Kpi label="Your expected bill" value={fmtM(me.ev * 1e6, 0)} foot={`vs ${fmtM(branches.find((b) => Math.abs(b.margin) < 1e-9).ev * 1e6, 0)} at a plain 50%`} />
        <Kpi label="Your biggest regret" value={fmtM(me.regret * 1e6)} foot={`if ${SCEN.find((n) => me.regrets[n] === me.regret)} happens`} />
        <Kpi label="Your margin in the past" value={`${me.past.train.vs_mta >= 0 ? '+' : '−'}${fmtM(Math.abs(me.past.train.vs_mta))}`} foot={`vs MTA 2021–25 · ${me.past.validate.vs_mta >= 0 ? '+' : '−'}${fmtM(Math.abs(me.past.validate.vs_mta))} in 2026`} />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1.6fr) minmax(0,1fr)' }}>{cards.tree}{cards.table}</div>
      )}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> Rolled back by {R.label.toLowerCase()}, the tree picks a {signPct(win.margin)} margin ({pct(win.total)} locked in). Your {signPct(me.margin)} margin would have {me.past.train.vs_mta >= 0 ? 'saved' : 'cost'} {fmtM(Math.abs(me.past.train.vs_mta))} against MTA in 2021–25 and {me.past.validate.vs_mta >= 0 ? 'saved' : 'cost'} {fmtM(Math.abs(me.past.validate.vs_mta))} in 2026.
      </Takeaway>
    </>
  )
}
