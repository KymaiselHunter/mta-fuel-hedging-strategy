import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { INK } from '../theme'
import { usd, pct } from '../format'
import { fmtM } from '../riskModel'
import { usePageViews } from '../components/Filters'
import { PLAIN, refName, riskOf, VERDICT_COLOR } from './Tracks'

// Scoreboard: optimization vs prediction on one yardstick (notebook Part 8). Every method acts on MTA's
// 2021-2026 validation months and is scored against what MTA actually paid. Forecast columns (price miss,
// right direction) come from the prediction pages; optimization has no price forecast, so only its decisions
// are scored. Track A = free hedge 0-95%; Track B = MTA's 50% floor + a margin of 0 to +20%.
const FAMILY = { optimization: { label: 'Optimization', color: '#7c3aed' }, smoothing: { label: 'Smoothing', color: '#0891b2' }, 'machine learning': { label: 'Machine learning', color: '#d97706' }, reference: { label: 'Reference', color: INK.muted }, ceiling: { label: 'Hindsight', color: '#059669' } }
const signM = (v) => (v == null ? '–' : `${v >= 0 ? '+' : '−'}${fmtM(Math.abs(v))}`)
const nice = refName

export default function Scoreboard({ data, section, total, next, onNext, setContext }) {
  const T = data.risk_model.tracks
  const perf = Object.fromEntries(T.perf.table.map((r) => [r.model, r]))
  const [track, setTrack] = useState('B')
  const [metric, setMetric] = useState('saved total')
  const [view, setView] = useState('skill')
  const all = T.table.filter((r) => r.track === track)
  const rows = all.filter((r) => r.method !== 'Unhedged')
  const contenders = rows.filter((r) => !['reference', 'ceiling'].includes(r.family))
  const rank = (r) => (['reference', 'ceiling'].includes(r.family) ? '' : view === 'risk' ? contenders.filter((c) => wy(c) > wy(r)).length + 1 : contenders.filter((c) => c[metric] > r[metric]).length + 1)
  const best = (fam) => contenders.filter((r) => r.family === fam).reduce((a, r) => (r[metric] > a[metric] ? r : a))
  const bo = best('optimization'), bm = best('machine learning'), bs = best('smoothing')
  const winner = [bo, bm, bs].reduce((a, r) => (r[metric] > a[metric] ? r : a))
  const beat = contenders.filter((r) => r['saved total'] > 0).length
  const sorted = [...rows].sort((a, b) => b[metric] - a[metric])
  const risk = Object.fromEntries(all.map((r) => [r.method, riskOf(T.months, T.series[track][r.method]?.saved)]))
  const wy = (r) => (risk[r.method] ? risk[r.method].worstYear : -1e12)
  const tableRows = [...all].sort((a, b) => (view === 'risk' ? wy(b) - wy(a) : b[metric] - a[metric]))
  const worse = contenders.filter((r) => r['saved total'] < -5e4).length, lostYear = contenders.filter((r) => wy(r) < -5e4).length
  const views = usePageViews({ setContext, page: 'scoreboard', names: { bars: 'Saved vs MTA, every method', table: 'Forecast skill vs decision skill' } })
  const focus = views.focus
  const mLabel = { 'saved total': 'saved 2021–2026', 'saved 2021-25': 'saved 2021–25', 'saved 2026': 'saved in 2026' }[metric]

  const cards = {
    bars: (
      <Card key="bars" {...views.card('bars')} title="Saved vs MTA"
        sub={`${track === 'A' ? 'Free hedge: each method picks 0–95% coverage' : 'MTA’s 50% floor + a margin of 0 to +20%'} · sorted by ${mLabel} · MTA actual = $0 · striped = knows the future (ceiling)`}
        right={<span onClick={(e) => e.stopPropagation()} style={{ display: 'flex', gap: 6 }}><Chips value={track} onChange={setTrack} options={[{ value: 'A', label: 'Track A' }, { value: 'B', label: 'Track B' }]} /></span>}>
        <div onClick={(e) => e.stopPropagation()} style={{ margin: '2px 0 4px' }}><Chips value={metric} onChange={setMetric} options={[{ value: 'saved total', label: 'Total 2021–26' }, { value: 'saved 2026', label: '2026 only' }]} /></div>
        <Legend items={Object.entries(FAMILY).map(([k, f]) => ({ label: f.label, color: f.color, box: true }))} />
        <Chart fill min={180} data={[{ type: 'bar', orientation: 'h', y: sorted.map((r) => nice(r.method)), x: sorted.map((r) => r[metric] / 1e6),
          marker: { color: sorted.map((r) => (r.method === 'MTA as reported' ? INK.text : FAMILY[r.family].color)), opacity: sorted.map((r) => (r.family === 'ceiling' ? 0.45 : 1)), pattern: { shape: sorted.map((r) => (r.family === 'ceiling' ? '/' : '')) } },
          text: sorted.map((r) => (r.method === 'MTA as reported' ? '$0' : signM(r[metric]))), textposition: 'outside', cliponaxis: false, hovertemplate: '%{y}: %{x:$,.1f}M<extra></extra>' }]}
          layout={{ hovermode: 'closest', margin: { l: 170, r: 50 }, yaxis: { autorange: 'reversed', tickfont: { size: 10.5 } }, xaxis: { range: (() => { const v = sorted.map((r) => r[metric] / 1e6), lo = Math.min(0, ...v), hi = Math.max(0, ...v), pad = (hi - lo) * 0.16; return [lo < 0 ? lo - (hi - lo) * 0.26 : -pad * 0.15, hi + pad] })(), nticks: 4, tickprefix: '$', ticksuffix: 'M', zeroline: true, zerolinecolor: INK.text } }} />
      </Card>
    ),
    table: (
      <Card key="table" {...views.card('table')} title={view === 'risk' ? 'Downside risk vs MTA' : 'Forecast skill vs decision skill'}
        right={<span onClick={(e) => e.stopPropagation()}><Chips value={view} onChange={setView} options={[{ value: 'skill', label: 'Skill' }, { value: 'risk', label: 'Risk' }]} /></span>}
        sub={view === 'risk' ? 'Safest first, ranked by worst calendar year vs MTA (2026 = Jan–Oct) · red = lost money against MTA' : '# = rank among real strategies · every method decides without knowing the future except perfect foresight · optimization makes no price forecast, so it has no price miss'}>
        <div className="scroll">
          <table className="t tight numnowrap">
            <thead>{view === 'risk' ? <tr><th className="num">#</th><th>Method</th><th className="num">Worst month</th><th className="num">Worst year</th><th className="num">Behind</th><th>Verdict</th></tr> : <tr><th className="num">#</th><th>Method</th><th className="num">Price miss</th><th className="num">Right dir.</th><th className="num">2021–25</th><th className="num">2026</th><th className="num">Swing</th></tr>}</thead>
            <tbody>{tableRows.map((r) => {
              const p = perf[r.method]
              return (
                <tr key={r.method} className={r.method === winner.method ? 'hl' : ''} title={PLAIN[r.method] || r.note}>
                  <td className="num" style={{ color: INK.muted }}>{rank(r)}</td>
                  <td style={{ whiteSpace: 'nowrap', fontStyle: r.family === 'ceiling' ? 'italic' : undefined, fontWeight: r.method === 'MTA as reported' ? 700 : undefined }}><span className="fdot" style={{ background: FAMILY[r.family].color }} />{nice(r.method)}</td>
                  {view === 'risk' ? (() => { const k = risk[r.method]; return (<>
                  <td className="num" style={{ color: k && k.worstMonth < -5e4 ? 'var(--bad, #dc2626)' : undefined }}>{k ? signM(k.worstMonth) : '–'}</td>
                  <td className="num" style={{ fontWeight: 700, color: k && k.worstYear < -5e4 ? 'var(--bad, #dc2626)' : undefined }}>{k ? <>{signM(k.worstYear)} <span style={{ color: INK.muted, fontWeight: 400 }}>{k.worstYearLabel.slice(2)}</span></> : '–'}</td>
                  <td className="num">{k ? `${k.lost}/${k.n}` : '–'}</td>
                  <td style={{ whiteSpace: 'nowrap', color: r.method === 'MTA as reported' ? INK.muted : VERDICT_COLOR(k ? k.verdict : 'Worse') }}>{r.method === 'MTA as reported' ? 'baseline' : k ? k.verdict : 'Worse overall'}</td>
                  </>) })() : (<>
                  <td className="num">{p && p['val rmse'] != null ? usd(p['val rmse'], 2) : '–'}</td>
                  <td className="num">{r['right direction'] == null ? '–' : pct(r['right direction'])}</td>
                  <td className="num">{signM(r['saved 2021-25'])}</td>
                  <td className="num" style={{ color: r['saved 2026'] < 0 ? 'var(--bad, #dc2626)' : undefined }}>{signM(r['saved 2026'])}</td>
                  <td className="num">{usd(r['swing $/gal'], 3)}</td>
                  </>)}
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
        <Kpi label="Worse or riskier than MTA" value={`${worse} of ${contenders.length}`} foot={`worse overall · ${lostYear} lost money in some year`} color="#dc2626" />
        <Kpi label="Perfect foresight (ceiling)" value={signM(rows.find((r) => r.family === 'ceiling')[metric])} foot={`knows the future · ${beat} of ${contenders.length} methods beat MTA`} color={FAMILY.ceiling.color} />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,0.8fr) minmax(0,1.2fr)' }}>{cards.bars}{cards.table}</div>
      )}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> In Track {track}, {winner.family === 'optimization' ? `optimization wins: ${nice(bo.method)} saved ${signM(bo[metric])}, ahead of the best machine-learning model (${nice(bm.method)}, ${signM(bm[metric])})` : `${nice(bm.method)} saved the most (${signM(bm[metric])}), ahead of the best optimization (${nice(bo.method)}, ${signM(bo[metric])})`}. Better price forecasts did not mean better decisions: no model beat the hedge price on forecasting, yet several beat MTA in dollars by calling the direction.
      </Takeaway>
    </>
  )
}
