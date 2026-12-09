// Work-in-progress switch for the preview build shared with Thiha.
// true  = the station shows a "Currently working on this" card instead of its page.
// false = the full page (all code is kept; nothing was deleted). Flip these back when each part is ready.
export const WIP = {
  exposure: true,   // 04 Present: current exposure
  futures: true,    // 05 Future: possible futures
  risk: true,       // 06 Future: risk-aware hedging
  backtest: true,   // 07 Verdict: backtest
  assistant: true,  // the hedging assistant side panel
}

export const WIP_NOTES = {
  exposure: 'Open positions from the latest report and how much of FY 2027 is still unhedged.',
  futures: 'Futures curve and bear / normal / bull / stagflation price paths for the coming months.',
  risk: 'A risk-aware (CVaR) model that decides how many more gallons to hedge for FY 2027.',
  backtest: 'Replaying a rule month by month without seeing future prices, to compare with MTA and the hindsight ceiling.',
  assistant: 'An AI assistant that answers questions about each page using only this notebook’s numbers.',
}
