import { useEffect, useRef, useState } from 'react'
import { SECTIONS } from '../sections'
import { GuideBody } from '../guide'
import { PAGE, qText, preparedAnswer } from '../questions'

const SUMMARIZE = 'Summarize this dashboard'
const PLACEHOLDER = {
  explore: 'Ask about the data…', optimization: 'Ask about this month…', result: 'Ask about the result…', market: 'Ask about the market today…',
  plan: 'Ask about the plan…', scenarios: 'Ask about the scenarios…', backtest: 'Ask about the backtest…',
}

// Messages from the assistant "arrive": a typing indicator first, then the message fades in.
// Reduced motion: a short static "typing…" line and no fade.
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const TYPE_MS = { guide: 1300, answer: 900 }
let nextId = Date.now() // ids stay unique across reloads of this tab

// Pages whose "About this dashboard" message was already posted in this browser tab (kept with the chat itself,
// so a reload keeps both and a new tab starts fresh).
const SEEN_KEY = 'fh-guide-seen'
const readSeen = () => { try { return JSON.parse(sessionStorage.getItem(SEEN_KEY)) || [] } catch { return [] } }

export default function Assistant({ section, data, context, history, setHistory, slotRef, open, onClose }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const bodyRef = useRef(null)
  // Can the assistant reach an AI model (Claude or GPT: a key pasted here, or set up on the computer running the notebook)?
  // null = still checking. Without it, suggested questions get prepared answers and typing is off.
  const [ai, setAi] = useState(null)
  const [pasted, setPasted] = useState(false) // the working key was pasted here (not from the computer's own setup)
  const [model, setModel] = useState(null) // e.g. "Claude Sonnet 5.5", the model writing the answers
  const applyStatus = (s) => { setAi(!!s.ai); setPasted(!!s.pasted_key); setModel(s.model || null) }
  useEffect(() => {
    fetch('/api/status').then((r) => r.json()).then(applyStatus).catch(() => setAi(false))
  }, [])

  // API key box: a password field. The key goes only to the local notebook server (127.0.0.1), which keeps it in
  // memory for this run. The browser never stores it and the server never sends it back.
  const [keyOpen, setKeyOpen] = useState(false)
  const [keyMsg, setKeyMsg] = useState('')
  const keyRef = useRef(null)
  async function sendKey(e) {
    e.preventDefault()
    const key = keyRef.current?.value.trim()
    if (!key) return
    setKeyMsg('Checking…')
    try {
      const res = await fetch('/api/key', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }) })
      const s = await res.json()
      applyStatus(s)
      if (res.ok) { setKeyOpen(false); setKeyMsg('') } else setKeyMsg(s.error || 'That key was not accepted.')
    } catch { setKeyMsg('The app server is not reachable.') }
    if (keyRef.current) keyRef.current.value = '' // never kept in the page
  }
  async function clearKey() {
    try { applyStatus(await (await fetch('/api/key', { method: 'DELETE' })).json()) } catch { /* server gone */ }
  }

  // Add messages to the chat; the assistant's ones show "typing" first and are revealed after a moment.
  const [revealed, setRevealed] = useState(0) // bumps on each reveal, so the scroll follows
  function post(...msgs) {
    const out = msgs.map((m) => (m.role === 'user' ? m : { ...m, id: nextId++, typing: true }))
    setHistory((h) => [...h, ...out])
    out.filter((m) => m.typing).forEach((m) => {
      setTimeout(() => {
        setHistory((h) => h.map((x) => (x.id === m.id ? { ...x, typing: false } : x)))
        setRevealed((n) => n + 1)
      }, reduced() ? 350 : TYPE_MS[m.role === 'guide' ? 'guide' : 'answer'])
    })
  }

  // First visit to a page: post its explanation once. Later visits offer "Summarize this dashboard" instead.
  useEffect(() => {
    if (!data) return
    const seen = readSeen()
    if (seen.includes(section.id)) return
    sessionStorage.setItem(SEEN_KEY, JSON.stringify([...seen, section.id]))
    post({ role: 'guide', page: section.id })
  }, [section.id, !!data])

  // Follow the conversation; a newly posted page explanation is scrolled to its top so it reads from the start.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const body = bodyRef.current
      if (!body) return
      // (While it is still typing, follow the dots at the bottom instead.)
      const last = history.at(-1)
      const guide = last?.role === 'guide' && !last.typing && [...body.querySelectorAll('.msg-guide')].at(-1)
      if (guide) body.scrollTo(0, body.scrollTop + guide.getBoundingClientRect().top - body.getBoundingClientRect().top - 34)
      else body.scrollTo(0, body.scrollHeight)
    })
    return () => cancelAnimationFrame(id)
  }, [history.length, busy, section.id, !!data, revealed])
  // Picking a view (or clearing it) changes the questions: bring them into view.
  useEffect(() => {
    const body = bodyRef.current
    if (body && context?.view !== undefined) body.querySelector('.sugs')?.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' })
  }, [context?.view])

  const earlier = history.filter((m) => m.role === 'user' && m.page !== section.id).length
  // The page's takeaway is drawn in its latest explanation that has arrived (not one still typing).
  const lastGuide = history.findLastIndex((m) => m.role === 'guide' && m.page === section.id && !m.typing)
  const lastAnyGuide = history.findLastIndex((m) => m.role === 'guide' && m.page === section.id)
  const guideIsLast = lastAnyGuide >= 0 && lastAnyGuide === history.length - 1

  // One question at a time: the chat is locked while a reply is being typed or fetched.
  const pending = busy || history.some((m) => m.typing)

  function summarize() {
    post({ role: 'user', content: SUMMARIZE, page: section.id }, { role: 'guide', page: section.id })
  }

  async function ask(item) {
    const question = qText(item).trim()
    if (!question || pending) return
    if (question === SUMMARIZE) return summarize()
    const next = [...history, { role: 'user', content: question, page: section.id }]
    // No API key: suggested questions get the prepared answer (questions.js), built from this run's numbers.
    const prepared = () => {
      const a = preparedAnswer(item, data)
      return { role: 'assistant', page: section.id, prepared: true,
        content: a || 'There is no prepared answer for that one. Add an API key below to ask your own questions.' }
    }
    if (!ai) { post(next.at(-1), prepared()); return }
    setHistory(next)
    setText('')
    setBusy(true)
    // A fast reply still shows the "thinking" dots for a moment, so the answer visibly arrives.
    const started = Date.now()
    const beat = () => new Promise((r) => setTimeout(r, Math.max(0, (reduced() ? 350 : TYPE_MS.answer) - (Date.now() - started))))
    try {
      const res = await fetch('/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ page: section.id, context: [context?.view && `view: ${context.view}`, context?.label].filter(Boolean).join(' · '), messages: next.filter((m) => !m.offline && m.role !== 'guide').map(({ role, content }) => ({ role, content })) }),
      })
      const reply = await res.json()
      await beat()
      if (reply.ai === false) setAi(false)
      // The key stopped working mid-session: fall back to the prepared answer when there is one.
      setHistory((h) => [...h, reply.offline && preparedAnswer(item, data) ? prepared() : { role: 'assistant', content: reply.reply, page: section.id, offline: !!reply.offline }])
    } catch {
      await beat()
      setHistory((h) => [...h, preparedAnswer(item, data) ? prepared()
        : { role: 'assistant', content: 'The app server is not reachable. Rerun the notebook\'s dashboard cell.', page: section.id, offline: true }])
    } finally {
      setBusy(false)
    }
  }

  // Show page-change dividers so the thread reads like a journey through the story.
  const items = []
  let lastPage = null
  history.forEach((m, i) => {
    const sec = SECTIONS.find((x) => x.id === m.page)
    if (!sec) return
    if (m.page !== lastPage) { items.push(<div key={`d${i}`} className="divider">{`${sec.num} ${sec.name}`}</div>); lastPage = m.page }
    if (m.typing) {
      items.push(<div key={i} className="msg-typing" aria-label="The assistant is typing"><span /><span /><span /><em>Typing</em></div>)
    } else if (m.role === 'guide') {
      items.push(
        <div key={i} className="msg-guide">
          <div className="g-title"><span className="bullet ink">{sec.num}</span>About this dashboard · {sec.name}</div>
          <GuideBody page={m.page} data={data} slotRef={i === lastGuide ? slotRef : null} />
        </div>)
    } else {
      items.push(<div key={i} className={m.role === 'user' ? 'msg-user' : `msg-bot${m.offline ? ' offline' : ''}${m.prepared ? ' prepared' : ''}`}>
        {m.prepared && <span className="prep-tag">Prepared answer</span>}{m.content}</div>)
    }
  })

  const sugs = [...(guideIsLast ? [] : [SUMMARIZE]), ...(context?.suggest || PAGE[section.id])]

  return (
    <aside className={`chat${open ? ' open' : ''}`} aria-label="Hedging assistant">
      <div className="chat-head">
        <div className="chat-title">
          <span className="bullet yellow">AI</span>
          <div><b>Hedging assistant</b><span>Explains each dashboard and answers questions</span></div>
          {/* Phones and tablets: the assistant is a full-screen sheet; this closes it. */}
          <button className="chat-close" onClick={onClose} aria-label="Close the assistant">✕</button>
        </div>
      </div>
      <div className="chat-body" ref={bodyRef}>
        {earlier > 0 && <div className="typing">Earlier this session: {earlier} question{earlier > 1 ? 's' : ''} on other pages. The assistant remembers them.</div>}
        {items}
        {busy && <div className="msg-typing" aria-label="The assistant is thinking"><span /><span /><span /><em>Thinking</em></div>}
        {/* What the questions below are about: the dashboard, and (indented, like a reply) the view picked on it. */}
        <div className="ctx"><span className="bullet ink">{section.num}</span>Viewing: {section.title}{context?.label ? ` · ${context.label}` : ''}</div>
        {context?.view && (
          <div className="ctx-view"><span className="ctx-view-label">Selected view</span><b>{context.view}</b>
            {context.clearView && <button className="ctx-view-x" onClick={context.clearView} aria-label="Clear the selected view" title="Clear the selected view">✕</button>}
          </div>
        )}
        <div className={`sugs${context?.view ? ' from-view' : ''}`}>
          {sugs.map((s) => <button key={qText(s)} className={`chip${s === SUMMARIZE ? ' sum' : ''}`} disabled={pending} onClick={() => ask(s)}>{qText(s)}</button>)}
        </div>
      </div>
      <div className={`chat-foot${ai === false ? ' no-ai' : ''}`}>
        <form className="input" onSubmit={(e) => { e.preventDefault(); ask(text) }}>
          {/* Grows with the question (up to ~5 lines, then scrolls). Enter sends, Shift+Enter starts a new line. */}
          <textarea rows={1} value={text} disabled={ai === false} aria-label="Ask the assistant"
            placeholder={ai === false ? 'Custom questions disabled' : PLACEHOLDER[section.id]}
            onChange={(e) => { setText(e.target.value); e.target.style.height = 'auto'; e.target.style.height = `${e.target.scrollHeight}px` }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (!pending) { ask(text); e.target.style.height = 'auto' } } }} />
          <button className="send" disabled={pending || !ai || !text.trim()} aria-label="Send">↑</button>
        </form>
        {keyOpen ? (
          <form className="key-form" onSubmit={sendKey}>
            <input ref={keyRef} type="password" autoComplete="off" spellCheck={false} aria-label="API key" placeholder="Paste an Anthropic or OpenAI API key" autoFocus />
            <button className="key-use">Use key</button>
            <button type="button" className="key-cancel" onClick={() => { setKeyOpen(false); setKeyMsg('') }} aria-label="Cancel">✕</button>
            <div className="key-note">{keyMsg || 'Sent only to the notebook running on this computer and kept in its memory until it stops. Never saved or shown again.'}</div>
          </form>
        ) : (
          <div className="disclaimer">{ai === false
            ? <><b>Custom questions are disabled for now:</b> Kyle hasn’t hooked an API key up to the assistant yet. The suggested questions still work, answered from prepared text built from the notebook results. <button className="link" onClick={() => setKeyOpen(true)}>Use your own key</button></>
            : <>{model ? `Answers by ${model}, using` : 'Uses'} only numbers from this notebook run.{pasted && <> Using the key pasted here. <button className="link" onClick={clearKey}>Remove key</button></>}</>}</div>
        )}
      </div>
    </aside>
  )
}
