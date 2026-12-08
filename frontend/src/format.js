export const usd = (v, d = 2) => (v == null ? '–' : `${v < 0 ? '−' : ''}$${Math.abs(v).toFixed(d)}`)
export const pct = (v, d = 0) => (v == null ? '–' : `${(v * 100).toFixed(d)}%`)
export const mgal = (v, d = 1) => (v == null ? '–' : `${(v / 1e6).toFixed(d)}M`)
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const monthLabel = (ym) => { const [y, m] = ym.split('-'); return `${MONTHS[+m - 1]} '${y.slice(2)}` }
export const monthLong = (ym) => { const [y, m] = ym.split('-'); return `${MONTHS[+m - 1]} ${y}` }
export const toDate = (ym) => `${ym}-01`
