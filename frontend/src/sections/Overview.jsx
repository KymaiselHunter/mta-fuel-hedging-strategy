import { Card, Kpi, SectionHead, Takeaway } from '../components/ui'
import { INK, SERIES } from '../theme'
import { usd, pct, mgal } from '../format'
import { fmtM } from '../riskModel'
import { SECTIONS } from '../sections'

// Overview: the question, why it matters, and the road through the dashboard, each stop with its one-line answer.
const signM = (v) => `${v >= 0 ? '+' : '−'}${fmtM(Math.abs(v))}`

export default function Overview({ data, section, total, next, onNext, onGo }) {
  const rm = data.risk_model
  const T = rm.tracks
  const P = Object.fromEntries(T.perf.table.map((r) => [r.model, r]))
  const row = (tr, m) => T.table.find((r) => r.track === tr && r.method === m)
  const real = (tr) => T.table.filter((r) => r.track === tr && !['reference', 'ceiling'].includes(r.family))
  const best = (tr) => real(tr).reduce((a, r) => (r['saved total'] > a['saved total'] ? r : a))
  const gallons = rm.months.reduce((a, m) => a + m.expected, 0)
  const base = P['Hedge price is right (baseline)']['val rmse']
  const bestModel = T.perf.table.filter((r) => r['val rmse'] != null && !r.model.startsWith('Hedge')).reduce((a, r) => (r['val rmse'] < a['val rmse'] ? r : a))
  const bB = best('B'), ceilB = row('B', 'Perfect foresight')
  const at = (id) => SECTIONS.findIndex((s) => s.id === id)

  const steps = [
    { id: 'explore', q: 'What happened?', a: `MTA hedged about half its diesel from 2021 to 2026. Hedging saved money in the big 2022 and 2026 spikes and cost a little in calm months.` },
    { id: 'optimization', q: 'What was the best possible?', a: 'An optimizer that knows the real prices picks the cheapest hedge. It is a ceiling, not a strategy: nobody knows the future.', also: 'result' },
    { id: 'market', q: 'Where do we stand today?', a: `Diesel is ${usd(rm.settings.spot)}/gal. Four price scenarios (Hedge price, Bear, Bull, Flat) show what the next 12 months could cost.` },
    { id: 'models', q: 'Can models predict the price?', a: `No. Trusting the market’s hedge price misses by ${usd(base)}/gal; the best model (${bestModel.model.toLowerCase()}) misses by ${usd(bestModel['val rmse'])}.` },
    { id: 'riskopt', q: 'Can we decide without a forecast?', a: 'Yes: a risk-aware optimizer plans for 2,000 possible price paths and trades the average bill against a bad year.' },
    { id: 'scoreboard', q: 'Which method saves the most?', a: `Optimization with the market’s prices: ${bB.method.toLowerCase()} saved ${signM(bB['saved total'])} vs MTA with a 50% floor, on months no model trained on.` },
    { id: 'plan', q: 'So what should MTA do next year?', a: 'Pick any method and see, month by month, how much it locked in compared with MTA and when that helped or cost money.' },
  ]
  const words = [
    ['Hedge', 'locking in today the price of fuel MTA will burn later.'],
    ['Hedge price', 'the locked-in price (a swap, which works like a futures contract): the market’s own price for future diesel.'],
    ['Coverage', 'the share of a month’s fuel that is locked in. MTA aims for about 50%.'],
    ['Saved vs MTA', 'what a method’s bill would have been, minus what MTA actually paid. MTA itself = $0.'],
    ['Train / validation', 'models learn from 2012–2020 and are judged on 2021–2026, months they never saw.'],
    ['Perfect foresight', 'knows the future. Shown only as the ceiling of what was possible.'],
  ]

  return (
    <>
      <SectionHead section={section} total={total} lede="MTA buys diesel for buses every month. Should it lock in more of the price ahead of time, less, or keep doing what it does? Seven stops answer that, in order."
        right={<span className="pill">NYIT BUSA 630 · Decision making &amp; prediction</span>} />
      <div className="kpis">
        <Kpi label="Diesel, next 12 months" value={`${mgal(gallons, 0)} gal`} foot="what MTA expects to burn" color={SERIES.spot} highlight />
        <Kpi label="MTA’s policy" value="≈ 50%" foot="of each month’s fuel locked in" />
        <Kpi label="Spot diesel today" value={`${usd(rm.settings.spot)}/gal`} foot="NY Harbor, the price MTA is exposed to" />
        <Kpi label="Best real method vs MTA" value={signM(bB['saved total'])} foot={`${bB.method} · 50% floor · 2021–26`} color="#7c3aed" />
        <Kpi label="Perfect foresight (ceiling)" value={signM(ceilB['saved total'])} foot="knows the future · can’t be reached" color="#059669" />
      </div>
      <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1.5fr) minmax(0,1fr)' }}>
        <Card title="The road through this dashboard" sub="Click a stop to go there · each line is that page’s answer">
          <ol className="road">
            {steps.map((s, i) => {
              const sec = SECTIONS[at(s.id)]
              return (
                <li key={s.id} onClick={() => onGo(at(s.id))} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onGo(at(s.id))}>
                  <span className="road-n">{i + 1}</span>
                  <div><div className="road-q"><b>{s.q}</b> <span className="road-era">{sec.era} · {sec.name}{s.also ? ` + ${SECTIONS[at(s.also)].name}` : ''}</span></div>
                    <div className="road-a">{s.a}</div></div>
                </li>
              )
            })}
          </ol>
        </Card>
        <Card title="Words you will see" sub="The same terms are used on every page">
          <dl className="gloss">
            {words.map(([w, d]) => <div key={w}><dt>{w}</dt><dd>{d}</dd></div>)}
          </dl>
        </Card>
      </div>
      <Takeaway next={next} onNext={onNext}>
        <b>The short answer.</b> No model forecasts diesel better than the market’s own hedge price, so better guessing is not the way to save. Using the market’s prices to decide how much extra to lock in is: with MTA’s 50% kept as a floor, it beat MTA by {signM(bB['saved total'])} on 2021–2026, out of a possible {signM(ceilB['saved total'])}.
      </Takeaway>
    </>
  )
}
