import { useEffect, useRef, useState } from 'react'
import createPlotlyComponent from 'react-plotly.js/factory'
import Plotly from 'plotly.js-basic-dist-min'
import { INK } from '../theme'

const Plot = createPlotlyComponent(Plotly)

// Chart heights are written for a ~1080px-tall window and shrink with the window height,
// so a page's first row of charts stays above the fold on laptops and short browser windows.
export function useHeightScale() {
  // Phones and tablets scroll, so charts keep their full design height there.
  const get = () => window.innerWidth <= 1080 ? 1 : Math.max(0.62, Math.min(1, (window.innerHeight - 40) / 1040))
  const [scale, setScale] = useState(get)
  useEffect(() => {
    const onResize = () => setScale(get())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return scale
}

// Shared, recessive chart chrome: light grid, no dual axes, hover on by default.
// `fill`: the chart takes whatever height its card has left (pages are sized to the window);
// `height` is then only the minimum. Without `fill` it keeps a fixed, window-scaled height.
//
// Dashboard filter actions (01 Data and 03 Result only; other pages pass none of these):
// `onRange`: the chart is a linked time view. Dragging across it picks a month range (x only) and hands
//   Plotly's relayout event to the page, which applies the range to every view; double-click zooms all back out.
// `onSelect`: clicking a mark hands the Plotly point to the page (to select a policy / month group).
// `locked`: no zoom at all (category bar charts), so a click only selects.
// `onClear`: a click on the chart's empty space (no mark under it, not a drag) clears the page's selection.
export default function Chart({ data, layout = {}, height: designHeight = 300, fill = false, min = 120, onRange, onSelect, onClear, locked }) {
  // Plotly reports a click on a mark (plotly_click) during mouseup, before the browser's click event,
  // so a click event without a mark first means empty space. A drag (zoom) moves the mouse and is ignored.
  const hit = useRef(false), down = useRef(null)
  const emptyClick = onClear ? {
    onMouseDown: (e) => { hit.current = false; down.current = [e.clientX, e.clientY] },
    onClick: (e) => {
      const d = down.current, moved = d && Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 4
      if (!hit.current && !moved && e.target.closest?.('.nsewdrag')) onClear()
      hit.current = false
    },
  } : {}
  const scaled = Math.round(designHeight * useHeightScale())
  const linked = onRange ? { dragmode: 'zoom' } : locked ? { dragmode: false } : {}
  const lockX = locked ? { fixedrange: true } : {}
  const lockY = onRange || locked ? { fixedrange: true } : {}
  const base = {
    ...linked,
    ...(fill ? { autosize: true } : { height: scaled }),
    margin: { l: 48, r: 16, t: 8, b: 36 },
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: { family: 'Public Sans, Helvetica, Arial, sans-serif', size: 11, color: INK.muted },
    showlegend: false,
    hovermode: 'x unified',
    hoverlabel: { bgcolor: INK.card, bordercolor: INK.line, font: { color: INK.text, size: 12 } },
    // automargin: Plotly grows the margin to fit two-line or long tick labels instead of cutting them off.
    xaxis: { gridcolor: 'rgba(0,0,0,0)', linecolor: INK.line, tickcolor: INK.line, ticks: 'outside', automargin: true, ...monthTicks(data, layout.xaxis), ...lockX, ...layout.xaxis },
    yaxis: { gridcolor: INK.grid, zeroline: false, linecolor: 'rgba(0,0,0,0)', automargin: true, ...lockY, ...layout.yaxis },
    bargap: 0.25,
  }
  const { xaxis, yaxis, ...rest } = layout
  const plot = (
    <Plot data={data} layout={{ ...base, ...rest, margin: { ...base.margin, ...rest.margin } }} config={{ displayModeBar: false, responsive: true, doubleClick: onRange ? 'autosize' : 'reset+autosize' }}
      onRelayout={onRange} onDoubleClick={onRange ? () => onRange({ 'xaxis.autorange': true }) : undefined}
      onClick={onSelect || onClear ? (ev) => { hit.current = true; if (onSelect && ev?.points?.[0]) onSelect(ev.points[0], ev.event) } : undefined}
      className={onRange || onSelect ? 'xf-plot' : undefined}
      useResizeHandler style={{ width: '100%', height: fill ? '100%' : scaled }} />
  )
  // The minimum height also shrinks with the window, so short windows don't push cards past their row.
  return fill ? <div className="chart-fill" style={{ minHeight: `min(${min}px, ${(min / 9).toFixed(1)}vh)` }} {...emptyClick}>{plot}</div>
    : onClear ? <div style={{ display: 'contents' }} {...emptyClick}>{plot}</div> : plot
}

// Date axes: Plotly picks the tick spacing from the chart's width (so labels never collide) and
// labels several years as plain years. Only short windows (two calendar years or less) get
// month labels ("Jan '26") instead of Plotly's two-line month/year default.
function monthTicks(data, xaxis = {}) {
  if (xaxis.tickformat || xaxis.tickvals || xaxis.dtick) return {}
  const xs = data?.[0]?.x
  if (!xs?.length || typeof xs[0] !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(xs[0])) return {}
  return new Set(xs.map((v) => v.slice(0, 4))).size > 2 ? {} : { tickformat: '%b ’%y' }
}
