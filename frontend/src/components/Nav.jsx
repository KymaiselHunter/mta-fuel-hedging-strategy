import { useEffect, useRef } from 'react'
import { SECTIONS } from '../sections'

// Station positions along the track (percent), grouped by era.
const POS = [3.5, 11.7, 19.9, 28.1, 36.3, 44.5, 52.7, 60.9, 69.1, 77.3, 85.5, 93.7]
const ERAS = [
  { label: 'START · DATA', at: 7.6 },
  { label: 'PAST · HINDSIGHT', at: 24 },
  { label: 'TODAY', at: 36.3 },
  { label: 'RISK-AWARE', at: 52.7 },
  { label: 'PREDICTION', at: 69.1 },
  { label: 'DECISION MAKING', at: 85.5, verdict: true },
]
const TICKS = [15.8, 32.2, 40.4, 65, 73.2]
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
  // Phones: the timeline becomes a row of station chips that scrolls sideways; keep the open one in view.
  const strip = useRef(null)
  useEffect(() => {
    const row = strip.current, el = row?.children[active]
    if (row && el && row.scrollWidth > row.clientWidth) row.scrollTo({ left: el.offsetLeft - (row.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' })
  }, [active])
  return (
    <header className="nav">
      <div className="brand">
        <span className="bullet yellow">FH</span>
        <div><b>Fuel Hedging Lab</b><span>Decision making &amp; prediction</span></div>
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
              <span className="name">{s.nav || s.name}</span>
            </button>
          )
        })}
      </nav>
      <nav className="mnav" aria-label="Pages" ref={strip}>
        {SECTIONS.map((s, i) => (
          <button key={s.id} className={`mstation${i === active ? ' active' : i < active ? ' passed' : ''}`} onClick={() => onGo(i)}
            aria-current={i === active ? 'step' : undefined}><span className="mnum">{s.num}</span>{s.name}</button>
        ))}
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
