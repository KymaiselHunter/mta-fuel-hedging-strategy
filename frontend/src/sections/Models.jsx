import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { INK } from '../theme'
import { usd, pct, monthLong, toDate } from '../format'
import { usePageViews } from '../components/Filters'

// Model performance (notebook Part 8, risk_model.tracks.perf). Each forecast predicts the diesel price a fuel
// month will pay, at the moment MTA had to decide (~12 months ahead). Scored like a regression, in $/gal:
//   Train    = a model fit on 2012-2025, scored on those same months (in-sample)
//   Backtest = the 2021-2025 MTA months, walk-forward (each month predicted only from what was known then)
//   Test     = the held-out 2026 months, walk-forward
// Baseline: "the hedge price is right" (no change), the futures market's own forecast.
export const FAM_COLOR = { baseline: INK.muted, smoothing: '#0891b2', 'machine learning': '#d97706' }
export const PLAIN = {
  'Hedge price is right (baseline)': 'assumes diesel will cost what the futures market charges today',
  'Moving average (12 months)': 'smoothing: next price = the average of the last 12 months',
  'Exponential smoothing': 'smoothing: a weighted average of past prices, newest months count most',
  'Linear regression': 'a straight-line fit on 5 market signals (momentum, volatility, price level, futures gap)',
  'Logistic regression': 'a classifier: only predicts up or down, with a probability',
  'k-nearest neighbours': 'finds the 15 most similar past months and averages what happened next',
  'Decision tree': 'splits past months into groups by simple yes/no rules on the signals',
  'Neural network': '8 hidden neurons learning curved patterns in the same signals',
}
const short = (n) => n.replace(' (baseline)', '').replace('Hedge price is right', 'Hedge price (baseline)').replace('Moving average (12 months)', 'Moving average')

export default function Models({ data, section, total, next, onNext, setContext }) {
  const T = data.risk_model.tracks
  const P = T.perf
  const rows = P.table
  const reg = rows.filter((r) => r['train rmse'] != null || r['backtest rmse'] != null)
  const base = rows.find((r) => r.family === 'baseline')
  const mlReg = reg.filter((r) => r.family !== 'baseline')
  const bestBack = mlReg.reduce((a, r) => (r['backtest rmse'] < a['backtest rmse'] ? r : a))
  const bestHit = rows.filter((r) => r.family !== 'baseline').reduce((a, r) => (r['backtest hit'] > a['backtest hit'] ? r : a))
  const nn = rows.find((r) => r.model === 'Neural network')
  const beatBase = mlReg.filter((r) => r['backtest rmse'] < base['backtest rmse']).length
  const [pick, setPick] = useState(bestBack.model)
  const [tab, setTab] = useState('error')
  const [view, setView] = useState('line')
  const sel = P.pred[pick] ? pick : bestBack.model
  const x = T.months.map(toDate)
  const testAt = toDate(T.test_from)
  const views = usePageViews({ setContext, page: 'models', names: { board: 'Scoreboard: train vs test', fit: 'Predicted vs actual diesel price' } })
  const focus = views.focus
  const f = (v, d = 2) => (v == null ? '–' : usd(v, d))
  const r2 = (v) => (v == null ? '–' : v.toFixed(2))
  const pc = (v) => (v == null ? '–' : pct(v))
  const shade = [{ type: 'rect', xref: 'x', yref: 'paper', x0: testAt, x1: x.at(-1), y0: 0, y1: 1, fillcolor: INK.faint, opacity: 0.18, line: { width: 0 } }]
  const col = (r) => FAM_COLOR[r.family]

  const fitViews = {
    line: {
      sub: `What ${short(sel)} predicted each month would cost, at decision time, vs what diesel actually cost · shaded: ${monthLong(T.test_from)} on, held out (test)`,
      legend: [{ label: 'Actual diesel', color: INK.text }, { label: `${short(sel)} predicted`, color: FAM_COLOR[rows.find((r) => r.model === sel).family] }, { label: 'Hedge price (baseline)', color: INK.muted, dash: true }],
      chart: [
        { x, y: P.actual, type: 'scatter', mode: 'lines', name: 'Actual', line: { color: INK.text, width: 2.2 }, hovertemplate: 'actual %{y:$.2f}<extra></extra>' },
        { x, y: P.pred[sel], type: 'scatter', mode: 'lines', name: 'Predicted', line: { color: FAM_COLOR[rows.find((r) => r.model === sel).family], width: 2.2 }, hovertemplate: 'predicted %{y:$.2f}<extra></extra>' },
        { x, y: P.hedge, type: 'scatter', mode: 'lines', name: 'Hedge price', line: { color: INK.muted, width: 1.4, dash: 'dot' }, hovertemplate: 'hedge price %{y:$.2f}<extra></extra>' },
      ],
      layout: { yaxis: { tickprefix: '$', tickformat: '.2f' }, hovermode: 'x unified', shapes: shade,
        annotations: [{ xref: 'x', yref: 'paper', x: testAt, y: 1, text: 'test', showarrow: false, xanchor: 'left', yanchor: 'top', font: { size: 10, color: INK.muted } }] },
    },
    bars: {
      sub: 'Average miss in $/gal (RMSE, lower is better) · train = on its own training data, backtest = 2021–25 walk-forward, test = 2026 · a big jump from train to test = overfitting',
      legend: [{ label: 'Train', color: '#94a3b8', box: true }, { label: 'Backtest 2021–25', color: '#2563eb', box: true }, { label: 'Test 2026', color: '#dc2626', box: true }],
      chart: [['train', '#94a3b8', 'Train'], ['backtest', '#2563eb', 'Backtest'], ['test', '#dc2626', 'Test']].map(([k, c, n]) => ({
        x: reg.map((r) => short(r.model).replace(' (baseline)', '<br>(baseline)').replace('k-nearest neighbours', 'KNN').replace(/ (regression|network|tree|smoothing|average)$/, '<br>$1')), y: reg.map((r) => r[`${k} rmse`]), type: 'bar', name: n, marker: { color: c },
        hovertemplate: `${n}: %{y:$.2f}/gal<extra></extra>` })),
      layout: { barmode: 'group', hovermode: 'closest', yaxis: { tickprefix: '$', tickformat: '.2f' }, xaxis: { tickfont: { size: 10 } } },
    },
    scatter: {
      sub: `${short(sel)}: each dot is a month · on the diagonal = perfect forecast · gray = training months (in-sample), colored = 2021–26 walk-forward`,
      legend: [{ label: 'Train (in-sample)', color: '#94a3b8', box: true }, { label: '2021–26 walk-forward', color: FAM_COLOR[rows.find((r) => r.model === sel).family], box: true }],
      chart: (() => {
        const lo = Math.min(...P.actual, ...P.train_actual), hi = Math.max(...P.actual, ...P.train_actual)
        return [
          { x: [lo, hi], y: [lo, hi], type: 'scatter', mode: 'lines', line: { color: INK.faint, dash: 'dash', width: 1 }, hoverinfo: 'skip' },
          ...(P.train_pred[sel] ? [{ x: P.train_actual, y: P.train_pred[sel], type: 'scatter', mode: 'markers', marker: { color: '#94a3b8', size: 5, opacity: 0.6 }, hovertemplate: 'actual %{x:$.2f} · predicted %{y:$.2f}<extra>train</extra>' }] : []),
          { x: P.actual, y: P.pred[sel], type: 'scatter', mode: 'markers', marker: { color: FAM_COLOR[rows.find((r) => r.model === sel).family], size: 7 }, hovertemplate: 'actual %{x:$.2f} · predicted %{y:$.2f}<extra>walk-forward</extra>' },
        ]
      })(),
      layout: { hovermode: 'closest', xaxis: { title: { text: 'Actual $/gal', font: { size: 10 } }, tickprefix: '$', tickformat: '.1f' }, yaxis: { title: { text: 'Predicted $/gal', font: { size: 10 } }, tickprefix: '$', tickformat: '.1f' } },
    },
  }
  const V = fitViews[view]

  const cards = {
    board: (
      <Card key="board" {...views.card('board')} title="Scoreboard: train vs test"
        sub={tab === 'error' ? 'Average miss in $/gal (RMSE) and R² (1 = perfect, 0 = no better than the average, below 0 = worse) · click a row to chart it' : 'Right direction = called whether diesel would end above or below the hedge price · AUC = how well it ranks up vs down months (0.5 = coin flip)'}
        right={<span onClick={(e) => e.stopPropagation()}><Chips value={tab} onChange={setTab} options={[{ value: 'error', label: 'Error ($/gal)' }, { value: 'dir', label: 'Direction' }]} /></span>}>
        <div className="scroll">
          <table className="t tight numnowrap">
            <thead>{tab === 'error'
              ? <tr><th>Model</th><th className="num">Train</th><th className="num">Backtest</th><th className="num">Test</th><th className="num">R² train</th><th className="num">R² backtest</th></tr>
              : <tr><th>Model</th><th className="num">Train</th><th className="num">Backtest</th><th className="num">Test</th><th className="num">AUC train</th><th className="num">AUC backtest</th></tr>}</thead>
            <tbody>{rows.map((r) => (
              <tr key={r.model} className={r.model === sel ? 'hl' : ''} style={{ cursor: P.pred[r.model] ? 'pointer' : 'default' }} title={PLAIN[r.model]}
                onClick={() => P.pred[r.model] && setPick(r.model)}>
                <td><span className="fdot" style={{ background: col(r) }} />{short(r.model)}</td>
                {tab === 'error' ? (<>
                  <td className="num">{f(r['train rmse'])}</td>
                  <td className="num" style={{ fontWeight: 700, color: r['backtest rmse'] != null && r['backtest rmse'] < base['backtest rmse'] ? 'var(--good, #059669)' : undefined }}>{f(r['backtest rmse'])}</td>
                  <td className="num">{f(r['test rmse'])}</td>
                  <td className="num">{r2(r['train r2'])}</td>
                  <td className="num" style={{ color: r['backtest r2'] < 0 ? 'var(--bad, #dc2626)' : undefined }}>{r2(r['backtest r2'])}</td>
                </>) : (<>
                  <td className="num">{pc(r['train hit'])}</td>
                  <td className="num" style={{ fontWeight: 700 }}>{pc(r['backtest hit'])}</td>
                  <td className="num">{pc(r['test hit'])}</td>
                  <td className="num">{r2(r['train auc'])}</td>
                  <td className="num">{r2(r['backtest auc'])}</td>
                </>)}
              </tr>
            ))}</tbody>
          </table>
        </div>
        <div className="note" style={{ marginTop: 6 }}>
          <b>{short(sel)}</b>: {PLAIN[sel]}. {tab === 'error' ? 'Logistic regression only predicts up or down, so it has no $/gal error; see Direction.' : `Test is ${T.months.filter((m) => m >= T.test_from).length} months that all went the same way, so the test AUC can’t be computed.`}
        </div>
      </Card>
    ),
    fit: (
      <Card key="fit" {...views.card('fit')} title={view === 'bars' ? 'Error by model: train vs backtest vs test' : `Predicted vs actual: ${short(sel)}`} sub={V.sub}
        right={<span onClick={(e) => e.stopPropagation()}><Chips value={view} onChange={setView} options={[{ value: 'line', label: 'Over time' }, { value: 'bars', label: 'Train vs test' }, { value: 'scatter', label: 'Scatter' }]} /></span>}>
        <Legend items={V.legend} />
        <Chart fill min={150} data={V.chart} layout={V.layout} />
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook Part 8 · train / test</span>}
        lede="Before any hedging, how good is each forecast? Every model predicts the diesel price a month will pay, at the time MTA had to decide, and is scored in $/gal on training data and on months it never saw."
        right={<span className="pill">{T.rows} monthly decisions since {T.first.slice(0, 4)} · test: {monthLong(T.test_from)} on</span>} />
      <div className="kpis">
        <Kpi label="Baseline: trust the hedge price" value={`${usd(base['backtest rmse'], 2)}/gal`} foot={`average miss 2021–25 · ${usd(base['test rmse'], 2)} in 2026`} color={INK.muted} highlight />
        <Kpi label="Best model, backtest" value={`${usd(bestBack['backtest rmse'], 2)}/gal`} foot={`${short(bestBack.model)} · R² ${r2(bestBack['backtest r2'])}`} color={col(bestBack)} />
        <Kpi label="Models that beat the baseline" value={`${beatBase} of ${mlReg.length}`} foot="on 2021–25 error, walk-forward" />
        <Kpi label="Neural network overfits" value={`R² ${r2(nn['train r2'])} → ${r2(nn['backtest r2'])}`} foot="on its training data → on new months" color={FAM_COLOR['machine learning']} />
        <Kpi label="Best at direction" value={pc(bestHit['backtest hit'])} foot={`${short(bestHit.model)} · up or down, 2021–25`} color={col(bestHit)} />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.1fr)' }}>{cards.board}{cards.fit}</div>
      )}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> {beatBase === 0 ? 'No model forecast the price better than simply trusting the hedge price' : `${beatBase} of ${mlReg.length} models forecast the price better than trusting the hedge price`} (miss {usd(base['backtest rmse'], 2)}/gal in 2021–25). The models fit their training data well and then miss on new months: the neural network goes from R² {r2(nn['train r2'])} to {r2(nn['backtest r2'])}. Calling the direction is easier: {short(bestHit.model)} got {pc(bestHit['backtest hit'])} right, and direction is what decides a hedge. Next: what each method would have hedged, and whether it beat MTA.
      </Takeaway>
    </>
  )
}
