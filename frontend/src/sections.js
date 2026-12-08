// The story, left to right. `era` groups the stations on the timeline.
// Data first, then the past (the hindsight optimization and its result), the present,
// the future (where the risk-aware model first appears) and the Backtest verdict.
export const SECTIONS = [
  { id: 'explore', num: '01', era: 'Data', name: 'Explore the data', title: 'Explore the data' },
  { id: 'optimization', num: '02', era: 'Past', name: 'Optimization', title: 'Optimization' },
  { id: 'result', num: '03', era: 'Past', name: 'Result', title: 'Result: hindsight benchmark' },
  { id: 'exposure', num: '04', era: 'Present', name: 'Current exposure', title: 'Current exposure' },
  { id: 'futures', num: '05', era: 'Future', name: 'Possible futures', title: 'Possible futures' },
  { id: 'risk', num: '06', era: 'Future', name: 'Risk-aware hedging', title: 'Risk-aware hedging' },
  { id: 'backtest', num: '07', era: 'Verdict', name: 'Backtest', title: 'Backtest: no peeking' },
]
