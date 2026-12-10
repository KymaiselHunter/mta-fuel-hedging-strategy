import { POLICY, SCENARIO } from '../theme'
import { SCEN, SCEN_KEY, planAt } from '../riskModel'
import { pct } from '../format'
import { Tip } from './ui'

// The one "Your model" panel for 05 Plan, 06 Scenarios and 07 Backtest. It is rendered in the
// same place on all three pages (right under the page title) and its state lives in App, so
// moving between stations keeps the same settings. Only the three live controls are shown (every
// combination is precomputed by the notebook); the fixed assumptions are one plain line.
const TIPS = {
  dial: 'How much the plan protects against an expensive year. At 0 it aims for the lowest bill on average. At 1 it aims for the lowest bill in the worst years (the worst 1 in 20 simulated years), which mostly come from the Bull scenario. Turning it up usually means locking in more fuel now.',
  regret: 'How much the plan avoids locking in a price and then watching diesel fall (the Bear scenario). Each new hedge is charged for what it would lose if prices dropped, and big hedges are charged the most. At 0 the plan ignores that, so every month jumps to the most or the least it can hedge. Turning it up keeps months in between.',
  band: 'When on, each month’s new hedge stays between two reference plans: the one you would pick if you were sure of a Bear market, and the one you would pick if you were sure of a Bull market.',
}

function Slider({ label, tip, value, fmt, ends, lean, onChange }) {
  return (
    <div className="ms-slider">
      <div className="row"><span>{label}<Tip text={tip} /></span><b>{fmt(value)}</b></div>
      <input type="range" min={0} max={1} step={0.25} value={value} onChange={(e) => onChange(+e.target.value)} aria-label={label} style={{ accentColor: POLICY.risk.color }} />
      <div className="ends"><span>{ends[0]}</span><span>{ends[1]}</span></div>
      <div className="ms-lean">{lean}</div>
    </div>
  )
}

// How much each scenario counts in the plan at this setting. The risk-dial objective is a weighted average of
// simulated years: (1 - dial) × each year's chance + dial × its share of the worst 1 in 20. Summed by scenario,
// that is risk_model.dial_grid[].weights, computed in the notebook for the solved plan.
function Weights({ w }) {
  return (
    <div className="ms-weights" title="How much each scenario counts in the plan at this setting">
      {SCEN.map((n) => (
        <div key={n} style={{ flexGrow: Math.max(w[n], 0.0001), background: SCENARIO[SCEN_KEY[n]].color }} title={`${n}: ${Math.round(w[n] * 100)}%`}>
          {w[n] >= 0.1 ? `${n} ${Math.round(w[n] * 100)}%` : ''}
        </div>
      ))}
    </div>
  )
}

export default function ModelStrip({ rm, model, setModel }) {
  const s = rm.settings
  const w = planAt(rm, model)?.weights
  return (
    <section className="model-strip" aria-label="Your model settings">
      <div className="ms-head">
        <b>Your model</b>
        <span className="ms-pill">Same settings on Plan · Scenarios · Backtest</span>
      </div>
      <div className="ms-row">
        <Slider label="Protect against price spikes" tip={TIPS.dial} value={model.dial} fmt={(v) => v.toFixed(2)}
          ends={['average year', 'worst years']} lean={w ? <><span>How much each scenario counts</span><Weights w={w} /></> : 'Turning it up gives the Bull scenario more say'} onChange={(v) => setModel({ ...model, dial: v })} />
        <Slider label="Avoid locking in before a fall" tip={TIPS.regret} value={model.regret} fmt={(v) => v.toFixed(2)}
          ends={['ignore', 'strongly avoid']} lean="Turning it up gives the Bear scenario more say" onChange={(v) => setModel({ ...model, regret: v })} />
        <div className="ms-slider">
          <div className="row"><span>Stay between Bear and Bull plans<Tip text={TIPS.band} /></span><b>{model.band ? 'On' : 'Off'}</b></div>
          <button className={`ms-toggle${model.band ? ' on' : ''}`} role="switch" aria-checked={model.band} aria-label="Stay between the Bear and Bull plans"
            onClick={() => setModel({ ...model, band: !model.band })}><span /></button>
          <div className="ms-lean">Off by default</div>
        </div>
      </div>
      <div className="ms-assume">
        Fixed assumptions: the four scenarios start equally likely · a “bad year” is the average of the worst 1 in 20 · every month gets at least {pct(s.min_new)} new · never above {pct(s.max_coverage_effective)} covered (fuel use can miss by ±{pct(s.volume_range)})
      </div>
    </section>
  )
}
