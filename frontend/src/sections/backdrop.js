import { GOOD, BAD, rgba } from '../theme'

// The bars behind the hedging lines on the Scoreboard and the Method deep dive. Two views:
//   saved:  what each picked method saved (+) or cost (−) vs MTA that month, $M. One method = green/red;
//           several = one bar per method in its own color (above zero = better than MTA).
//   market: where diesel ended vs the hedge price that month, $/gal. Blue = market above the hedge price
//           (locking in paid off); amber = market below it (locking in cost money).
export const ABOVE = '#2E7DE1', BELOW = '#E8740C'
export const BACKDROP_OPTIONS = [{ value: 'saved', label: 'Saved vs MTA' }, { value: 'market', label: 'Market vs hedge' }]

export function backdrop(mode, { x, past, methods, colors, names, fmt = (v) => v }) {
  if (mode === 'market') {
    const d = past.realised.map((r, i) => r - past.F[i])
    return {
      traces: [{ x, y: d, type: 'bar', yaxis: 'y2', marker: { color: d.map((v) => rgba(v >= 0 ? ABOVE : BELOW, 0.35)) }, name: 'Market − hedge',
        hovertemplate: 'market vs hedge %{y:+$.2f}/gal<extra></extra>' }],
      y2: { tickprefix: '$', tickformat: '.2f', title: { text: 'market − hedge, $/gal', font: { size: 10 } } },
      legend: [{ label: 'Market above hedge (locking in paid)', color: ABOVE, box: true }, { label: 'Market below hedge (locking in cost)', color: BELOW, box: true }],
    }
  }
  const one = methods.length === 1
  return {
    traces: methods.map((sv, j) => ({ x, y: sv.map((v) => v / 1e6), type: 'bar', yaxis: 'y2', name: names[j],
      marker: { color: one ? sv.map((v) => rgba(v >= 0 ? GOOD : BAD, 0.35)) : rgba(colors[j], 0.45) },
      hovertemplate: `${fmt(names[j])} vs MTA %{y:+$,.2f}M<extra></extra>` })),
    y2: { tickprefix: '$', ticksuffix: 'M', title: { text: 'saved vs MTA that month', font: { size: 10 } } },
    legend: one ? [{ label: 'Saved vs MTA', color: GOOD, box: true }, { label: 'Cost vs MTA', color: BAD, box: true }]
      : [{ label: 'Bars: saved vs MTA that month (below zero = worse)', color: '#9ca3af', box: true }],
  }
}
