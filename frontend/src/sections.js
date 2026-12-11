// The story, left to right. `era` groups the stations on the timeline.
// Data first, then the past (the hindsight optimization and its result), the present market
// (facts only, no model), and the risk-aware model on three stations that share one settings strip.
export const SECTIONS = [
  { id: 'overview', num: '01', era: 'Start', name: 'Overview', title: 'Overview: the question and the road' },
  { id: 'explore', num: '02', era: 'Data', name: 'Data', title: 'Explore the data' },
  { id: 'optimization', num: '03', era: 'Past', name: 'Optimization', title: 'Optimization' },
  { id: 'result', num: '04', era: 'Past', name: 'Result', title: 'Result: hindsight benchmark' },
  { id: 'market', num: '05', era: 'Today', name: 'Market today', title: 'Market today' },
  { id: 'models', num: '06', era: 'Prediction', name: 'Forecasts', title: 'Forecasts: train vs validation' },
  { id: 'riskopt', num: '07', era: 'Prediction', name: 'Risk-aware', title: 'Risk-aware optimization' },
  { id: 'plan', num: '08', era: 'Decision making', name: 'Deep dive', title: 'Method deep dive: one method vs MTA' },
  { id: 'scoreboard', num: '09', era: 'Decision making', name: 'Scoreboard', title: 'Scoreboard: optimization vs prediction' },
  { id: 'impact', num: '10', era: 'Decision making', name: 'Impact', title: 'Result for MTA’s budget' },
]
