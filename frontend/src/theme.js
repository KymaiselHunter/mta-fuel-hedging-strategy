// One palette for the whole app. A policy keeps the same color on every chart.
// Validated with the dataviz palette checker (light surface): chroma, CVD and contrast pass.
// Unhedged and Normal are the neutral baseline gray and are always labeled.
export const POLICY = {
  unhedged: { label: 'Unhedged', color: '#808183' },
  reported: { label: 'Reported (MTA actual)', color: '#2E7DE1' },
  constant_50: { label: 'Constant 50%', color: '#E8740C' },
  optimum: { label: 'Hindsight optimum', color: '#00704A', dash: 'dash' },
  risk: { label: 'Risk-aware', color: '#B933AD' },
}
export const SERIES = {
  spot: '#111111',      // NY Harbor ULSD spot (FRED)
  hedge: '#2E7DE1',     // MTA average hedge price (same blue as reported hedging)
  budget: '#808183',    // budget price, dashed
  open: '#D5D6D2',      // unhedged gallons
}
export const SCENARIO = {
  bear: { label: 'Bear', color: '#0078C6', note: 'Prices fall' },
  normal: { label: 'Normal', color: '#808183', note: 'Drift toward futures' },
  bull: { label: 'Bull', color: '#D11F1F', note: 'Steady rise' },
  stagflation: { label: 'Stagflation', color: '#B08900', note: 'Early spike, stays high' },
}
export const INK = { text: '#111111', muted: '#5C5E62', faint: '#8A8C90', grid: '#ECECEA', line: '#DADAD6' }
export const GOOD = '#00704A'
export const BAD = '#D11F1F'
export const ACCENT = '#FCCC0A'
