// Risk preferences for pages 07-08 (risk-aware model and its result), and the numbers behind them.
// The user picks a risk preference λ and a regret preference; both snap to the 5 × 5 settings the notebook
// solved (risk_model.dial_grid / risk_model.explorer.plans). Nothing is interpolated or re-solved here:
// every plan, bill and penalty is the notebook's own output, and the helpers only add up its columns.

export const LAMBDAS = [
  { value: 0, label: 'Prioritize average cost', short: 'Average cost' },
  { value: 0.25, label: 'Mostly average cost', short: 'Mostly average' },
  { value: 0.5, label: 'Balanced', short: 'Balanced' },
  { value: 0.75, label: 'Mostly high-cost protection', short: 'Mostly protection' },
  { value: 1, label: 'Prioritize high-cost protection', short: 'High-cost protection' },
]
export const REGRETS = [
  { value: 0, label: 'Off' },
  { value: 0.25, label: 'Low' },
  { value: 0.5, label: 'Default' },
  { value: 0.75, label: 'High' },
  { value: 1, label: 'Very high' },
]
// The three reference risk preferences page 08 compares, always at the user's own regret setting.
export const REF_LAMBDAS = [
  { value: 0, label: 'Average-cost focus' },
  { value: 0.5, label: 'Balanced' },
  { value: 1, label: 'High-cost protection' },
]

export const DEFAULT_PREF = { dial: 0.5, regret: 0.5 }
const near = (a, b) => Math.abs(a - b) < 1e-6
const snapTo = (opts, v) => opts.reduce((b, o) => (Math.abs(o.value - v) < Math.abs(b.value - v) ? o : b), opts[0]).value

export const lambdaOpt = (v) => LAMBDAS.find((o) => near(o.value, v)) || LAMBDAS[2]
export const regretOpt = (v) => REGRETS.find((o) => near(o.value, v)) || REGRETS[2]
// "Balanced risk preference, default regret"
export const prefLabel = (p) => `${lambdaOpt(p.dial).label} risk preference, ${regretOpt(p.regret).label.toLowerCase()} regret`
export const prefTech = (p) => `λ ${p.dial} · regret ${p.regret}`

// The preference only ever holds a setting the notebook solved.
export function normalizePref(p, base = DEFAULT_PREF) {
  const dial = Number.isFinite(p?.dial) ? snapTo(LAMBDAS, p.dial) : base.dial
  const regret = Number.isFinite(p?.regret) ? snapTo(REGRETS, p.regret) : base.regret
  return { dial, regret }
}
// Kept for this browser tab (sessionStorage): survives moving between pages and a reload, never silently reset.
export const PREF_KEY = 'fh-risk-pref'
export function loadPref(storage, base = DEFAULT_PREF) {
  try { const v = JSON.parse(storage.getItem(PREF_KEY)); return v ? normalizePref(v, base) : normalizePref(base) } catch { return normalizePref(base) }
}
export function savePref(storage, p) { try { storage.setItem(PREF_KEY, JSON.stringify(normalizePref(p))) } catch { /* private mode */ } }
// The notebook's default setting (risk_model.settings), as a preference.
export const notebookPref = (rm) => normalizePref({ dial: rm.settings.dial, regret: rm.settings.regret ?? 0.5 })

// One solved setting: the dial_grid row (totals, scenarios) joined with its explorer row (gallons, path bills).
export function planFor(rm, p) {
  const g = rm.dial_grid.find((r) => !r.band && near(r.dial, p.dial) && near(r.regret, p.regret))
  const e = rm.explorer?.plans.find((r) => near(r.dial, p.dial) && near(r.regret, p.regret))
  if (!g || !e) return null
  return { ...g, x: e.x, bills: e.bills, var: e.var, regretByMonth: e.regret_by_month }
}

// Bills are in $M, one per simulated path. All paths are equally likely (4 scenarios × 500 paths at 25% each),
// so the bad-year bill CVaR95 is the plain average of the most expensive 5% of them.
export function badYear(bills, level = 0.95) {
  const sorted = [...bills].sort((a, b) => b - a)
  const n = Math.round(bills.length * (1 - level))
  const tail = sorted.slice(0, n)
  return { n, cutoff: tail.at(-1), cvar: tail.reduce((a, v) => a + v, 0) / n, mean: bills.reduce((a, v) => a + v, 0) / bills.length }
}

// Column means of the simulated price matrix: what the model sheet shows as "average S".
export function meanS(rm) {
  const S = rm.explorer.S, T = S[0].length
  const m = new Array(T).fill(0)
  for (const row of S) for (let t = 0; t < T; t++) m[t] += row[t]
  return m.map((v) => v / S.length)
}

// The model sheet, one row per delivery month, for a solved plan.
export function sheetRows(rm, plan, avgS = meanS(rm)) {
  const s = rm.settings
  return rm.months.map((m, i) => {
    const Q = m.expected, H = m.hedged, K = m.existing_price, F = m.new_hedge_price, S = avgS[i]
    const x = plan.x[i]
    const hi = Math.max(0, s.max_coverage_effective * Q - H)
    const lo = Math.min(s.min_new * Q, hi)
    const tol = Q * 5e-4
    return {
      i, month: m.month, Q, H, K, F, S, x, lo, hi, open: Q - H - x, cov: (H + x) / Q,
      cost: H * K + x * F + (Q - H - x) * S,
      regret: plan.regretByMonth?.[i] ?? 0,
      atLo: x <= lo + tol, atHi: x >= hi - tol, source: m.price_source,
    }
  })
}

// One month's cost on one simulated path.
export const monthCost = (r, s) => r.H * r.K + r.x * r.F + (r.Q - r.H - r.x) * s
// One month's prices across all paths, with each path's scenario index.
export const column = (rm, i) => rm.explorer.S.map((row) => row[i])

export function sumRows(rows, key) { return rows.reduce((a, r) => a + r[key], 0) }
