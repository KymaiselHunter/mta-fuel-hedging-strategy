// Work-in-progress switch for the preview build shared with Thiha.
// true  = the station shows a "Currently working on this" card instead of its page.
// false = the full page (all code is kept; nothing was deleted). Flip these back when each part is ready.
// Keys are the station ids in sections.js.
export const WIP = {
  market: true,     // 04 Market today: holdings, futures, new-hedge prices
  plan: true,       // 05 Plan: risk-aware model, what to add now
  scenarios: true,  // 06 Scenarios: how the plan holds up
  backtest: true,   // 07 Backtest: the rule on past months
  assistant: true,  // the hedging assistant side panel
}

export const WIP_NOTES = {
  market: 'Open positions from the latest report, the futures curve and what a new hedge would cost today.',
  plan: 'A risk-aware (CVaR) model that decides how much more fuel to hedge for the coming months.',
  scenarios: 'Bear / normal / bull / stagflation price paths and how the plan holds up in each.',
  backtest: 'Replaying the rule month by month without seeing future prices, to compare with MTA and the hindsight ceiling.',
  assistant: 'An AI assistant that answers questions about each page using only this notebook’s numbers.',
}
