// One palette for the whole app. A policy keeps the same color on every chart.
// Light values were validated with the dataviz palette checker (chroma, CVD and contrast pass).
// Dark values: Figma "v3 theme" hues, with text, grid and neutrals lifted for legibility (Dec 2026).
// Unhedged and Normal are the neutral baseline gray and are always labeled.
//
// The exported objects are mutated in place by applyTheme(), and GOOD/BAD are live `let`
// bindings, so every page reads the current mode's colors on its next render.

const PALETTES = {
  light: {
    policy: { unhedged: '#808183', reported: '#2E7DE1', constant_50: '#E8740C', optimum: '#00704A', risk: '#B933AD' },
    series: { spot: '#111111', hedge: '#2E7DE1', budget: '#808183', open: '#D5D6D2' },
    scenario: { bear: '#0078C6', normal: '#808183', bull: '#D11F1F', stagflation: '#B08900' },
    ink: { text: '#111111', muted: '#5C5E62', faint: '#8A8C90', grid: '#ECECEA', line: '#DADAD6', card: '#FFFFFF', sub: '#F7F7F5', highlight: 'rgba(252,204,10,0.25)' },
    good: '#00704A', bad: '#D11F1F',
  },
  dark: {
    policy: { unhedged: '#A6A8AC', reported: '#5B9CF2', constant_50: '#F28C33', optimum: '#2FB37A', risk: '#D65BCD' },
    series: { spot: '#F5F5F2', hedge: '#5B9CF2', budget: '#A6A8AC', open: '#4A4E55' },
    scenario: { bear: '#3FA2E8', normal: '#A6A8AC', bull: '#F0544C', stagflation: '#D6AE2B' },
    ink: { text: '#F5F5F2', muted: '#C0C2C7', faint: '#93969C', grid: '#31343A', line: '#3A3D44', card: '#1B1D21', sub: '#24272C', highlight: 'rgba(252,204,10,0.22)' },
    good: '#2FB37A', bad: '#F0544C',
  },
}

export const POLICY = {
  unhedged: { label: 'Unhedged' },
  reported: { label: 'Reported (MTA actual)' },
  constant_50: { label: 'Constant 50%' },
  optimum: { label: 'Hindsight optimum', dash: 'dash' },
  risk: { label: 'Risk-aware' },
}
// Only these four policies appear on 02. The risk-aware model first appears on 05.
export const HINDSIGHT_ORDER = ['unhedged', 'reported', 'constant_50', 'optimum']
export const SERIES = {}
export const SCENARIO = {
  bear: { label: 'Bear', note: 'Prices fall' },
  normal: { label: 'Normal', note: 'Drift toward futures' },
  bull: { label: 'Bull', note: 'Steady rise' },
  stagflation: { label: 'Stagflation', note: 'Early spike, stays high' },
}
export const INK = {}
export let GOOD = ''
export let BAD = ''
export const ACCENT = '#FCCC0A'

export function applyTheme(mode) {
  const p = PALETTES[mode] || PALETTES.light
  for (const k of Object.keys(POLICY)) POLICY[k].color = p.policy[k]
  for (const k of Object.keys(SCENARIO)) SCENARIO[k].color = p.scenario[k]
  Object.assign(SERIES, p.series)
  Object.assign(INK, p.ink)
  GOOD = p.good
  BAD = p.bad
}

applyTheme('light')

// '#RRGGBB' -> 'rgba(r,g,b,a)'
export const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})` }
