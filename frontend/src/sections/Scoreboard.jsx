import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { INK } from '../theme'
import { usd, pct } from '../format'
import { fmtM } from '../riskModel'
import { usePageViews } from '../components/Filters'
import { PLAIN } from './Tracks'

// Scoreboard: optimization vs prediction on one yardstick (notebook Part 8). Every method acts on MTA's
// 2021-2026 validation months and is scored against what MTA actually paid. Forecast columns (price miss,
// right direction) come from the prediction pages; optimization has no price forecast, so only its decisions
// are scored. Track A = free hedge 0-95%; Track B = MTA's 50% floor + a margin of 0 to +20%.
const FAMILY = { optimization: { label: 'Optimization', color: '#7c3aed' }, smoothing: { label: 'Smoothing', color: '#0891b2' }, 'machine learning': { label: 'Machine learning', color: '#d97706' }, reference: { label: 'Reference', color: INK.muted }, ceiling: { label: 'Hindsight', color: '#059669' } }
const signM = (v) => (v == null ? '–' : `${v >= 0 ? '+' : '−'}${fmtM(Math.abs(v))}`)
const nice = (n) => n.replace('cheapest on average', 'cheapest').replace(' (12 months)', '')

export default function Scoreboard({ data, section, total, next, onNext, setContext }) {
  const T = data.risk_model.tracks
  const perf = Object.fromEntries(T.perf.table.map((r) => [r.model, r]))
  const [track, setTrack] = useState('B')
  const [metric, setMetric] = useState('saved total')
  const rows = T.table.filter((r) => r.track === track && r.method !== 'MTA as reported' && r.method !== 'Unhedged')
  const contenders = rows.filter((r) => !['reference', 'ceiling'].includes(r.family))
  const best = (fam) => contenders.filter((r) => r.family === fam).reduce((a, r) => (r[metric] > a[metric] ? r : a))
  const bo = best('optimization'), bm = best('machine learning'), bs = best('smoothing')
  const winner = [bo, bm, bs].reduce((a, r) => (r[metric] > a[metric] ? r : a))
  const beat = contenders.filter((r) => r['saved total'] > 0).length
  const sorted = [...rows].sort((a, b) => b[metric] - a[metric])
  const views = usePageViews({ setContext, page: 'scoreboard', names: { bars: 'Saved vs MTA, every method', table: 'Forecast skill vs decision skill' } })
  const focus = views.focus
  const mLabel = { 'saved total': 'saved 2021–2026', 'saved 2021-25': 'saved 2021–25', 'saved 2026': 'saved in 2026' }[metric]

  const cards = {
    bars: (
      <Card key="bars" {...views.card('bars')} title={`Saved vs what MTA paid · Track ${track}`}
        sub={`${track === 'A' ? 'Free hedge: each method picks 0–95% coverage' : 'MTA’s 50% floor + a margin of 0 to +20%'} · validation months only · bars sorted by ${mLabel}`}
        right={<span onClick={(e) => e.stopPropagation()} style={{ display: 'flex', gap: 6 }}><Chips value={track} onChange={setTrack} options={[{ value: 'A', label: 'Track A' }, { value: 'B', label: 'Track B' }]} />
          <Chips value={metric} onChange={setMetric} options={[{ value: 'saved total', label: 'Total' }, { value: 'saved 2026', label: '2026' }]} /></span>}>
        <Legend items={Object.entries(FAMILY).map(([k, f]) => ({ label: f.label, color: f.color, box: true }))} />
        <Chart fill min={180} data={[{ type: 'bar', orientation: 'h', y: sorted.map((r) => nice(r.method)), x: sorted.map((r) => r[metric] / 1e6),
          marker: { color: sorted.map((r) => FAMILY[r.family].color), opacity: sorted.map((r) => (r.family === 'ceiling' ? 0.45 : 1)) },
          text: sorted.map((r) => signM(r[metric])), textposition: 'outside', cliponaxis: false, hovertemplate: '%{y}: %{x:$,.1f}M<extra></extra>' }]}
          layout={{ hovermode: 'closest', margin: { l: 170, r: 50 }, yaxis: { autorange: 'reversed', tickfont: { size: 10.5 } }, xaxis: { tickprefix: '$', ticksuffix: 'M', zeroline: true, zerolinecolor: INK.text } }} />
      </Card>
    ),
    table: (
      <Card key="table" {...views.card('table')} title="Forecast skill vs decision skill"
        sub="Price miss and right direction come from the prediction pages (validation) · optimization makes no price forecast, so it is judged only by its decisions · hover a name for what it does">
        <div className="scroll">
          <table className="t tight numnowrap">
            <thead><tr><th>Method</th><th className="num">Price miss</th><th className="num">Right dir.</th><th className="num">2021–25</th><th className="num">2026</th><th className="num">Swing</th></tr></thead>
            <tbody>{sorted.map((r) => {
              const p = perf[r.method]
              return (
                <tr key={r.method} className={r.method === winner.method ? 'hl' : ''} title={PLAIN[r.method] || r.note}>
                  <td><span className="fdot" style={{ background: FAMILY[r.family].color }} />{nice(r.method)}</td>
                  <td className="num">{p && p['val rmse'] != null ? usd(p['val rmse'], 2) : '–'}</td>
                  <td className="num">{r['right direction'] == null ? '–' : pct(r['right direction'])}</td>
                  <td className="num">{signM(r['saved 2021-25'])}</td>
                  <td className="num" style={{ color: r['saved 2026'] < 0 ? 'var(--bad, #dc2626)' : undefined }}>{signM(r['saved 2026'])}</td>
                  <td className="num">{usd(r['swing $/gal'], 3)}</td>
                </tr>
              )
            })}</tbody>
          </table>
        </div>
        <div className="note" style={{ marginTop: 6 }}>Price miss = average $/gal error forecasting the diesel price (the hedge price itself misses {usd(perf['Hedge price is right (baseline)']['val rmse'], 2)}). Swing = month-to-month spread of the cost per gallon, lower = steadier.</div>
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook Part 8 · validation 2021–26</span>}
        lede="Optimization vs prediction on one yardstick: every method makes MTA’s hedging decisions on months it never trained on, and is scored in dollars against what MTA actually paid."
        right={<span className="pill">{T.months.length} validation months · Track {track}</span>} />
      <div className="kpis">
        <Kpi label="Best overall" value={signM(winner[metric])} foot={`${nice(winner.method)} · ${mLabel}`} color={FAMILY[winner.family].color} highlight />
        <Kpi label="Best optimization" value={signM(bo[metric])} foot={nice(bo.method)} color={FAMILY.optimization.color} />
        <Kpi label="Best machine learning" value={signM(bm[metric])} foot={nice(bm.method)} color={FAMILY['machine learning'].color} />
        <Kpi label="Best smoothing" value={signM(bs[metric])} foot={nice(bs.method)} color={FAMILY.smoothing.color} />
        <Kpi label="Methods that beat MTA" value={`${beat} of ${contenders.length}`} foot="over 2021–2026" />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.05fr)' }}>{cards.bars}{cards.table}</div>
      )}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> In Track {track}, {winner.family === 'optimization' ? `optimization wins: ${nice(bo.method)} saved ${signM(bo[metric])}, ahead of the best machine-learning model (${nice(bm.method)}, ${signM(bm[metric])})` : `${nice(bm.method)} saved the most (${signM(bm[metric])}), ahead of the best optimization (${nice(bo.method)}, ${signM(bo[metric])})`}. Better price forecasts did not mean better decisions: no model beat the hedge price on forecasting, yet several beat MTA in dollars by calling the direction.
      </Takeaway>
    </>
  )
}
