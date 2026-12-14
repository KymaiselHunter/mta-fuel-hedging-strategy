// The story, left to right. `era` groups the stations on the timeline.
// Data first, then the past (the hindsight optimization and its result), the present market (facts only),
// the risk-aware model in the same order as the past (set-up, optimization, result), forecasts, then decisions:
// (`nav`: a shorter label for the desktop timeline, where stations sit close together.)
// which methods performed best (10), why two of them differ (11), and what MTA should do next (12).
export const SECTIONS = [
  { id: 'overview', num: '01', era: 'Start', name: 'Overview', title: 'Overview: the question and the road' },
  { id: 'explore', num: '02', era: 'Data', name: 'Data', title: 'Explore the data' },
  { id: 'optimization', num: '03', era: 'Past', name: 'Optimization', title: 'Optimization' },
  { id: 'result', num: '04', era: 'Past', name: 'Result', title: 'Result: hindsight benchmark' },
  { id: 'market', num: '05', era: 'Today', name: 'Market today', title: 'Market today: where does MTA stand?' },
  { id: 'risksetup', num: '06', era: 'Risk-aware', name: 'Risk set-up', title: 'Risk set-up: what could diesel cost?' },
  { id: 'riskopt', num: '07', era: 'Risk-aware', name: 'Risk model', title: 'Risk model: how much fuel should MTA hedge?' },
  { id: 'riskresult', num: '08', era: 'Risk-aware', name: 'Risk result', title: 'Risk result: what it protects and costs' },
  { id: 'models', num: '09', era: 'Prediction', name: 'Forecasts', title: 'Forecasts: train, validation, test' },
  { id: 'scoreboard', num: '10', era: 'Decision making', name: 'Scoreboard', title: 'Scoreboard: which methods performed best?' },
  { id: 'compare', num: '11', era: 'Decision making', name: 'Head-to-head', title: 'Head-to-head: how and why two methods differ' },
  { id: 'recommend', num: '12', era: 'Decision making', name: 'Recommendation', nav: 'Recommend', title: 'Recommendation: what should MTA do next?' },
]
