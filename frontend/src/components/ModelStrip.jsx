import { SCENARIO, POLICY } from '../theme'
import { pct } from '../format'
import { Tip } from './ui'
import { SCEN, SCEN_KEY } from '../riskModel'

// The one "Your model" panel for 05 Plan, 06 Scenarios and 07 Backtest. It is rendered in the
// same place on all three pages (right under the page title) and its state lives in App, so
// moving between stations keeps the same settings. Risk dial, regret dial and the bear-bull band
// are live (every combination is precomputed by the notebook); the rest are the notebook's
// Part 5 settings and are shown locked.
function Slider({ label, value, min, max, step, fmt, ends, onChange, locked, isNew }) {
  return (
    <div className={`ms-slider${locked ? ' locked' : ''}`} title={locked ? 'Set in the notebook (Part 5 settings), then Run All' : undefined}>
      <div className="row">
        <span>{label}{isNew && <em className="new">NEW</em>}{locked && <span className="lock">notebook</span>}</span>
        <b>{fmt(value)}</b>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} disabled={locked}
        onChange={(e) => onChange?.(+e.target.value)} aria-label={label} style={{ accentColor: POLICY.risk.color }} />
      <div className="ends"><span>{ends[0]}</span><span>{ends[1]}</span></div>
    </div>
  )
}

export default function ModelStrip({ rm, model, setModel }) {
  const s = rm.settings
  const cap = s.cvar_cap
  return (
    <section className="model-strip" aria-label="Your model settings">
      <div className="ms-head">
        <b>Your model<Tip text="Regret, min new hedge and fuel volume are the over-hedging cost: they keep months off 100%. Settings marked notebook change in Part 5, then Run All." /></b>
        <span className="ms-pill">Same panel on 05 Plan · 06 Scenarios · 07 Backtest</span>
        <span className="ms-note">Regret, min new hedge and fuel volume keep months off 100%</span>
      </div>
      <div className="ms-row">
        <Slider label="Risk dial" value={model.dial} min={0} max={1} step={0.25} fmt={(v) => v.toFixed(2)} ends={['0 · average bill', '1 · bad years']}
          onChange={(v) => setModel({ ...model, dial: v })} />
        <Slider label="Regret dial" isNew value={model.regret} min={0} max={1} step={0.25} fmt={(v) => v.toFixed(2)} ends={['0 · ignore', '1 · avoid big bets']}
          onChange={(v) => setModel({ ...model, regret: v })} />
        <Slider label="CVaR level α" locked value={s.cvar_level} min={0.8} max={0.99} step={0.01} fmt={(v) => pct(v)} ends={['80%', '99%']} />
        <div className="ms-slider">
          <div className="row"><span>Bear–bull band</span><b>{model.band ? 'On' : 'Off'}</b></div>
          <button className={`ms-toggle${model.band ? ' on' : ''}`} role="switch" aria-checked={model.band} aria-label="Bear-bull band"
            onClick={() => setModel({ ...model, band: !model.band })}><span /></button>
          <div className="ends"><span>new hedges stay between the bear-only and bull-only plans</span></div>
        </div>
        <div className="ms-slider locked" title="Scenario weights: set in the notebook (SCENARIO_WEIGHTS), then Run All">
          <div className="row"><span>Your view<span className="lock">notebook</span></span></div>
          <div className="weights">
            {SCEN.map((n) => <div key={n} style={{ width: pct(s.weights[n]), background: SCENARIO[SCEN_KEY[n]].color }} title={n}>{pct(s.weights[n])}</div>)}
          </div>
          <div className="ends"><span>Futures · Bear · Bull · Stagflation</span></div>
        </div>
      </div>
      {/* Shorter windows: the notebook-locked settings as one line of read-only values instead of sliders */}
      <div className="ms-locked" title="Set in the notebook (Part 5 settings), then Run All">
        <span className="lock">notebook</span>
        <span>Min new hedge <b>{pct(s.min_new)}</b></span>
        <span>Max coverage <b>{pct(s.max_coverage)}</b></span>
        <span>Fuel volume range <b>±{pct(s.volume_range)}</b></span>
        <span>Bad-year cap <b>{cap ? `$${(cap / 1e6).toFixed(0)}M` : 'None'}</b></span>
        <span>Ceiling <b>{pct(s.max_coverage_effective)}</b></span>
      </div>
      <div className="ms-row ms-locked-sliders">
        <Slider label="Min new hedge" isNew locked value={s.min_new} min={0} max={0.2} step={0.01} fmt={(v) => pct(v)} ends={['0%', '20% of the month']} />
        <Slider label="Max coverage" locked value={s.max_coverage} min={0.5} max={1} step={0.05} fmt={(v) => pct(v)} ends={['50%', '100%']} />
        <Slider label="Fuel volume range" isNew locked value={s.volume_range} min={0} max={0.2} step={0.01} fmt={(v) => `±${pct(v)}`} ends={['0%', '±20%']} />
        <Slider label="Bad-year cap" locked value={cap ? cap / 1e6 : 350} min={200} max={350} step={10} fmt={() => (cap ? `$${(cap / 1e6).toFixed(0)}M` : 'None')} ends={['$200M', '$350M']} />
        <p className="ms-explain">Ceiling {pct(s.max_coverage_effective)} = max coverage less the fuel volume range. “notebook” settings change in Part 5, then Run All.</p>
      </div>
    </section>
  )
}
