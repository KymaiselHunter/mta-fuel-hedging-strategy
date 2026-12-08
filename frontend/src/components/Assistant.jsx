import { useEffect, useRef, useState } from 'react'
import { SECTIONS } from '../sections'

// Suggested questions per page. The assistant always knows which page is open
// and keeps one conversation for the whole session.
const SUGGEST = {
  explore: ['What am I looking at on this page?', 'Why does March 2026 jump so much?', 'What does "coverage" mean?'],
  hindsight: ['Why is the optimum always 0% or 100%?', 'Could MTA have actually saved $0.47/gal?', 'How does constant 50% compare?'],
  exposure: ['How exposed is MTA for 2027?', 'Can the model change these positions?', 'Why does coverage fall after 2027?'],
  futures: ['What is a futures curve?', 'Why these four scenarios?', 'Why do we need a risk-aware model?'],
  risk: ['Explain CVaR simply', 'What does λ do?', 'Why add hedges for summer months?'],
}

export default function Assistant({ section, history, setHistory }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const bodyRef = useRef(null)

  useEffect(() => { bodyRef.current?.scrollTo(0, bodyRef.current.scrollHeight) }, [history, busy, section.id])

  const earlier = history.filter((m) => m.role === 'user' && m.page !== section.id).length

  async function ask(q) {
    const question = q.trim()
    if (!question || busy) return
    const next = [...history, { role: 'user', content: question, page: section.id }]
    setHistory(next)
    setText('')
    setBusy(true)
    try {
      const res = await fetch('/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ page: section.id, messages: next.filter((m) => !m.offline).map(({ role, content }) => ({ role, content })) }),
      })
      const data = await res.json()
      setHistory([...next, { role: 'assistant', content: data.reply, page: section.id, offline: !!data.offline }])
    } catch {
      setHistory([...next, { role: 'assistant', content: 'The app server is not reachable. Rerun the notebook\'s dashboard cell.', page: section.id, offline: true }])
    } finally {
      setBusy(false)
    }
  }

  // Show page-change dividers so the thread reads like a journey through the story.
  const items = []
  let lastPage = null
  history.forEach((m, i) => {
    if (m.page !== lastPage) { items.push(<div key={`d${i}`} className="divider">{(() => { const sec = SECTIONS.find((x) => x.id === m.page); return `${sec.num} ${sec.name}` })()}</div>); lastPage = m.page }
    items.push(<div key={i} className={m.role === 'user' ? 'msg-user' : `msg-bot${m.offline ? ' offline' : ''}`}>{m.content}</div>)
  })

  return (
    <aside className="chat" aria-label="Hedging assistant">
      <div className="chat-head">
        <div className="chat-title">
          <span className="bullet yellow">AI</span>
          <div><b>Hedging assistant</b><span>Follows you through every section</span></div>
        </div>
        <div className="ctx"><span className="bullet ink">{section.num}</span>Viewing: {section.title}</div>
      </div>
      <div className="chat-body" ref={bodyRef}>
        {earlier > 0 && <div className="typing">Earlier this session: {earlier} question{earlier > 1 ? 's' : ''} on other pages. The assistant remembers them.</div>}
        {history.length === 0 && <div className="msg-bot">Hi. Ask me about anything on this page. I can see which section you're on and I'll keep track of our conversation as you move along the timeline.</div>}
        {items}
        {busy && <div className="typing">Thinking…</div>}
        <div className="sugs">
          {SUGGEST[section.id].map((s) => <button key={s} className="chip" onClick={() => ask(s)}>{s}</button>)}
        </div>
      </div>
      <div className="chat-foot">
        <form className="input" onSubmit={(e) => { e.preventDefault(); ask(text) }}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={`Ask about ${section.title.toLowerCase()}…`} />
          <button className="send" disabled={busy || !text.trim()} aria-label="Send">↑</button>
        </form>
        <div className="disclaimer">Uses only numbers from this notebook run. Sections 04–05 are illustrative until the scenario model is built.</div>
      </div>
    </aside>
  )
}
