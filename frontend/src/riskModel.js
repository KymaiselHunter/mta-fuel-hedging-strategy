// Helpers for the risk-aware model pages (04-07). Every number comes from the notebook's
// risk_model payload; the app only looks up the precomputed setting the sliders point at.

export const SCEN = ['Hedge price', 'Bear', 'Bull', 'Flat']
// Scenario name in the payload -> theme key (theme.js SCENARIO colors)
export const SCEN_KEY = { 'Hedge price': 'normal', Bear: 'bear', Bull: 'bull', Flat: 'flat' }
export const SCEN_NOTE = {
  'Hedge price': 'follows today’s new-hedge prices',
  Bear: '10th pct of past paths after high prices',
  Bull: '90th pct of the same paths',
  Flat: 'today’s price, every month',
}
export const DIALS = [0, 0.25, 0.5, 0.75, 1]

// The Verdict's default pick (Track B futures tilt, fear of a spike) applied to today's market: the margin =
// average over the next 12 months of how far the spike-weighted scenario price sits above the hedge price
// (weights: hedge price 0.25, Bear 0, Bull 0.5, Flat 0.25), capped at +/-20% and snapped to the slider grid.
export function tiltToday(rm, fear = 1) {
  const S = rm.scenarios, w = [0.25, 0.25 * (1 - fear), 0.25 * (1 + fear), 0.25]
  const v = rm.months.map((m) => {
    const k = S.months.indexOf(m.month), F = m.new_hedge_price
    const c = ['Hedge price', 'Bear', 'Bull', 'Flat'].map((n) => S.centres[n][k])
    return Math.max(-0.2, Math.min(0.2, (c.reduce((a, x, j) => a + w[j] * x, 0) - F) / F))
  })
  return v.reduce((a, b) => a + b, 0) / v.length
}
export const pickMargin = (rm) => (rm.tracks && rm.scenarios ? rm.margin.grid.reduce((b, g) => (Math.abs(g.margin - tiltToday(rm)) < Math.abs(b.margin - tiltToday(rm)) ? g : b)).margin : rm.margin.default)
export const defaultModel = (rm) => (rm.margin ? { margin: pickMargin(rm) } : { dial: snap(rm.settings.dial), regret: snap(rm.settings.regret ?? 0.5), band: !!rm.settings.band })
export function snap(v) { return DIALS.reduce((b, d) => (Math.abs(d - v) < Math.abs(b - v) ? d : b), DIALS[0]) }

const near = (a, b) => Math.abs(a - b) < 1e-6
export const planAt = (rm, m) => (m.margin !== undefined && rm.margin ? marginAt(rm, m) : null) || rm.dial_grid.find((g) => near(g.dial, m.dial) && near(g.regret, m.regret) && g.band === m.band)
export const backtestAt = (rm, m) => rm.backtest_grid.find((g) => near(g.dial, m.dial) && near(g.regret, m.regret))

// Totals over the planning months for a coverage vector.
export function totals(rm, coverage) {
  const Q = rm.months.reduce((s, m) => s + m.expected, 0)
  const H = rm.months.reduce((s, m) => s + m.hedged, 0)
  const covered = rm.months.reduce((s, m, i) => s + coverage[i] * m.expected, 0)
  return { Q, H, covered, newGallons: covered - H, open: Q - covered, coverage: covered / Q, existing: H / Q }
}
export const fmtM = (v, d = 1) => `$${(v / 1e6).toFixed(d)}M`

// ---- One slider: the plans between the Bear bound and the Bull bound ----
// Every (spike, fall) setting the notebook solved (dial_grid, band off) is one plan with one total coverage.
// Sorted by coverage and with repeats dropped, they are the stops of the single slider, from the plan that
// fears a fall most (least locked in) to the plan that fears a spike most (the 95% maximum).
// overpay[s] = the plan's average bill in scenario s minus the best plan's if you had known s was coming
// (today.best_if_known): how much that mistake costs. worst = the largest of the four.
export const bestKnown = (rm) => Object.fromEntries(SCEN.map((n) => [n, rm.today.best_if_known[n].expected]))
export function overpay(rm, g) {
  const b = bestKnown(rm)
  const o = Object.fromEntries(SCEN.map((n) => [n, Math.max(0, g.by_scenario[n].expected - b[n])]))
  const worstOf = SCEN.reduce((a, n) => (o[n] > o[a] ? n : a), SCEN[0])
  return { by: o, worst: o[worstOf], worstOf }
}
export function stops(rm) {
  const all = rm.dial_grid.filter((g) => !g.band).map((g) => ({ g, dial: g.dial, regret: g.regret, coverage: totals(rm, g.coverage).coverage, ...overpay(rm, g) }))
  all.sort((a, b) => a.coverage - b.coverage || b.regret - a.regret)
  const out = []
  for (const s of all) if (!out.length || s.coverage - out.at(-1).coverage > 0.004) out.push(s)
  const bal = out.reduce((b, s, i) => (s.worst < out[b].worst ? i : b), 0)
  return out.map((s, i) => ({ ...s, i, balanced: i === bal }))
}
// The stop for a setting; a setting dropped as a repeat sits on the stop closest to it.
const dist = (s, m) => Math.abs(s.dial - m.dial) + Math.abs(s.regret - m.regret)
export const stopIndex = (list, m) => list.reduce((b, s, i) => (dist(s, m) < dist(list[b], m) ? i : b), 0)
// Value of a perfect forecast: today's plan's average bill minus the average of the best-if-known bills.
export const perfectInfo = (rm) => SCEN.reduce((s, n) => s + rm.settings.weights[n] * rm.today.best_if_known[n].expected, 0)

// ---- The model the dashboard uses: MTA's 50% base + an extra hedge margin (notebook Part 7) ----
// rm.margin.grid holds every margin the slider can reach (-20% ... +20%), each with today's plan (coverage by
// month, bills in each scenario) and its backtest (train 2021-25, validate 2026, 2009-26 at spot).
export const marginGrid = (rm) => rm.margin.grid
export const marginAt = (rm, m) => rm.margin.grid.reduce((b, g) => (Math.abs(g.margin - m.margin) < Math.abs(b.margin - m.margin) ? g : b))
export const signPct = (v) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.round(Math.abs(v) * 100)}%`
