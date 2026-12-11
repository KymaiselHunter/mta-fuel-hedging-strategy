// The story, left to right. `era` groups the stations on the timeline.
// Data first, then the past (the hindsight optimization and its result), the present market
// (facts only, no model), and the risk-aware model on three stations that share one settings strip.
export const SECTIONS = [
  { id: 'explore', num: '01', era: 'Data', name: 'Data', title: 'Explore the data' },
  { id: 'optimization', num: '02', era: 'Past', name: 'Optimization', title: 'Optimization' },
  { id: 'result', num: '03', era: 'Past', name: 'Result', title: 'Result: hindsight benchmark' },
  { id: 'models', num: '04', era: 'Prediction', name: 'Forecasts', title: 'Forecasts: train vs validation' },
  { id: 'scoreboard', num: '05', era: 'Decision making', name: 'Scoreboard', title: 'Scoreboard: optimization vs prediction' },
  { id: 'plan', num: '06', era: 'Decision making', name: 'Decision', title: 'Decision: the next 12 months' },
]
