import { useEffect, useState } from 'react'
import { monthLabel } from '../format'

// Dashboard filters, Tableau style. A page is a dashboard; each chart on it is a view.
// Two filter actions run across every view on a page:
//   1. a time range (drag across any monthly chart, or use the dropdowns) that every view uses, and
//   2. a selection (policies on 03 Result, "helped / cost" months on 01 Data) that every view filters or highlights.
// Reset clears both; double-clicking a monthly chart zooms every view back out.

// Page-wide month range over `keys` ('YYYY-MM', sorted). Indices into keys, so the year dropdown and
// From/To pickers stay in step with whatever a chart drag picked.
export function useMonthRange(keys) {
  const last = keys.length - 1
  const [from, setFrom] = useState(0)
  const [to, setTo] = useState(last)
  const isAll = from === 0 && to === last
  const set = (a, b) => { setFrom(a); setTo(b) }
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
    if (inside.length) return set(inside[0], inside.at(-1))
    // Narrow drag between two months: take the month nearest the middle (if it is inside the page's months at all).
    if (hi < `${keys[0]}-01` || lo > `${keys[last]}-01`) return
    const mid = (Date.parse(lo) + Date.parse(hi)) / 2
    let best = 0
    keys.forEach((k, i) => { if (Math.abs(Date.parse(`${k}-01`) - mid) < Math.abs(Date.parse(`${keys[best]}-01`) - mid)) best = i })
    set(best, best)
  }
  const label = isAll ? `all ${keys.length} months` : from === to ? monthLabel(keys[from]) : `${monthLabel(keys[from])} – ${monthLabel(keys[to])}`
  return { from, to, set, setFrom, setTo, reset, isAll, onRelayout, label, first: keys[from], last: keys[to] }
}

// Year preset + exact From/To months, one compact row. MTA's fiscal year is the calendar year.
export function RangePicker({ keys, range }) {
  const { from, to, set, setFrom, setTo } = range
  const last = keys.length - 1
  const years = [...new Set(keys.map((k) => k.slice(0, 4)))]
  const span = (y) => [keys.findIndex((k) => k.startsWith(y)), last - [...keys].reverse().findIndex((k) => k.startsWith(y))]
  const presetValue = from === 0 && to === last ? 'all' : years.find((y) => { const [a, b] = span(y); return a === from && b === to }) || ''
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
    const onKey = (e) => { if (e.key === 'Escape' && active && !document.querySelector('.card.expanded')) onReset() }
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

// Opacity for a highlighted / dimmed mark.
export const DIM = 0.22
