import { POLICY, SCENARIO } from '../theme'
import { SCEN_KEY, marginAt, signPct, fmtM, pickMargin, tiltToday } from '../riskModel'
import { pct } from '../format'
import { Tip } from './ui'

// The one "Your model" panel for the act-now pages (Plan, Scenarios). Its state lives in
// App, so moving between pages keeps the same plan. One slider: the extra hedge margin on top of MTA's 50% base
// (notebook Part 7, risk_model.margin). Above 0 = more fear of a price spike, below 0 = more fear of a fall.
// "Default" is the notebook's margin: the one that saved the most vs MTA on validation 2021-2025 (2026 = test).
const TIP = 'MTA’s policy is to hedge about 50% of its fuel. The margin is how much more (or less) you lock in on top of that. More protects against a price spike but costs extra if prices fall; less does the opposite. The default is the Verdict’s pick: the futures tilt leaning toward a spike, which held up best on past months, applied to today’s futures prices. “Steadiest” marks the margin whose cost swung least over 2009–2026.'
const col = (n) => SCENARIO[SCEN_KEY[n]].color

export default function ModelStrip({ rm, model, setModel }) {
  const s = rm.settings
  const M = rm.margin
  const grid = M.grid
  const g = marginAt(rm, model)
  const i = grid.indexOf(g)
  const base = marginAt(rm, { margin: 0 })
  const def = grid.findIndex((x) => Math.abs(x.margin - pickMargin(rm)) < 1e-9)
  const steady = grid.findIndex((x) => Math.abs(x.margin - M.default) < 1e-9)
  const set = (k) => setModel({ ...model, margin: grid[k].margin })
  const at = (k) => `${(k / (grid.length - 1)) * 100}%`
  // Keep an end button inside the track: anchor it on its edge instead of its middle.
  const pos = (k) => ({ left: at(k), transform: k === grid.length - 1 ? 'translateX(-100%)' : k === 0 ? 'none' : undefined })
  const diff = (n) => g.by_scenario[n].expected - base.by_scenario[n].expected
  const span = Math.max(...grid.flatMap((x) => ['Bear', 'Bull', 'Flat'].map((n) => Math.abs(x.by_scenario[n].expected - base.by_scenario[n].expected))))
  return (
    <section className="model-strip" aria-label="Your model settings">
      <div className="ms-head">
        <b>Your model</b>
        <span className="ms-pill">50% base + your margin · drives the Decision page</span>
      </div>
      <div className="ms-one">
        <div className="ms-slider">
          <div className="row"><span>Extra hedge margin on top of MTA’s {pct(M.base)}<Tip text={TIP} /></span><b>{signPct(g.margin)} → {pct(g.total)} locked in</b></div>
          <div className="ms-track">
            <input type="range" min={0} max={grid.length - 1} step={1} value={i} onChange={(e) => set(+e.target.value)} aria-label="Extra hedge margin" style={{ accentColor: POLICY.risk.color }} />
            {def >= 0 && <button className={`ms-bal${i === def ? ' on' : ''}`} style={pos(def)} onClick={() => set(def)} title={`Verdict pick: futures tilt toward a spike, ${signPct(tiltToday(rm))} today`}>Verdict pick</button>}
            {steady >= 0 && steady !== def && <button className={`ms-bal${i === steady ? ' on' : ''}`} style={pos(steady)} onClick={() => set(steady)} title="The margin picked on validation 2021–24 (saved the most vs MTA); 2026 was kept as the test year">Validation pick</button>}
          </div>
          <div className="ends"><span>← fear of a fall · {signPct(grid[0].margin)}</span><span>fear of a spike · {signPct(grid.at(-1).margin)} →</span></div>
        </div>
        <div className="ms-over" title="Average 12-month bill in that scenario, compared with the plain 50% plan">
          <div className="ms-over-h">If this scenario happens, vs the plain 50% plan</div>
          {['Bear', 'Bull', 'Flat'].map((n) => {
            const d = diff(n)
            return (
              <div key={n} className="ms-over-r">
                <span style={{ color: col(n) }}>{n}</span>
                <i><em style={{ width: `${(Math.abs(d) / (span || 1)) * 100}%`, background: d > 0 ? col('Bull') : col('Bear') }} /></i>
                <b>{Math.abs(d) < 5e4 ? 'same' : `${d > 0 ? '+' : '−'}${fmtM(Math.abs(d))}`}</b>
              </div>
            )
          })}
        </div>
      </div>
      <div className="ms-assume">
        Fixed assumptions: the four scenarios are equally likely · a “bad year” is the average of the worst 1 in 20 · existing hedges are never sold · never above {pct(s.max_coverage_effective)} covered (fuel use can miss by ±{pct(s.volume_range)})
      </div>
    </section>
  )
}
