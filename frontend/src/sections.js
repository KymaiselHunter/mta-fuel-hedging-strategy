// The story, left to right. `era` groups the stations on the timeline.
// Data first, then the past (the hindsight optimization and its result), the present market
// (facts only, no model), and the risk-aware model on three stations that share one settings strip.
export const SECTIONS = [
  { id: 'explore', num: '01', era: 'Data', name: 'Data', title: 'Explore the data' },
  { id: 'optimization', num: '02', era: 'Past', name: 'Optimization', title: 'Optimization' },
  { id: 'result', num: '03', era: 'Past', name: 'Result', title: 'Result: hindsight benchmark' },
  { id: 'market', num: '04', era: 'Present', name: 'Market today', title: 'Market today' },
  { id: 'decision', num: '05', era: 'Risk-aware model', name: 'Decision', title: 'Decision: how much extra to hedge', model: true },
  { id: 'plan', num: '06', era: 'Risk-aware model', name: 'Plan', title: 'Plan: what to add now', model: true },
  { id: 'scenarios', num: '07', era: 'Risk-aware model', name: 'Scenarios', title: 'Scenarios: how the plan holds up', model: true },
  { id: 'backtest', num: '08', era: 'Risk-aware model', name: 'Backtest', title: 'Backtest: every idea on past months', model: true },
  { id: 'ml', num: '09', era: 'Proposed ideas', name: 'Machine learning', title: 'Machine learning: predict the margin?' },
]
