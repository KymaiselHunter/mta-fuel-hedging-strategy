import { LAMBDAS, REGRETS, lambdaOpt, regretOpt } from '../riskPrefs'
import { Tip } from './ui'
import { usd } from '../format'

// The two business preferences the decision-maker sets (purple cells on the model sheet).
// Big segmented buttons, not a hidden slider: the class should see at once that these are inputs they can change.
export function Seg({ options, value, onChange, name, compact = false }) {
  return (
    <div className={`seg${compact ? ' compact' : ''}`} role="radiogroup" aria-label={name}>
      {options.map((o) => (
        <button key={o.value} role="radio" aria-checked={o.value === value} className={o.value === value ? 'on' : ''}
          title={o.label} onClick={(e) => { e.stopPropagation(); onChange(o.value) }}>
          {compact ? <span className="seg-l">{name === 'Risk preference' ? `λ ${o.value}` : o.label}</span>
            : <><span className="seg-l">{o.label}</span><span className="seg-v">{name === 'Risk preference' ? `λ ${o.value}` : o.value.toFixed(2)}</span></>}
        </button>
      ))}
    </div>
  )
}

// The two preferences as two rows of buttons (page 08's header). Each is one of the 5 × 5 settings the notebook solved.
const TIP_L = 'Risk preference λ: how much weight the solver puts on the bad-year bill (the average of the worst 5% of the 2,000 futures) instead of the average bill. It is not the chance that diesel rises, and it does not change what counts as a bad year.'
const TIP_R = (F0) => `Regret preference: how strongly the solver avoids locking in so much fuel that a later price fall hurts. Example: lock in at ${usd(F0)} and diesel falls to $3.00, MTA pays ${usd(F0 - 3)}/gal more than if it had waited. A penalty that guides the solver, not a payment; it grows faster with every extra gallon locked in.`
const Ends = ({ l, r }) => <div className="seg-ends"><span>{l}</span><span>{r}</span></div>
// row: one compact row (page 07); otherwise two stacked rows (page 08's header).
export function PrefStrip({ pref, setPref, F0, row = false }) {
  return (
    <div className={`pref-strip ${row ? 'row' : 'head'}`}>
      <div className="ps-q"><div className="ps-l"><span className="cellchip c-pref">Risk preference λ<Tip text={TIP_L} /></span><b>{lambdaOpt(pref.dial).label}</b><span className="fine">average {Math.round((1 - pref.dial) * 100)}% · bad year {Math.round(pref.dial * 100)}%</span></div>
        <div className="ps-c"><Seg compact name="Risk preference" options={LAMBDAS} value={pref.dial} onChange={(v) => setPref({ ...pref, dial: v })} /><Ends l="Average cost" r="High-cost protection" /></div></div>
      <div className="ps-q"><div className="ps-l"><span className="cellchip c-pref">Regret preference<Tip text={TIP_R(F0)} /></span><b>{regretOpt(pref.regret).label}</b><span className="fine">a penalty, not a payment</span></div>
        <div className="ps-c"><Seg compact name="Regret preference" options={REGRETS} value={pref.regret} onChange={(v) => setPref({ ...pref, regret: v })} /><Ends l="Lock in freely" r="Avoid over-hedging" /></div></div>
    </div>
  )
}
