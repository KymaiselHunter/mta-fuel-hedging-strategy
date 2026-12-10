import { POLICY, SCENARIO } from '../theme'
import { SCEN_KEY, stops, stopIndex, fmtM } from '../riskModel'
import { pct } from '../format'
import { Tip } from './ui'

// The one "Your model" panel for the risk-aware pages (Decision, Plan, Scenarios, Backtest). It is rendered
// in the same place on every one of them and its state lives in App, so moving between pages keeps the same
// plan. One slider: where to land between the Bear plan (fear of a fall, least locked in) and the Bull plan
// (fear of a spike, the 95% maximum). Every stop is a plan the notebook already solved (risk_model.dial_grid);
// the slider only picks one. "Balanced" is the stop whose worst overpay over the four scenarios is smallest.
const TIP = 'Nobody knows whether Bear or Bull is coming. Left: lock in little, so a fall costs almost nothing but a spike costs a lot. Right: lock in the maximum, so a spike costs nothing but a fall costs more. Each stop is a plan the notebook solved; “Balanced” is the one whose worst mistake is smallest.'
const col = (n) => SCENARIO[SCEN_KEY[n]].color

export default function ModelStrip({ rm, model, setModel }) {
  const s = rm.settings
  const list = stops(rm)
  const i = stopIndex(list, model)
  const st = list[i]
  const bal = list.find((x) => x.balanced)
  const set = (k) => setModel({ ...model, dial: list[k].dial, regret: list[k].regret, band: false })
  const at = (k) => `${(k / (list.length - 1)) * 100}%`
  return (
    <section className="model-strip" aria-label="Your model settings">
      <div className="ms-head">
        <b>Your model</b>
        <span className="ms-pill">Same plan on Decision · Plan · Scenarios · Backtest</span>
      </div>
      <div className="ms-one">
        <div className="ms-slider">
          <div className="row"><span>Where to land between the Bear plan and the Bull plan<Tip text={TIP} /></span><b>{pct(st.coverage)} locked in</b></div>
          <div className="ms-track">
            <input type="range" min={0} max={list.length - 1} step={1} value={i} onChange={(e) => set(+e.target.value)} aria-label="Where to land between the Bear plan and the Bull plan" style={{ accentColor: POLICY.risk.color }} />
            <button className={`ms-bal${st.balanced ? ' on' : ''}`} style={{ left: at(bal.i) }} onClick={() => set(bal.i)} title={`Balanced: smallest worst mistake (${fmtM(bal.worst)})`}>Balanced</button>
          </div>
          <div className="ends"><span>← fear of a fall · {pct(list[0].coverage)}</span><span>fear of a spike · {pct(list.at(-1).coverage)} →</span></div>
        </div>
        <div className="ms-over" title="Average extra cost against the best plan for that scenario, if you had known it was coming">
          <div className="ms-over-h">If this scenario happens, you overpay</div>
          {['Bear', 'Bull', 'Flat'].map((n) => (
            <div key={n} className={`ms-over-r${n === st.worstOf ? ' worst' : ''}`}>
              <span style={{ color: col(n) }}>{n}</span>
              <i><em style={{ width: `${(st.by[n] / Math.max(list[0].worst, list.at(-1).worst)) * 100}%`, background: col(n) }} /></i>
              <b>{fmtM(st.by[n])}</b>
            </div>
          ))}
        </div>
      </div>
      <div className="ms-assume">
        Fixed assumptions: the four scenarios start equally likely · a “bad year” is the average of the worst 1 in 20 · every month gets at least {pct(s.min_new)} new · never above {pct(s.max_coverage_effective)} covered (fuel use can miss by ±{pct(s.volume_range)})
      </div>
    </section>
  )
}
