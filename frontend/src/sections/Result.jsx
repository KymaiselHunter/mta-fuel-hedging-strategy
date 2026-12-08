import Chart from '../components/Chart'
import { Card, HBar, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { POLICY, INK, HINDSIGHT_ORDER as ORDER } from '../theme'
import { usd, pct, monthLong, toDate } from '../format'

// 03 · Result: what the hindsight optimization (02) is worth compared with the simple rules.
// Only unhedged, constant 50%, MTA actual and perfect foresight appear here. All values are notebook values;
// "share captured" and "gap" are plain differences of those values.
export default function Result({ data, section, total, next, onNext }) {
  const { months, averages } = data.hindsight
  const x = months.map((m) => toDate(m.month))
  const gap = averages.reported - averages.optimum
  const captured = (k) => (averages.unhedged - averages[k]) / (averages.unhedged - averages.optimum)

  const costTraces = ORDER.map((k) => ({
    x, y: months.map((m) => m[k]), name: POLICY[k].label, type: 'scatter', mode: 'lines',
    line: { color: POLICY[k].color, width: 2, dash: POLICY[k].dash }, hovertemplate: '%{y:$.3f}',
  }))
  const worstGap = months.reduce((a, b) => (b.reported - b.optimum > a.reported - a.optimum ? b : a))

  return (
    <>
      <SectionHead section={section} total={total} lede="What the optimization would have saved, compared with not hedging and with a constant 50%"
        tag={<span className="tag hind">Hindsight</span>}
        right={<span className="pill">{monthLong(data.meta.first_month)} – {monthLong(data.meta.last_month)} · {months.length} months</span>} />
      <div className="banner hind"><b>Benchmark, not a strategy.</b> The optimum uses prices that were unknown when hedges were placed. It shows the ceiling on what hedging could have done, not savings MTA could have achieved.</div>
      <div className="kpis">
        {ORDER.map((k) => <Kpi key={k} label={POLICY[k].label} value={usd(averages[k], 4)} foot="avg cost per gallon, equal-month" color={POLICY[k].color} highlight={k === 'optimum'} />)}
        <Kpi label="Reported vs optimum" value={usd(gap, 3)} foot="per gallon, hindsight gap" />
      </div>

      <div className="grid g-2-1 fill" style={{ flexGrow: 1.15 }}>
        <Card title="Modeled cost per gallon by policy" sub="Equal-month modeled cost · hover a month to compare policies">
          <Legend items={ORDER.map((k) => ({ label: POLICY[k].label, color: POLICY[k].color, dash: !!POLICY[k].dash }))} />
          <Chart fill min={140} data={costTraces} layout={{ yaxis: { tickprefix: '$', tickformat: '.2f' } }} />
        </Card>
        <Card title="Share of the possible saving captured" sub="(unhedged − policy) ÷ (unhedged − perfect foresight)">
          <div style={{ marginTop: 6 }}>
            {['constant_50', 'reported', 'optimum'].map((k) => (
              <HBar key={k} label={POLICY[k].label} value={captured(k)} max={1} color={POLICY[k].color} strong={k === 'optimum'}
                right={<>{pct(captured(k))}&nbsp;&nbsp;<span style={{ color: INK.muted, fontWeight: 500 }}>saves {usd(averages.unhedged - averages[k], 3)}/gal</span></>} />
            ))}
          </div>
          <div className="note" style={{ marginTop: 4 }}>
            Unhedged is 0%. Constant 50% and MTA's own coverage land within {usd(Math.abs(averages.reported - averages.constant_50), 3)} of each other,
            {captured('reported') < 0.5 && captured('constant_50') < 0.5 ? ' and both capture under half of what perfect information would have saved.' : ` and capture ${pct(captured('constant_50'))} and ${pct(captured('reported'))} of what perfect information would have saved.`}
          </div>
        </Card>
      </div>

      <div className="grid g-1-1 fill">
        <Card title="Coverage: MTA reported vs hindsight optimum" sub="Bars: what MTA hedged. Diamonds: the optimum, always 0% or 100% (ask the assistant why).">
          <Legend items={[{ label: 'Reported coverage', color: POLICY.reported.color, box: true }, { label: 'Hindsight optimum', color: POLICY.optimum.color, box: true }]} />
          <Chart fill min={110} data={[
            { x, y: months.map((m) => m.reported_coverage), name: 'Reported coverage', type: 'bar', marker: { color: POLICY.reported.color }, hovertemplate: '%{y:.0%}' },
            { x, y: months.map((m) => m.optimum_coverage), name: 'Hindsight optimum', type: 'scatter', mode: 'markers',
              marker: { symbol: 'diamond', size: 10, color: POLICY.optimum.color, line: { color: INK.card, width: 1.5 } }, hovertemplate: '%{y:.0%}' },
          ]} layout={{ yaxis: { tickformat: '.0%', range: [0, 1.1] } }} />
        </Card>
        <Card title="Each month's gap to perfect foresight" sub={`Extra $/gal paid vs the optimum · largest for MTA: ${monthLong(worstGap.month)} (+${usd(worstGap.reported - worstGap.optimum, 3)})`}>
          <Legend items={[{ label: 'MTA actual', color: POLICY.reported.color, box: true }, { label: 'Constant 50%', color: POLICY.constant_50.color, box: true }]} />
          <Chart fill min={110} data={['reported', 'constant_50'].map((k) => ({
            x, y: months.map((m) => m[k] - m.optimum), name: POLICY[k].label, type: 'bar', marker: { color: POLICY[k].color }, hovertemplate: '+%{y:$.3f}/gal',
          }))} layout={{ barmode: 'group', bargap: 0.2, yaxis: { tickprefix: '$', tickformat: '.2f' } }} />
        </Card>
      </div>
      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> Perfect foresight beats MTA's reported coverage by {usd(gap)}/gal, but no real hedger can see the future. The final Backtest station checks how close a real model gets.
      </Takeaway>
    </>
  )
}
