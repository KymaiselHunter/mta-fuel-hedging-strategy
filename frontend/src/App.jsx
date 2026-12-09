import { useEffect, useState } from 'react'
import Nav from './components/Nav'
import Assistant from './components/Assistant'
import { SECTIONS } from './sections'
import { monthLong } from './format'
import { applyTheme } from './theme'
import Explore from './sections/Explore'
import Optimization from './sections/Optimization'
import Result from './sections/Result'
import Market from './sections/Market'
import Plan from './sections/Plan'
import Scenarios from './sections/Scenarios'
import Backtest from './sections/Backtest'
import Wip from './components/Wip'
import { WIP } from './wip'
import ModelStrip from './components/ModelStrip'
import { defaultModel } from './riskModel'

const VIEWS = { explore: Explore, optimization: Optimization, result: Result, market: Market, plan: Plan, scenarios: Scenarios, backtest: Backtest }
const THEME_KEY = 'fh-theme'

// Auto follows the operating system; Light and Dark override it (remembered in this browser).
function useTheme() {
  const [choice, setChoice] = useState(() => localStorage.getItem(THEME_KEY) || 'auto')
  const query = window.matchMedia('(prefers-color-scheme: dark)')
  const [systemDark, setSystemDark] = useState(query.matches)
  useEffect(() => {
    const onChange = (e) => setSystemDark(e.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])
  const mode = choice === 'auto' ? (systemDark ? 'dark' : 'light') : choice
  applyTheme(mode) // before children render, so charts read this mode's colors
  useEffect(() => { document.documentElement.dataset.theme = mode }, [mode])
  const set = (v) => { localStorage.setItem(THEME_KEY, v); setChoice(v) }
  return [choice, mode, set]
}

export default function App() {
  const [payload, setPayload] = useState(null)
  const [error, setError] = useState(null)
  const [active, setActive] = useState(() => Math.max(0, SECTIONS.findIndex((s) => `#${s.id}` === window.location.hash)))
  const [history, setHistory] = useState([])
  const [context, setContext] = useState(null) // e.g. the month picked on 02, shown to the assistant
  const [theme, mode, setTheme] = useTheme()
  // Risk-aware model settings, shared by 05 Plan, 06 Scenarios and 07 Backtest.
  const [model, setModel] = useState(null)

  useEffect(() => {
    fetch('/api/payload').then((r) => { if (!r.ok) throw new Error(r.status); return r.json() })
      .then((p) => { setPayload(p); if (p.risk_model) setModel(defaultModel(p.risk_model)) }).catch(() => setError('Could not load results. Run the notebook (Run All) and open the link it prints.'))
  }, [])

  // Follow the address bar too (back/forward, or a typed #section).
  useEffect(() => {
    const onHash = () => { const i = SECTIONS.findIndex((s) => `#${s.id}` === window.location.hash); if (i >= 0) { setActive(i); setContext(null) } }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = (i) => { setActive(i); setContext(null); window.location.hash = SECTIONS[i].id; window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const section = SECTIONS[active]
  const View = WIP[section.id] ? Wip : VIEWS[section.id] // preview build: unfinished stations show a placeholder (wip.js)

  return (
    <>
      <Nav active={active} onGo={go} latestReport={payload ? monthLong(payload.meta.latest_report) : '…'} theme={theme} onTheme={setTheme} />
      <div className="shell">
        <main className="main">
          {error && <div className="loading">{error}</div>}
          {!error && !payload && <div className="loading">Loading the notebook's results…</div>}
          {payload && (
            <View data={payload} section={section} total={SECTIONS.length} setContext={setContext} model={model}
              strip={section.model && model && !WIP[section.id] ? <ModelStrip rm={payload.risk_model} model={model} setModel={setModel} /> : null}
              next={SECTIONS[active + 1]?.name} onNext={() => go(active + 1)} onRestart={() => go(0)} />
          )}
        </main>
        <Assistant section={section} context={section.model && model ? { ...(context || {}), label: [context?.label, `dial ${model.dial.toFixed(2)} · regret ${model.regret.toFixed(2)}${model.band ? ' · band on' : ''}`].filter(Boolean).join(' · ') } : context} history={history} setHistory={setHistory} />
      </div>
    </>
  )
}
