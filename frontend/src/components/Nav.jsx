import { SECTIONS } from '../sections'

// Station positions along the track (percent), grouped by era.
const POS = [4, 15, 26, 37, 48, 59, 70, 81, 94]
const ERAS = [
  { label: 'DATA', at: 4 },
  { label: 'PAST · HINDSIGHT', at: 20.5 },
  { label: 'PRESENT', at: 37 },
  { label: 'TWO TRACKS · BACKTEST', at: 53.5 },
  { label: 'RISK-AWARE MODEL', at: 81, verdict: true },
]
const TICKS = [9.5, 31.5, 42.5, 64.5]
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
