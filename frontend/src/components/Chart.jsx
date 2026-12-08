import createPlotlyComponent from 'react-plotly.js/factory'
import Plotly from 'plotly.js-basic-dist-min'
import { INK } from '../theme'

const Plot = createPlotlyComponent(Plotly)

// Shared, recessive chart chrome: light grid, no dual axes, hover on by default.
export default function Chart({ data, layout = {}, height = 300 }) {
  const base = {
    height,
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
  return (
    <Plot data={data} layout={{ ...base, ...rest }} config={{ displayModeBar: false, responsive: true }}
      useResizeHandler style={{ width: '100%', height }} />
  )
}
