import { useEffect, useState } from 'react'
import createPlotlyComponent from 'react-plotly.js/factory'
import Plotly from 'plotly.js-basic-dist-min'
import { INK } from '../theme'

const Plot = createPlotlyComponent(Plotly)

// Chart heights are written for a ~1080px-tall window and shrink with the window height,
// so a page's first row of charts stays above the fold on laptops and short browser windows.
export function useHeightScale() {
  const get = () => Math.max(0.62, Math.min(1, (window.innerHeight - 40) / 1040))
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
export default function Chart({ data, layout = {}, height: designHeight = 300, fill = false, min = 120 }) {
  const scaled = Math.round(designHeight * useHeightScale())
  const base = {
    ...(fill ? { autosize: true } : { height: scaled }),
    margin: { l: 48, r: 16, t: 8, b: 36 },
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: { family: 'Public Sans, Helvetica, Arial, sans-serif', size: 11, color: INK.muted },
    showlegend: false,
    hovermode: 'x unified',
    hoverlabel: { bgcolor: INK.card, bordercolor: INK.line, font: { color: INK.text, size: 12 } },
    xaxis: { gridcolor: 'rgba(0,0,0,0)', linecolor: INK.line, tickcolor: INK.line, ticks: 'outside', ...layout.xaxis },
    yaxis: { gridcolor: INK.grid, zeroline: false, linecolor: 'rgba(0,0,0,0)', ...layout.yaxis },
    bargap: 0.25,
  }
  const { xaxis, yaxis, ...rest } = layout
  const plot = (
    <Plot data={data} layout={{ ...base, ...rest }} config={{ displayModeBar: false, responsive: true }}
      useResizeHandler style={{ width: '100%', height: fill ? '100%' : scaled }} />
  )
  return fill ? <div className="chart-fill" style={{ minHeight: min }}>{plot}</div> : plot
}
