// The story, left to right. `era` groups the stations on the timeline.
// Data first, then the past (the hindsight optimization and its result), the present market
// (facts only, no model), and the risk-aware model on three stations that share one settings strip.
export const SECTIONS = [
  { id: 'explore', num: '01', era: 'Data', name: 'Data', title: 'Explore the data' },
  { id: 'optimization', num: '02', era: 'Past', name: 'Optimization', title: 'Optimization' },
  { id: 'result', num: '03', era: 'Past', name: 'Result', title: 'Result: hindsight benchmark' },
  { id: 'models', num: '04', era: 'Prediction', name: 'Forecasts', title: 'Forecasts: train vs validation' },
  { id: 'toolkit', num: '05', era: 'Prediction', name: 'Toolkit', title: 'The class toolkit, model by model' },
  { id: 'classify', num: '06', era: 'Prediction', name: 'Up or down', title: 'Up or down: the classification view' },
  { id: 'trackA', num: '07', era: 'Decision making', name: 'Track A', title: 'Track A: free hedge, every method' },
  { id: 'trackB', num: '08', era: 'Decision making', name: 'Track B', title: 'Track B: 50% floor + margin' },
  { id: 'plan', num: '09', era: 'Decision making', name: 'Decision', title: 'Decision: the next 12 months' },
]
