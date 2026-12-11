import { usd } from './format'
import { fmtM } from './riskModel'

// What each page answers, in one line each. The Overview lists the pages; the assistant gives these answers
// (its page guide and the "What does each page answer?" question).
const signM = (v) => `${v >= 0 ? '+' : '−'}${fmtM(Math.abs(v))}`

export function roadFacts(d) {
  const rm = d.risk_model, T = rm.tracks
  const P = Object.fromEntries(T.perf.table.map((r) => [r.model, r]))
  const real = (tr) => T.table.filter((r) => r.track === tr && !['reference', 'ceiling'].includes(r.family))
  const bestB = real('B').reduce((a, r) => (r['saved total'] > a['saved total'] ? r : a))
  const ceilB = T.table.find((r) => r.track === 'B' && r.method === 'Perfect foresight')
  const base = P['Hedge price is right (baseline)']['val rmse']
  const bestModel = T.perf.table.filter((r) => r['val rmse'] != null && !r.model.startsWith('Hedge')).reduce((a, r) => (r['val rmse'] < a['val rmse'] ? r : a))
  return { bestB, ceilB, base, bestModel, signM }
}

export function roadAnswers(d) {
  const rm = d.risk_model, h = d.hindsight.averages
  const { bestB, base, bestModel } = roadFacts(d)
  return {
    overview: 'What hedging is, the question, the pages and the datasets.',
    explore: 'MTA locked in about half its diesel from 2021 to 2026. Hedging saved money in the big 2022 and 2026 spikes and cost a little in calm months.',
    optimization: 'With hindsight, the best rule is simple: lock in everything when diesel will end above the hedge price, nothing when below.',
    result: `With perfect foresight fuel would have cost ${usd(h.optimum)}/gal on average, against ${usd(h.reported)} as MTA hedged and ${usd(h.unhedged)} with no hedging.`,
    market: `Diesel is ${usd(rm.settings.spot)}/gal. Four price scenarios (Hedge price, Bear, Bull, Flat) show what the next 12 months could cost.`,
    models: `No model predicts the price better than the market: trusting the hedge price misses by ${usd(base)}/gal, the best model (${bestModel.model.toLowerCase()}) by ${usd(bestModel['val rmse'])}.`,
    riskopt: 'How the risk model is built: Bear and Bull from what diesel did after past high prices, 2,000 possible futures around them, and a dial that trades the average bill against a bad year.',
    impact: 'What any method means for MTA: what to lock in for every month MTA has hedges for, the budget a price spike would need, and MTA’s 2021–26 fuel bill with it.',
    scoreboard: `Every method against MTA on 2021–26, and how much each locked in: ${bestB.method.toLowerCase()} saved the most with MTA’s 50% floor, ${signM(bestB['saved total'])}.`,
    plan: 'One method in depth: how much it locked in each month compared with MTA, what each gallon cost, and when it helped or cost money.',
  }
}
