// The story, left to right. `era` groups the stations on the timeline.
// The risk-aware model first appears on 05; the Backtest (06) is the closing verdict.
export const SECTIONS = [
  { id: 'explore', num: '01', era: 'Past', name: 'Explore the data', title: 'Explore the data' },
  { id: 'hindsight', num: '02', era: 'Past', name: 'Hindsight benchmark', title: 'Hindsight benchmark' },
  { id: 'exposure', num: '03', era: 'Present', name: 'Current exposure', title: 'Current exposure' },
  { id: 'futures', num: '04', era: 'Future', name: 'Possible futures', title: 'Possible futures' },
  { id: 'risk', num: '05', era: 'Future', name: 'Risk-aware hedging', title: 'Risk-aware hedging' },
  { id: 'backtest', num: '06', era: 'Verdict', name: 'Backtest', title: 'Backtest: no peeking' },
]
