import { createContext, useContext, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

// True while the media query matches (re-renders when the window crosses it).
export function useMedia(query) {
  const [on, setOn] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const m = window.matchMedia(query), f = (e) => setOn(e.matches)
    m.addEventListener('change', f); setOn(m.matches)
    return () => m.removeEventListener('change', f)
  }, [query])
  return on
}

// The open page's "About this dashboard" message in the assistant provides a slot; the page's takeaway is drawn there.
export const GuideSlot = createContext(null)

export function Kpi({ label, value, foot, color, highlight }) {
  return (
    <div className={`kpi${highlight ? ' hl' : ''}`}>
      <div className="k-label">{color && <span className="swatch" style={{ background: color }} />}{label}</div>
      <div className="k-value">{value}</div>
      {foot && <div className="k-foot">{foot}</div>}
    </div>
  )
}

export function Card({ title, sub, right, children, style, className = '', onPick, picked, onExpand, expanded, onSpot, spotlit }) {
  // onPick: clicking the card tells the assistant which chart the user means (it shows questions about it).
  // A ⋯ menu on the title row (like Power BI's "More options") with the view's display modes:
  //   Full screen (onExpand): the view takes the whole page body; Spotlight (onSpot): the view is raised in place
  //   and the rest of the dashboard dims but stays readable. Esc leaves either mode.
  const [menu, setMenu] = useState(false)
  useEffect(() => {
    if (!menu) return
    const close = () => setMenu(false)
    window.addEventListener('click', close)
    return () => window.removeEventListener('click', close)
  }, [menu])
  const item = (label, act) => <button role="menuitem" onClick={(e) => { e.stopPropagation(); setMenu(false); act() }}>{label}</button>
  const more = (onExpand || onSpot) && (
    <div className="more">
      <button className={`expand${expanded || spotlit ? ' on' : ''}`} aria-haspopup="menu" aria-expanded={menu} title="More options"
        onClick={(e) => { e.stopPropagation(); setMenu(!menu) }}>⋯</button>
      {menu && (
        <div className="more-menu" role="menu" onClick={(e) => e.stopPropagation()}>
          {onExpand && item(expanded ? '⤡  Exit full screen' : '⤢  Full screen', onExpand)}
          {onSpot && !expanded && item(spotlit ? '◎  Turn spotlight off' : '◎  Spotlight', onSpot)}
        </div>
      )}
    </div>
  )
  const spot = null, expand = more
  return (
    <div className={`card ${className}${onPick ? ' pickable' : ''}${picked ? ' picked' : ''}${expanded ? ' expanded' : ''}${spotlit ? ' spotlit' : ''}`} style={style} onClick={onPick}>
      {(title || right || expand || spot) && (
        // Title and controls share the first row; the subtitle runs full width under them.
        // On short windows the subtitle collapses into the ⓘ next to the title (same text on hover).
        <div className="card-head">
          <h3>{title}{typeof sub === 'string' && <span className="sub-tip"><Tip text={sub} /></span>}</h3>
          {(right || expand || spot) && <div className="card-tools">{right}{spot}{expand}</div>}
        </div>
      )}
      {sub && <div className="sub card-sub">{sub}</div>}
      {children}
    </div>
  )
}

// Items with `onClick` are filter buttons (click a series to filter every view on the page to it);
// `dim` greys out a series the current filter leaves out.
export function Legend({ items }) {
  return (
    <div className="legend">
      {items.map((it) => {
        const body = <><i className={`${it.box ? 'box' : ''} ${it.dash ? 'dash' : ''}`} style={{ background: it.color, color: it.color }} />{it.label}</>
        return it.onClick
          ? <button key={it.label} className={`lg-btn${it.on ? ' on' : ''}${it.dim ? ' dim' : ''}`} aria-pressed={!!it.on}
              onClick={(e) => { e.stopPropagation(); it.onClick() }} title={it.title || 'Click to filter the page to this; click more to compare'}>{body}</button>
          : <span key={it.label} className={it.dim ? 'dim' : undefined}>{body}</span>
      })}
    </div>
  )
}

export function Chips({ options, value, onChange }) {
  return (
    <div className="chips">
      {options.map((o) => (
        <button key={o.value} className={`chip${o.value === value ? ' on' : ''}`} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  )
}

// The page's takeaway follows its filters. It lives in the assistant's "About this dashboard" message for the page;
// only when the assistant is hidden (narrow windows) does it fall back to a bar under the page.
export function Takeaway({ children, next, onNext, label }) {
  const slot = useContext(GuideSlot)
  // Phones, tablets and projector widths (≤1599px): the assistant is a drawer that opens on demand, so the takeaway stays on the page.
  const narrow = useMedia('(max-width: 1599px)')
  const btn = (next || label) && <button className="next" onClick={onNext}>{label || `Next: ${next} →`}</button>
  if (slot && !narrow) return createPortal(<><div className="g-take-text">{children}</div>{btn}</>, slot)
  // While the chat is showing, the takeaway waits for the page's explanation to arrive there (no flash of the bar).
  if (!narrow) return null
  return (
    <div className="takeaway">
      <div>{children}</div>
      {btn}
    </div>
  )
}

export function SectionHead({ section, total, lede, tag, right, keepLede }) {
  return (
    <div className="head">
      <div className="head-left">
        <span className="bullet ink">{section.num}</span>
        <div>
          <div className="eyebrow">Section {section.num} of {String(total).padStart(2, '0')} · {section.era}</div>
          <h1>{section.title}{tag}</h1>
          <p className={keepLede ? 'lede keep' : 'lede'}>{lede}</p>
        </div>
      </div>
      {right}
    </div>
  )
}

export function Tabs({ options, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={o.value === value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  )
}

// One labeled horizontal bar, scaled against `max`. Bars start at $0.
export function HBar({ label, value, right, color, max, strong }) {
  return (
    <div className="hbar">
      <div className="row"><span>{label}</span><b style={strong ? { color } : undefined}>{right}</b></div>
      <div className="track"><div style={{ width: `${Math.max(0, Math.min(1, value / max)) * 100}%`, background: color }} /></div>
    </div>
  )
}

// A small ⓘ that explains a term on hover or keyboard focus.
export function Tip({ text }) {
  return <span className="tip" tabIndex={0} role="note" aria-label={text} data-tip={text}>i</span>
}
