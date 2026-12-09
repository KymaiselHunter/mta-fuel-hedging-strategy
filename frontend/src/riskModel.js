// Helpers for the risk-aware model pages (04-07). Every number comes from the notebook's
// risk_model payload; the app only looks up the precomputed setting the sliders point at.

export const SCEN = ['Futures curve', 'Bear', 'Bull', 'Stagflation']
// Scenario name in the payload -> theme key (theme.js SCENARIO colors)
export const SCEN_KEY = { 'Futures curve': 'normal', Bear: 'bear', Bull: 'bull', Stagflation: 'stagflation' }
export const SCEN_NOTE = {
  'Futures curve': 'follows today’s new-hedge prices',
  Bear: '10th pct of past paths after high prices',
  Bull: '90th pct of the same paths',
  Stagflation: 'spot stays high, +3%/yr',
}
export const DIALS = [0, 0.25, 0.5, 0.75, 1]

export const defaultModel = (rm) => ({ dial: snap(rm.settings.dial), regret: snap(rm.settings.regret ?? 0.5), band: !!rm.settings.band })
export function snap(v) { return DIALS.reduce((b, d) => (Math.abs(d - v) < Math.abs(b - v) ? d : b), DIALS[0]) }

const near = (a, b) => Math.abs(a - b) < 1e-6
export const planAt = (rm, m) => rm.dial_grid.find((g) => near(g.dial, m.dial) && near(g.regret, m.regret) && g.band === m.band)
export const backtestAt = (rm, m) => rm.backtest_grid.find((g) => near(g.dial, m.dial) && near(g.regret, m.regret))

// Totals over the planning months for a coverage vector.
export function totals(rm, coverage) {
  const Q = rm.months.reduce((s, m) => s + m.expected, 0)
  const H = rm.months.reduce((s, m) => s + m.hedged, 0)
  const covered = rm.months.reduce((s, m, i) => s + coverage[i] * m.expected, 0)
  return { Q, H, covered, newGallons: covered - H, open: Q - covered, coverage: covered / Q, existing: H / Q }
}
export const fmtM = (v, d = 1) => `$${(v / 1e6).toFixed(d)}M`
