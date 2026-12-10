import { useEffect, useState } from 'react'
import { monthLabel } from '../format'
import { VIEW } from '../questions'

// Dashboard filters, Tableau style. A page is a dashboard; each chart on it is a view.
// Two filter actions run across every view on a page:
//   1. a time range (drag across any monthly chart, or use the dropdowns) that every view uses, and
//   2. a selection (policies on 03 Result, "helped / cost" months on 01 Data) that every view filters or highlights.
// Reset clears both; double-clicking a monthly chart zooms every view back out.

// Page-wide month range over `keys` ('YYYY-MM', sorted). Indices into keys, so the year dropdown and
// From/To pickers stay in step with whatever a chart drag picked.
// `outside`: a drag may reach past the page's months (01 Data's 20-year chart). Every view then shows that exact
// window (`win`), empty where there is no hedge data; `from`/`to` keep only the months that exist inside it
// (from > to when none do).
export function useMonthRange(keys, { outside = false } = {}) {
  const last = keys.length - 1
  const [from, setFrom] = useState(0)
  const [to, setTo] = useState(last)
  const [win, setWin] = useState(null) // [lo, hi] 'YYYY-MM-DD' when the window reaches past the data
  const isAll = from === 0 && to === last && !win
  const set = (a, b, w = null) => { setFrom(a); setTo(b); setWin(w) }
  const reset = () => set(0, last)
  // Plotly relayout after a drag-zoom: keep the months whose bar/point (1st of the month) is inside the dragged span.
  // A double-click (autorange) zooms every view back out.
  const onRelayout = (ev) => {
    if (!ev) return
    if (ev['xaxis.autorange']) return reset()
    const a = ev['xaxis.range[0]'] ?? ev['xaxis.range']?.[0]
    const b = ev['xaxis.range[1]'] ?? ev['xaxis.range']?.[1]
    if (a == null || b == null) return
    const lo = String(a).slice(0, 10), hi = String(b).slice(0, 10)
    const inside = keys.map((k, i) => [`${k}-01`, i]).filter(([d]) => d >= lo && d <= hi).map(([, i]) => i)
    const past = outside && (lo < `${keys[0]}-01` || hi > `${keys[last]}-15`)
    if (past) return inside.length ? set(inside[0], inside.at(-1), [lo, hi]) : set(1, 0, [lo, hi])
    if (inside.length) return set(inside[0], inside.at(-1))
    // Narrow drag between two months: take the month nearest the middle (if it is inside the page's months at all).
    if (hi < `${keys[0]}-01` || lo > `${keys[last]}-01`) return
    const mid = (Date.parse(lo) + Date.parse(hi)) / 2
    let best = 0
    keys.forEach((k, i) => { if (Math.abs(Date.parse(`${k}-01`) - mid) < Math.abs(Date.parse(`${keys[best]}-01`) - mid)) best = i })
    set(best, best)
  }
  const winFirst = win?.[0].slice(0, 7), winLast = win?.[1].slice(0, 7)
  const label = win ? (winFirst === winLast ? monthLabel(winFirst) : `${monthLabel(winFirst)} – ${monthLabel(winLast)}`)
    : isAll ? `all ${keys.length} months` : from === to ? monthLabel(keys[from]) : `${monthLabel(keys[from])} – ${monthLabel(keys[to])}`
  const empty = from > to
  return {
    from, to, win, empty, set, setFrom: (i) => set(i, to), setTo: (i) => set(from, i), reset, isAll, onRelayout, label,
    first: win ? winFirst : keys[from], last: win ? winLast : keys[to],
    // x-axis range every monthly view should use: the dragged window, or (null) Plotly's own fit to the months shown.
    xrange: win,
  }
}

// Full screen and Spotlight for the views on a page (the ⋯ menu on each card). Esc leaves either.
// Spotlight marks the page's <main> so everything else on it dims (styles.css).
let downAt = null

export function useViewModes() {
  const [focus, setFocus] = useState(null)
  const [spot, setSpot] = useState(null)
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { setFocus(null); setSpot(null) } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => {
    const main = document.querySelector('.main')
    main?.classList.toggle('spotlighting', !!spot && !focus)
    return () => main?.classList.remove('spotlighting')
  }, [spot, focus])
  const props = (id, { expand = true } = {}) => ({
    ...(expand ? { onExpand: () => { setFocus(focus === id ? null : id); setSpot(null) }, expanded: focus === id } : {}),
    onSpot: () => setSpot(spot === id ? null : id), spotlit: spot === id && !focus,
  })
  const clear = () => { setFocus(null); setSpot(null) }
  return { focus, spot, props, clear, active: !!(focus || spot) }
}

// Year preset + exact From/To months, one compact row. MTA's fiscal year is the calendar year.
export function RangePicker({ keys, range }) {
  const { from, to, set, setFrom, setTo } = range
  const last = keys.length - 1
  const years = [...new Set(keys.map((k) => k.slice(0, 4)))]
  const span = (y) => [keys.findIndex((k) => k.startsWith(y)), last - [...keys].reverse().findIndex((k) => k.startsWith(y))]
  const presetValue = range.win ? '' : from === 0 && to === last ? 'all' : years.find((y) => { const [a, b] = span(y); return a === from && b === to }) || ''
  // A window reaching past the data is shown as text (the month pickers only list months that have data).
  if (range.win) {
    return (
      <div className="range">
        <select value="" onChange={(e) => e.target.value && preset(e.target.value)} aria-label="Year">
          <option value="all">All years</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
          <option value="">Custom</option>
        </select>
        <span className="pill win-pill">{range.label}{range.empty ? ' · no hedge data' : ''}</span>
      </div>
    )
  }
  const preset = (y) => (y === 'all' ? set(0, last) : set(...span(y)))
  const sel = (v, onPick, lo, hi, label) => (
    <select value={v} onChange={(e) => onPick(+e.target.value)} aria-label={label}>
      {keys.map((k, i) => <option key={k} value={i} disabled={i < lo || i > hi}>{monthLabel(k)}</option>)}
    </select>
  )
  return (
    <div className="range">
      <select value={presetValue} onChange={(e) => e.target.value && preset(e.target.value)} aria-label="Year">
        <option value="all">All years</option>
        {years.map((y) => <option key={y} value={y}>{y}</option>)}
        {presetValue === '' && <option value="">Custom</option>}
      </select>
      {sel(from, setFrom, 0, to, 'From month')}<span>to</span>{sel(to, setTo, from, last, 'To month')}
    </div>
  )
}

// A multi-select: an empty set means "everything". Toggling the last selected item clears the filter.
export function useSelection() {
  const [sel, setSel] = useState([])
  const toggle = (k) => setSel((s) => (s.includes(k) ? s.filter((v) => v !== k) : [...s, k]))
  const has = (k) => sel.length === 0 || sel.includes(k)
  return { sel, toggle, has, active: sel.length > 0, clear: () => setSel([]) }
}

// Toggle chips for the selection, each with its series color. Multi-select: click several to compare them.
export function SelectChips({ label, items, selection }) {
  return (
    <div className="xf-chips" role="group" aria-label={label}>
      <span className="xf-label">{label}</span>
      {items.map((it) => {
        const on = selection.sel.includes(it.key)
        const dim = selection.active && !on
        return (
          <button key={it.key} className={`xf-chip${on ? ' on' : ''}${dim ? ' dim' : ''}`} aria-pressed={on}
            style={{ '--c': it.color }} onClick={() => selection.toggle(it.key)}>
            <i />{it.label}
          </button>
        )
      })}
    </div>
  )
}

// The page's filter bar (sits in the page header, right side): time range + Reset on top, selection chips under it.
export function FilterBar({ keys, range, children, active, onReset, hint }) {
  // Esc also resets, like clearing a selection in Tableau.
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && active && !document.querySelector('.card.expanded, .main.spotlighting')) onReset() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  return (
    <div className="xf">
      <div className="xf-row">
        <RangePicker keys={keys} range={range} />
        <button className={`xf-reset${active ? ' live' : ''}`} onClick={onReset} disabled={!active} title="Show every month and every series again (Esc)">↺ Reset filters</button>
      </div>
      {children && <div className="xf-row">{children}</div>}
      {hint && <div className="xf-hint">{hint}</div>}
    </div>
  )
}

// Clicking a view picks it for the assistant, which then offers questions about that view.
// Clicking anywhere off the views (page background, header), Esc, or a second click on the picked view's
// title row un-picks it. Clicks in the assistant, the filter bar and the ⋯ menu keep the pick.
// keepCharts: the page's charts select months themselves (Data, Result), so a click on a chart never un-picks.
export function useViewPick(keepCharts = false) {
  const [pick, setPick] = useState(null)
  // A drag (zooming a chart, selecting text) is not a click on the view.
  useEffect(() => {
    const down = (e) => { downAt = [e.clientX, e.clientY] }
    document.addEventListener('pointerdown', down, true)
    return () => document.removeEventListener('pointerdown', down, true)
  }, [])
  useEffect(() => {
    if (!pick) return
    const off = (e) => { if (!e.target.closest?.('.card, .chat, .xf, .more-menu, .nav')) setPick(null) }
    const esc = (e) => { if (e.key === 'Escape') setPick(null) }
    document.addEventListener('click', off)
    window.addEventListener('keydown', esc)
    return () => { document.removeEventListener('click', off); window.removeEventListener('keydown', esc) }
  }, [pick])
  // Clicking the picked view again un-picks it, unless the click was on one of its controls (a chart mark, a
  // button, a table row that selects a month...), which work as usual. Clicking off the views also un-picks.
  const KEEP = `${keepCharts ? '.js-plotly-plot, ' : ''}button, select, input, a, label, .lg-btn, .picker, .sheet-scroll tbody tr, .more`
  const dragged = (e) => e && downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5
  const props = (id) => ({ onPick: (e) => { if (!dragged(e)) setPick(pick === id && !e?.target?.closest?.(KEEP) ? null : id) }, picked: pick === id })
  return { pick, props, clear: () => setPick(null) }
}

// Every dashboard's views, the same way: the ⋯ menu (Full screen, Spotlight) and click-a-view-for-questions.
// Tells the assistant the page's scope (`label`) and the picked view (`view`, shown as its own chip with the
// view's questions from questions.js VIEW[page]). `names`: view id -> name shown to the user and the assistant.
export function usePageViews({ setContext, page, names, label = '', suggest = null, extra = [] }) {
  const modes = useViewModes()
  const { pick, props: pickProps, clear: clearPick } = useViewPick()
  useEffect(() => {
    setContext({ label, suggest: (pick && VIEW[page]?.[pick]) || suggest, view: pick ? names[pick] : null, clearView: clearPick })
  }, [pick, label, ...extra])
  useEffect(() => () => setContext(null), [])
  const card = (id, o) => ({ ...modes.props(id, o), ...pickProps(id) })
  return { focus: modes.focus, modes, pick, card, clear: () => { modes.clear(); clearPick() } }
}

// Opacity for a highlighted / dimmed mark.
export const DIM = 0.22
