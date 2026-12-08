// ILLUSTRATIVE PLACEHOLDERS for sections 04 and 05.
// Nothing here is model output. These shapes stand in for the scenario model that
// will be built in the notebook; every chart that uses them is labeled "Illustrative".

export const SCENARIO_WEIGHTS = { bear: 0.25, normal: 0.4, bull: 0.2, stagflation: 0.15 }
export const FY_MONTHS = ['2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06', '2027-07', '2027-08', '2027-09', '2027-10', '2027-11', '2027-12']

// Futures strip: mild backwardation from today's spot (a typical shape after a spike).
export function futuresCurve(spot) {
  return FY_MONTHS.map((_, i) => +(spot * (0.9 - 0.012 * i)).toFixed(3))
}

// Median path and 80% band half-width for each scenario, relative to the futures strip.
export function scenarioPaths(spot) {
  const f = futuresCurve(spot)
  const t = (i) => (i + 1) / 12
  const shape = {
    bear: f.map((v, i) => v * (1 - 0.5 * t(i))),
    normal: f.map((v) => v),
    bull: f.map((v, i) => v * (1 + 0.32 * t(i))),
    stagflation: f.map((v, i) => v * (i < 3 ? 1 + 0.3 * t(i) * 4 : 1.26 - 0.01 * (i - 3))),
  }
  const out = {}
  for (const [k, med] of Object.entries(shape)) {
    out[k] = { median: med.map((v) => +v.toFixed(3)), band: med.map((v, i) => +(v * (0.05 + 0.012 * i)).toFixed(3)) }
  }
  return out
}

// Shape of where extra hedges go (heavier where the bull and stagflation paths peak).
const SHAPE = [0.6, 0.7, 1.0, 1.2, 1.3, 1.4, 1.4, 1.3, 1.1, 0.9, 0.6, 0.5]

// A TOY version of the planned model, run on the placeholder scenarios so the page can be
// explored end to end. Existing positions (H, K, Q) are real; prices are illustrative.
// It searches one number, the average extra coverage, and spreads it over months by SHAPE.
export function toyModel({ spot, fy, lambda = 0.6, alpha = 0.95, cap = 0.8, premium = 0.05, budgetM = 30 }) {
  const curve = futuresCurve(spot)
  const paths = scenarioPaths(spot)
  const Q = fy.map((p) => p.expected), H = fy.map((p) => p.hedged), K = fy.map((p) => p.hedge)
  const totalQ = Q.reduce((a, b) => a + b, 0)
  const fixed = H.reduce((a, h, t) => a + h * K[t], 0)
  const keys = Object.keys(SCENARIO_WEIGHTS)
  const mean = SHAPE.reduce((a, b) => a + b, 0) / SHAPE.length
  // seeded shocks: one common shock per path, reused for every candidate so the frontier is smooth
  let seed = 7
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const gauss = () => Math.sqrt(-2 * Math.log(rand())) * Math.cos(2 * Math.PI * rand())
  const draws = keys.flatMap((k) => Array.from({ length: Math.round(SCENARIO_WEIGHTS[k] * 4000) }, () => [k, gauss()]))

  function evaluate(d) {
    const x = Q.map((q, t) => Math.max(0, Math.min(d * SHAPE[t] / mean * q, cap * q - H[t])))
    const spend = x.reduce((a, v, t) => a + v * (curve[t] + premium), 0)
    const costs = draws.map(([k, z]) => {
      const { median, band } = paths[k]
      let c = fixed
      for (let t = 0; t < 12; t++) c += x[t] * (curve[t] + premium) + (Q[t] - H[t] - x[t]) * median[t] * (1 + (band[t] / median[t] / 1.2816) * z)
      return c / totalQ
    })
    const sorted = [...costs].sort((a, b) => a - b)
    const tail = sorted.slice(Math.floor(alpha * sorted.length))
    const E = costs.reduce((a, b) => a + b, 0) / costs.length
    const cvar = tail.reduce((a, b) => a + b, 0) / tail.length
    const byScenario = Object.fromEntries(keys.map((k) => {
      const { median } = paths[k]
      let c = fixed
      for (let t = 0; t < 12; t++) c += x[t] * (curve[t] + premium) + (Q[t] - H[t] - x[t]) * median[t]
      return [k, c / totalQ]
    }))
    return { d, x, spend, costs, E, cvar, var: sorted[Math.floor(alpha * sorted.length)], byScenario, feasible: spend <= budgetM * 1e6 }
  }

  const grid = Array.from({ length: 41 }, (_, i) => evaluate(i * 0.01))
  const feasible = grid.filter((g) => g.feasible)
  const best = feasible.reduce((a, b) => (b.E + lambda * b.cvar < a.E + lambda * a.cvar ? b : a), feasible[0])
  const none = grid[0]
  const newGallons = best.x.reduce((a, b) => a + b, 0)
  const unhedged = Object.fromEntries(keys.map((k) => [k, paths[k].median.reduce((a, v, t) => a + v * Q[t], 0) / totalQ]))
  // Fair test: the same added gallons, spread evenly instead of by SHAPE.
  const even = Q.map((q, t) => Math.min(newGallons * q / totalQ, Math.max(0, cap * q - H[t])))
  return {
    best, none, grid, newGallons, unhedged, even,
    coverageExisting: H.reduce((a, b) => a + b, 0) / totalQ,
    coverageAfter: (H.reduce((a, b) => a + b, 0) + newGallons) / totalQ,
    newCoverage: best.x.map((v, t) => v / Q[t]),
    evenCoverage: even.map((v, t) => v / Q[t]),
  }
}

// ILLUSTRATIVE stand-in for the 06 Backtest risk-aware line, until the notebook's walk-forward
// backtest of the real model exists. For month t it looks only at what was known before t:
// last month's NY Harbor spot and month t's hedge price K. The wider the expected saving
// (spot above K), the more it hedges, kept between 20% and 90%. Cost uses the same formula as
// the hindsight benchmark: (1 - h)·S + h·K with the realized spot S.
export const BACKTEST_RULE = { base: 0.5, slope: 0.7, lo: 0.2, hi: 0.9 }

export function backtestRule(months, fredHistory) {
  const spotBy = Object.fromEntries(fredHistory.map((r) => [r.month, r.spot]))
  const prevMonth = (ym) => { const [y, m] = ym.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}` }
  const { base, slope, lo, hi } = BACKTEST_RULE
  return months.map((m, i) => {
    const known = spotBy[prevMonth(m.month)] ?? (i > 0 ? months[i - 1].spot : m.hedge)
    const h = Math.min(hi, Math.max(lo, base + slope * (known - m.hedge)))
    return { month: m.month, known, h, cost: (1 - h) * m.spot + h * m.hedge }
  })
}
