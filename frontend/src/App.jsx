import { useEffect, useRef, useState } from 'react'
import { loadPayload } from './api'
import Nav from './components/Nav'
import Assistant from './components/Assistant'
import { SECTIONS } from './sections'
import { monthLong } from './format'
import { applyTheme } from './theme'
import Explore from './sections/Explore'
import Optimization from './sections/Optimization'
import Result from './sections/Result'
import Market from './sections/Market'
import { TrackA, TrackB } from './sections/Tracks'
import Verdict from './sections/Verdict'
import Models from './sections/Models'
import Scoreboard from './sections/Scoreboard'
import Overview from './sections/Overview'
import RiskOpt from './sections/RiskOpt'
import RiskSetup from './sections/RiskSetup'
import RiskResult from './sections/RiskResult'
import HeadToHead from './sections/HeadToHead'
import Recommend from './sections/Recommend'
import ModelStrip from './components/ModelStrip'
import { GuideSlot } from './components/ui'
import { defaultModel, marginAt, signPct } from './riskModel'
import { loadPref, savePref, notebookPref, prefLabel, prefTech } from './riskPrefs'

const VIEWS = { overview: Overview, explore: Explore, optimization: Optimization, result: Result, market: Market, risksetup: RiskSetup, riskopt: RiskOpt, riskresult: RiskResult, compare: HeadToHead, recommend: Recommend, models: Models, scoreboard: Scoreboard, trackA: TrackA, trackB: TrackB, verdict: Verdict }
const THEME_KEY = 'fh-theme'
const CHAT_KEY = 'fh-chat' // the conversation survives a reload of this tab (sessionStorage), not a new tab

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
  const [history, setHistory] = useState(() => {
    // A reload in the middle of a typing indicator shows that message straight away.
    try { return (JSON.parse(sessionStorage.getItem(CHAT_KEY)) || []).map((m) => (m.typing ? { ...m, typing: false } : m)) } catch { return [] }
  })
  useEffect(() => { sessionStorage.setItem(CHAT_KEY, JSON.stringify(history)) }, [history])
  // Where the open page draws its live takeaway: inside its latest "About this dashboard" message in the chat.
  const [guideSlot, setGuideSlot] = useState(null)
  const [context, setContext] = useState(null) // e.g. the month picked on 02, shown to the assistant
  const [theme, mode, setTheme] = useTheme()
  // Risk-aware model settings, shared by the Decision page (and the Track B chart).
  const [model, setModel] = useState(null)
  // Risk preference (λ) and regret preference picked on 07 Risk model, carried to 08 Risk result and back.
  // Kept for this tab (sessionStorage) so moving between pages or reloading never silently resets it.
  const [pref, setPrefState] = useState(null)
  // Two methods, hedge rule and period handed from 10 Scoreboard ("Compare methods") to 11 Head-to-head.
  const [compare, setCompare] = useState(null)
  const setPref = (p) => setPrefState((cur) => { const next = typeof p === 'function' ? p(cur) : p; savePref(sessionStorage, next); return loadPref(sessionStorage) })
  // ≤1599px (phones, tablets, projectors): the assistant is a sheet/drawer opened from the floating button.
  const [chatOpen, setChatOpen] = useState(false)
  useEffect(() => {
    document.documentElement.classList.toggle('chat-sheet-open', chatOpen)
    if (!chatOpen) return
    const onKey = (e) => { if (e.key === 'Escape') setChatOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [chatOpen])

  useEffect(() => {
    loadPayload()
      .then((p) => { setPayload(p); if (p.risk_model) { setModel(defaultModel(p.risk_model)); setPrefState(loadPref(sessionStorage, notebookPref(p.risk_model))) } }).catch(() => setError('Could not load results. Run the notebook (Run All) and open the link it prints.'))
  }, [])

  // Follow the address bar too (back/forward, or a typed #section).
  useEffect(() => {
    const onHash = () => { const i = SECTIONS.findIndex((s) => `#${s.id}` === window.location.hash); if (i >= 0) { setActive(i); setContext(null) } }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = (i) => { setActive(i); setContext(null); setChatOpen(false); window.location.hash = SECTIONS[i].id; window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const section = SECTIONS[active]
  const openCompare = (c) => { setCompare({ ...c, at: Date.now() }); go(SECTIONS.findIndex((s) => s.id === 'compare')) }
  // The story runs left to right: a page slides in from the right going forward and from the left going back
  // (styles.css; prefers-reduced-motion switches instantly). Between Plan, Scenarios and Backtest the
  // "Your model" strip stays still, so the shared model reads as the same thing on all three.
  const prev = useRef(active)
  const [move, setMove] = useState({ dir: '', keepStrip: false })
  if (prev.current !== active) {
    setMove({ dir: active > prev.current ? 'fwd' : 'back', keepStrip: !!(SECTIONS[prev.current].model && section.model) })
    prev.current = active
  }
  const View = VIEWS[section.id]

  return (
    <>
      <Nav active={active} onGo={go} latestReport={payload ? monthLong(payload.meta.latest_report) : '…'} theme={theme} onTheme={setTheme} />
      <div className="shell">
        <main key={section.id} className={`main${move.dir ? ` slide-${move.dir}` : ''}${move.keepStrip ? ' keep-strip' : ''}`}>
          {error && <div className="loading">{error}</div>}
          {!error && !payload && <div className="loading">Loading the notebook's results…</div>}
          {payload && (
            <GuideSlot.Provider value={guideSlot}><View data={payload} section={section} total={SECTIONS.length} setContext={setContext} model={model} setModel={setModel} pref={pref} setPref={setPref} compare={compare} openCompare={openCompare}
              strip={section.model && model ? <ModelStrip rm={payload.risk_model} model={model} setModel={setModel} /> : null}
              next={SECTIONS[active + 1]?.name} onNext={() => go(active + 1)} onRestart={() => go(0)} onGo={go} /></GuideSlot.Provider>
          )}
        </main>
        <Assistant section={section} context={pref && (section.id === 'riskresult' || section.id === 'riskopt') ? { ...(context || {}), label: [context?.label, `selected plan: ${prefLabel(pref)} (${prefTech(pref)})`].filter(Boolean).join(' · ') } : section.model && model ? { ...(context || {}), label: [context?.label, (() => { const g = marginAt(payload.risk_model, model); return `plan: 50% + ${signPct(g.margin)} margin = ${Math.round(g.total * 100)}% locked in` })()].filter(Boolean).join(' · ') } : context} history={history} setHistory={setHistory} data={payload} slotRef={setGuideSlot} open={chatOpen} onClose={() => setChatOpen(false)} />
        <button className="chat-fab" onClick={() => setChatOpen(true)} aria-label="Open the hedging assistant"><span className="bullet yellow">AI</span>Ask</button>
      </div>
    </>
  )
}
