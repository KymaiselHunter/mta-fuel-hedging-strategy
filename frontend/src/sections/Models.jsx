import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { INK } from '../theme'
import { usd, pct, toDate } from '../format'
import { usePageViews } from '../components/Filters'

// Forecasts (notebook Part 8, risk_model.tracks.perf). Each forecast predicts the diesel price a fuel month will
// pay, at the moment MTA had to decide (~12 months ahead). Every model is fit once on the training months
// (2012-2020) and judged on the validation months (MTA's 2021-2026), scored like a regression in $/gal.
// Baseline: "the hedge price is right" (no change), the futures market's own forecast.
export const FAM_COLOR = { baseline: INK.muted, smoothing: '#0891b2', 'machine learning': '#d97706', optimization: '#7c3aed' }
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
export const short = (n) => n.replace('Hedge price is right (baseline)', 'Hedge price (baseline)').replace('Moving average (12 months)', 'Moving average')
const TRAIN_C = '#94a3b8', VAL_C = '#2563eb'

export default function Models({ data, section, total, next, onNext, setContext }) {
  const T = data.risk_model.tracks
  const P = T.perf
  const rows = P.table
  const reg = rows.filter((r) => r['val rmse'] != null)
  const base = rows.find((r) => r.family === 'baseline')
  const mlReg = reg.filter((r) => r.family !== 'baseline')
  const bestVal = mlReg.reduce((a, r) => (r['val rmse'] < a['val rmse'] ? r : a))
  const bestHit = rows.filter((r) => r.family !== 'baseline').reduce((a, r) => (r['val hit'] > a['val hit'] ? r : a))
  const nn = rows.find((r) => r.model === 'Neural network')
  const beatBase = mlReg.filter((r) => r['val rmse'] < base['val rmse']).length
  const [pick, setPick] = useState(bestVal.model)
  const [tab, setTab] = useState('error')
  const [view, setView] = useState('line')
  const sel = P.pred[pick] ? pick : bestVal.model
  const selC = FAM_COLOR[rows.find((r) => r.model === sel).family]
  const xv = T.months.map(toDate), xt = P.train_months.map(toDate)
  const views = usePageViews({ setContext, page: 'models', names: { board: 'Scoreboard: train vs validation', fit: 'Predicted vs actual diesel price' } })
  const focus = views.focus
  const f = (v, d = 2) => (v == null ? '–' : usd(v, d))
  const r2 = (v) => (v == null ? '–' : v.toFixed(2))
  const pc = (v) => (v == null ? '–' : pct(v))
  const col = (r) => FAM_COLOR[r.family]
  const lbl = (y, t) => ({ xref: 'paper', yref: 'paper', x: 0, y, text: t, showarrow: false, xanchor: 'left', yanchor: 'bottom', font: { size: 10.5, color: INK.text } })
  const ax = { gridcolor: INK.grid, zeroline: false, linecolor: 'rgba(0,0,0,0)', automargin: true, tickprefix: '$', tickformat: '.2f' }

  const fitViews = {
    line: {
      sub: `${short(sel)}: what it predicted each month would cost, at decision time, vs what diesel actually cost · top: training months it learned from · bottom: validation months it never saw`,
      legend: [{ label: 'Actual diesel', color: INK.text }, { label: `${short(sel)} predicted`, color: selC }, { label: 'Hedge price (baseline)', color: INK.muted, dash: true }],
      chart: [
        { x: xt, y: P.train_actual, type: 'scatter', mode: 'lines', line: { color: INK.text, width: 1.8 }, xaxis: 'x', yaxis: 'y', hovertemplate: 'actual %{y:$.2f}<extra></extra>' },
        { x: xt, y: P.train_pred[sel], type: 'scatter', mode: 'lines', line: { color: selC, width: 1.8 }, xaxis: 'x', yaxis: 'y', hovertemplate: 'predicted %{y:$.2f}<extra></extra>' },
        { x: xt, y: P.train_hedge, type: 'scatter', mode: 'lines', line: { color: INK.muted, width: 1.2, dash: 'dot' }, xaxis: 'x', yaxis: 'y', hovertemplate: 'hedge %{y:$.2f}<extra></extra>' },
        { x: xv, y: P.actual, type: 'scatter', mode: 'lines', line: { color: INK.text, width: 2 }, xaxis: 'x2', yaxis: 'y2', hovertemplate: 'actual %{y:$.2f}<extra></extra>' },
        { x: xv, y: P.pred[sel], type: 'scatter', mode: 'lines', line: { color: selC, width: 2 }, xaxis: 'x2', yaxis: 'y2', hovertemplate: 'predicted %{y:$.2f}<extra></extra>' },
        { x: xv, y: P.hedge, type: 'scatter', mode: 'lines', line: { color: INK.muted, width: 1.2, dash: 'dot' }, xaxis: 'x2', yaxis: 'y2', hovertemplate: 'hedge %{y:$.2f}<extra></extra>' },
      ],
      layout: { hovermode: 'x unified', margin: { t: 18 },
        xaxis: { domain: [0, 1], anchor: 'y' }, yaxis: { ...ax, domain: [0.58, 0.95] },
        xaxis2: { domain: [0, 1], anchor: 'y2', linecolor: INK.line, ticks: 'outside', tickcolor: INK.line }, yaxis2: { ...ax, domain: [0, 0.4] },
        annotations: [lbl(0.955, `<b>Train</b> · 2012–${P.train_end} · miss ${f(rows.find((r) => r.model === sel)['train rmse'])}/gal`),
          lbl(0.415, `<b>Validation</b> · 2021–2026 · miss ${f(rows.find((r) => r.model === sel)['val rmse'])}/gal`)] },
    },
    bars: {
      sub: 'Average miss in $/gal (RMSE, lower is better) · train = the months it learned from, validation = months it never saw · a big jump from train to validation = overfitting',
      legend: [{ label: `Train 2012–${P.train_end}`, color: TRAIN_C, box: true }, { label: 'Validation 2021–26', color: VAL_C, box: true }],
      chart: [['train', TRAIN_C, 'Train'], ['val', VAL_C, 'Validation']].map(([k, c, n]) => ({
        x: reg.map((r) => short(r.model).replace(' (baseline)', '<br>(baseline)').replace('k-nearest neighbours', 'KNN').replace(/ (regression|network|tree|smoothing|average)$/, '<br>$1')),
        y: reg.map((r) => r[`${k} rmse`]), type: 'bar', name: n, marker: { color: c }, hovertemplate: `${n}: %{y:$.2f}/gal<extra></extra>` })),
      layout: { barmode: 'group', hovermode: 'closest', yaxis: { tickprefix: '$', tickformat: '.2f' }, xaxis: { tickfont: { size: 10 } },
        shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: base['val rmse'], y1: base['val rmse'], line: { color: INK.text, dash: 'dash', width: 1 } }],
        annotations: [{ xref: 'paper', x: 1, y: base['val rmse'], text: 'baseline, validation', showarrow: false, xanchor: 'right', yanchor: 'bottom', font: { size: 10, color: INK.text } }] },
    },
    scatter: {
      sub: `${short(sel)}: each dot is a month · on the diagonal = perfect forecast · gray = training months, blue = validation months`,
      legend: [{ label: 'Train', color: TRAIN_C, box: true }, { label: 'Validation', color: VAL_C, box: true }],
      chart: (() => {
        const lo = Math.min(...P.actual, ...P.train_actual), hi = Math.max(...P.actual, ...P.train_actual)
        return [
          { x: [lo, hi], y: [lo, hi], type: 'scatter', mode: 'lines', line: { color: INK.faint, dash: 'dash', width: 1 }, hoverinfo: 'skip' },
          { x: P.train_actual, y: P.train_pred[sel], type: 'scatter', mode: 'markers', marker: { color: TRAIN_C, size: 5, opacity: 0.7 }, hovertemplate: 'actual %{x:$.2f} · predicted %{y:$.2f}<extra>train</extra>' },
          { x: P.actual, y: P.pred[sel], type: 'scatter', mode: 'markers', marker: { color: VAL_C, size: 7 }, hovertemplate: 'actual %{x:$.2f} · predicted %{y:$.2f}<extra>validation</extra>' },
        ]
      })(),
      layout: { hovermode: 'closest', xaxis: { title: { text: 'Actual $/gal', font: { size: 10 } }, tickprefix: '$', tickformat: '.1f' }, yaxis: { title: { text: 'Predicted $/gal', font: { size: 10 } }, tickprefix: '$', tickformat: '.1f' } },
    },
  }
  const V = fitViews[view]

  const cards = {
    board: (
      <Card key="board" {...views.card('board')} title="Scoreboard: train vs validation"
        sub={tab === 'error' ? 'Average miss in $/gal (RMSE) and R² (1 = perfect, 0 = no better than the average, below 0 = worse) · click a row to chart it' : 'Right direction = called whether diesel would end above or below the hedge price · AUC = how well it ranks up vs down months (0.5 = coin flip)'}
        right={<span onClick={(e) => e.stopPropagation()}><Chips value={tab} onChange={setTab} options={[{ value: 'error', label: 'Error ($/gal)' }, { value: 'dir', label: 'Direction' }]} /></span>}>
        <div className="scroll">
          <table className="t tight numnowrap">
            <thead>{tab === 'error'
              ? <tr><th>Model</th><th className="num">Train</th><th className="num">Validation</th><th className="num">R² train</th><th className="num">R² valid.</th></tr>
              : <tr><th>Model</th><th className="num">Right, train</th><th className="num">Right, valid.</th><th className="num">AUC train</th><th className="num">AUC valid.</th></tr>}</thead>
            <tbody>{rows.map((r) => (
              <tr key={r.model} className={r.model === sel ? 'hl' : ''} style={{ cursor: P.pred[r.model] ? 'pointer' : 'default' }} title={PLAIN[r.model]}
                onClick={() => P.pred[r.model] && setPick(r.model)}>
                <td><span className="fdot" style={{ background: col(r) }} />{short(r.model)}</td>
                {tab === 'error' ? (<>
                  <td className="num">{f(r['train rmse'])}</td>
                  <td className="num" style={{ fontWeight: 700, color: r['val rmse'] != null && r['val rmse'] < base['val rmse'] ? 'var(--good, #059669)' : undefined }}>{f(r['val rmse'])}</td>
                  <td className="num">{r2(r['train r2'])}</td>
                  <td className="num" style={{ color: r['val r2'] < 0 ? 'var(--bad, #dc2626)' : undefined }}>{r2(r['val r2'])}</td>
                </>) : (<>
                  <td className="num">{pc(r['train hit'])}</td>
                  <td className="num" style={{ fontWeight: 700 }}>{pc(r['val hit'])}</td>
                  <td className="num">{r2(r['train auc'])}</td>
                  <td className="num">{r2(r['val auc'])}</td>
                </>)}
              </tr>
            ))}</tbody>
          </table>
        </div>
        <div className="note" style={{ marginTop: 6 }}>
          <b>{short(sel)}</b>: {PLAIN[sel]}. {tab === 'error' ? 'Logistic regression only predicts up or down, so it has no $/gal error; see Direction.' : 'Direction is what decides a hedge: lock in when the price is going up.'}
        </div>
      </Card>
    ),
    fit: (
      <Card key="fit" {...views.card('fit')} title={view === 'bars' ? 'Error by model: train vs validation' : `Predicted vs actual: ${short(sel)}`} sub={V.sub}
        right={<span onClick={(e) => e.stopPropagation()}><Chips value={view} onChange={setView} options={[{ value: 'line', label: 'Over time' }, { value: 'bars', label: 'Train vs valid.' }, { value: 'scatter', label: 'Scatter' }]} /></span>}>
        <Legend items={V.legend} />
        <Chart fill min={150} data={V.chart} layout={V.layout} />
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook Part 8 · train / validation</span>}
        lede={`How good is each price forecast? Every model learns from 2012–${P.train_end} (train) and is judged on MTA’s 2021–2026 months (validation), in $/gal.`}
        right={<span className="pill">train {P.train_months.length} months · validation {T.months.length} months</span>} />
      <div className="kpis">
        <Kpi label="Baseline: trust the hedge price" value={`${usd(base['val rmse'], 2)}/gal`} foot="average miss on validation" color={INK.muted} highlight />
        <Kpi label="Best model, validation" value={`${usd(bestVal['val rmse'], 2)}/gal`} foot={`${short(bestVal.model)} · R² ${r2(bestVal['val r2'])}`} color={col(bestVal)} />
        <Kpi label="Models that beat the baseline" value={`${beatBase} of ${mlReg.length}`} foot="on validation error" />
        <Kpi label="Neural network overfits" value={`R² ${r2(nn['train r2'])} → ${r2(nn['val r2'])}`} foot="train → validation" color={FAM_COLOR['machine learning']} />
        <Kpi label="Best at direction" value={pc(bestHit['val hit'])} foot={`${short(bestHit.model)} · up or down, validation`} color={col(bestHit)} />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.1fr)' }}>{cards.board}{cards.fit}</div>
      )}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> {beatBase === 0 ? 'No model forecast the price better than simply trusting the hedge price' : `${beatBase} of ${mlReg.length} models forecast the price better than trusting the hedge price`} ({usd(base['val rmse'], 2)}/gal miss on validation). The models fit their training months well and then miss on new ones: the neural network goes from R² {r2(nn['train r2'])} to {r2(nn['val r2'])}. Calling the direction is easier: {short(bestHit.model)} got {pc(bestHit['val hit'])} right.
      </Takeaway>
    </>
  )
}
