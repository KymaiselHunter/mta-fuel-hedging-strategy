import { SECTIONS } from '../sections'

// Station positions along the track (percent), grouped by era.
const POS = [4, 14, 24, 34, 44, 54, 64, 74, 84, 95]
const ERAS = [
  { label: 'DATA', at: 4 },
  { label: 'PAST · HINDSIGHT', at: 19 },
  { label: 'PRESENT', at: 34 },
  { label: 'TWO TRACKS · VERDICT', at: 54 },
  { label: 'RISK-AWARE MODEL', at: 84.5, verdict: true },
]
const TICKS = [9, 29, 39, 69]
const MODES = [
  { value: 'auto', label: 'Auto', icon: '◐' },
  { value: 'light', label: 'Light', icon: '☀' },
  { value: 'dark', label: 'Dark', icon: '☾' },
]

export function ThemeToggle({ value, onChange }) {
  return (
    <div className="theme-toggle" role="radiogroup" aria-label="Color theme">
      {MODES.map((m) => (
        <button key={m.value} role="radio" aria-checked={value === m.value} className={value === m.value ? 'on' : ''}
          title={m.value === 'auto' ? 'Follow the system setting' : `${m.label} mode`} onClick={() => onChange(m.value)}>
          <span className="ico">{m.icon}</span>{m.label}
        </button>
      ))}
    </div>
  )
}

export default function Nav({ active, onGo, latestReport, theme, onTheme }) {
  return (
    <header className="nav">
      <div className="brand">
        <span className="bullet yellow">FH</span>
        <div><b>Fuel Hedging Lab</b><span>MTA diesel fuel hedging</span></div>
      </div>
      <nav className="track" aria-label="Story timeline">
        <div className="rail" />
        <div className="rail-done" style={{ width: `${POS[active]}%` }} />
        {ERAS.map((e) => <div key={e.label} className={`era${e.verdict ? ' verdict' : ''}`} style={{ left: `${e.at}%` }}>{e.label}</div>)}
        {TICKS.map((t) => <div key={t} className="era-tick" style={{ left: `${t}%` }} />)}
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
      <div className="nav-right">
        <ThemeToggle value={theme} onChange={onTheme} />
        <div className="snapshot" title="All numbers come from the notebook run that started this app">
          <span className="live" /> Data frozen at the {latestReport} report
        </div>
      </div>
    </header>
  )
}
