import { usd } from './format'
import { fmtM } from './riskModel'

// What each page answers, in one line each. The Overview lists the pages; the assistant gives these answers
// (its page guide and the "What does each page answer?" question).
const signM = (v) => `${v >= 0 ? '+' : '−'}${fmtM(Math.abs(v))}`

export function roadFacts(d) {
  const rm = d.risk_model, T = rm.tracks
  const P = Object.fromEntries(T.perf.table.map((r) => [r.model, r]))
  const real = (tr) => T.table.filter((r) => r.track === tr && !['reference', 'ceiling'].includes(r.family))
  const bestB = real('B').find((r) => r.method === T.best.B) || real('B')[0]   // adaptive method picked on validation 2021-24
  const fixedB = T.table.find((r) => r.track === 'B' && r.method.startsWith('Fixed'))     // fixed rule, margin picked on 2021-24
  const ceilB = T.table.find((r) => r.track === 'B' && r.method === 'Perfect foresight')
  const base = P['Hedge price is right (baseline)']['val rmse']
  const bestModel = T.perf.table.filter((r) => r['val rmse'] != null && !r.model.startsWith('Hedge')).reduce((a, r) => (r['val rmse'] < a['val rmse'] ? r : a))
  // Forecast skill on both held-out periods (no single model wins everywhere)
  const regs = T.perf.table.filter((r) => r['val rmse'] != null && !r.model.startsWith('Hedge'))
  const baseTest = P['Hedge price is right (baseline)']['test rmse']
  const beatVal = regs.filter((r) => r['val rmse'] < base).map((r) => r.model), beatTest = regs.filter((r) => r['test rmse'] < baseTest).map((r) => r.model)
  const list = (a) => (a.length ? a.map((x) => x.toLowerCase()).join(' and ') : 'none')
  const forecastLine = `On price error, ${list(beatVal)} beat the market’s hedge price on 2021–24 (${usd(base)}/gal miss), and ${list(beatTest)} beat it on 2026 (${usd(baseTest)}/gal); no model wins in both periods`
  return { bestB, fixedB, ceilB, base, baseTest, bestModel, beatVal, beatTest, forecastLine, signM }
}

export function roadAnswers(d) {
  const rm = d.risk_model, h = d.hindsight.averages
  const { bestB, fixedB, forecastLine } = roadFacts(d)
  return {
    overview: 'The business question, the short answer, the pages and the datasets.',
    explore: 'MTA locked in about half its diesel from 2021 to 2026. Hedging saved money in the big 2022 and 2026 spikes and cost a little in calm months.',
    optimization: 'With hindsight, the best rule is simple: lock in everything when diesel will end above the hedge price, nothing when below.',
    result: `With perfect foresight fuel would have cost ${usd(h.optimum)}/gal on average, against ${usd(h.reported)} as MTA hedged and ${usd(h.unhedged)} with no hedging.`,
    market: `Diesel is ${usd(rm.settings.spot)}/gal. Four price scenarios (Hedge price, Bear, Bull, Flat) show what the next 12 months could cost.`,
    models: `${forecastLine}.`,
    risksetup: 'We do not know what diesel will cost, so one decision is tested against 2,000 simulated futures: four market conditions (Hedge price, Bear, Bull, Flat; Bear and Bull from the 10th and 90th percentile of past outcomes), 500 paths each. That matrix is the S column of the model.',
    riskopt: 'The page 03 Solver model with the future price unknown: 12 yellow new-gallon cells, green limits, and a blue objective that adds the average bill, the bad-year bill and a regret penalty, weighted by two preferences management sets (λ and regret).',
    riskresult: 'The chosen plan against existing hedges only on the same 2,000 futures, and, separately, a historical monthly replay of the method on MTA’s 2021–26 months.',
    recommend: 'What MTA could do next: a strategy chosen on 2021–24 (or any other), how much more fuel to lock in now and later, its modeled 12-month bill and worst-5% average against existing hedges only, what happens if diesel rises, falls, stays flat or follows the hedge curve, and why 70% rather than the 83% joint plan.',
    scoreboard: `Every method against modeled MTA coverage, picked on 2021–24 and judged once on Jan–Oct 2026, all starting from MTA’s holdings at the decision report. Fixed 70% target: ${signM(fixedB['saved 2021-24'])} then ${signM(fixedB['saved 2026'])}; best adaptive (${bestB.method.toLowerCase()}): ${signM(bestB['saved 2021-24'])} then ${signM(bestB['saved 2026'])}.`,
    compare: 'Any two methods on the same months, fuel and hedge rule: coverage and cost each month, the monthly and cumulative difference, and whether one method’s advantage was steady or came from a few months.',
  }
}
