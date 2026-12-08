import { SECTIONS } from '../sections'

// Station positions along the track (percent), grouped by era.
const POS = [8, 28, 50, 72, 92]
const ERAS = [
  { label: 'PAST', at: 18 },
  { label: 'PRESENT', at: 50 },
  { label: 'FUTURE', at: 82 },
]

export default function Nav({ active, onGo, latestReport }) {
  return (
    <header className="nav">
      <div className="brand">
        <span className="bullet yellow">FH</span>
        <div><b>Fuel Hedging Lab</b><span>MTA diesel · BUSA 630</span></div>
      </div>
      <nav className="track" aria-label="Story timeline">
        <div className="rail" />
        <div className="rail-done" style={{ width: `${POS[active]}%` }} />
        {ERAS.map((e) => <div key={e.label} className="era" style={{ left: `${e.at}%` }}>{e.label}</div>)}
        <div className="era-tick" style={{ left: '39%' }} />
        <div className="era-tick" style={{ left: '61%' }} />
        {SECTIONS.map((s, i) => {
          const state = i === active ? 'active' : i < active ? 'passed' : ''
          return (
            <button key={s.id} className={`station ${state}`} style={{ left: `${POS[i]}%` }} onClick={() => onGo(i)}
              aria-current={i === active ? 'step' : undefined}>
              <span className="dot">{i === active ? s.num : ''}</span>
              <span className="name">{s.name}</span>
            </button>
          )
        })}
      </nav>
      <div className="snapshot" title="All numbers come from the notebook run that started this app">
        <span className="live" /> Data frozen at the {latestReport} report
      </div>
    </header>
  )
}
