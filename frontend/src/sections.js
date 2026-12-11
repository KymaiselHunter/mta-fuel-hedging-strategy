// The story, left to right. `era` groups the stations on the timeline.
// Data first, then the past (the hindsight optimization and its result), the present market
// (facts only, no model), and the risk-aware model on three stations that share one settings strip.
export const SECTIONS = [
  { id: 'explore', num: '01', era: 'Data', name: 'Data', title: 'Explore the data' },
  { id: 'optimization', num: '02', era: 'Past', name: 'Optimization', title: 'Optimization' },
  { id: 'result', num: '03', era: 'Past', name: 'Result', title: 'Result: hindsight benchmark' },
  { id: 'market', num: '04', era: 'Present', name: 'Market today', title: 'Market today' },
  { id: 'trackA', num: '05', era: 'Two tracks', name: 'Track A', title: 'Track A: free hedge, every method' },
  { id: 'trackB', num: '06', era: 'Two tracks', name: 'Track B', title: 'Track B: 50% + margin, every method' },
  { id: 'verdict', num: '07', era: 'Two tracks', name: 'Verdict', title: 'Verdict: which strategy, all things considered' },
  { id: 'plan', num: '08', era: 'Act now', name: 'Plan', title: 'Plan: what to lock in now', model: true },
  { id: 'scenarios', num: '09', era: 'Act now', name: 'Scenarios', title: 'Scenarios: how the plan holds up', model: true },
]
