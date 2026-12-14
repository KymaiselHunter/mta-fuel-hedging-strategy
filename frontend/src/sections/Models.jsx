import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { INK } from '../theme'
import { usd, pct, toDate } from '../format'
import { usePageViews } from '../components/Filters'

// Forecasts (notebook Part 8, risk_model.tracks.perf). Each forecast predicts the diesel price a fuel month will
// pay, at the moment MTA had to decide (~12 months ahead). Every model is fit once on the training months
// (2012-2020), judged on validation (MTA's 2021-2024) and once on test (2026), scored like a regression in $/gal.
// Baseline: "the hedge price is right" (no change), the futures market's own forecast.
export const FAM_COLOR = { baseline: INK.muted, smoothing: '#0891b2', 'machine learning': '#d97706', optimization: '#7c3aed' }
export const PLAIN = {
  'Hedge price is right (baseline)': 'assumes diesel will cost what MTA’s hedge price says: the market’s own price today for that future month',
  'Moving average (12 months)': 'smoothing: next price = the average of the last 12 months',
  'Exponential smoothing': 'smoothing: a weighted average of past prices, newest months count most',
  'Linear regression': 'a straight-line fit on 5 market signals (momentum, volatility, price level, futures gap)',
  'Logistic regression': 'a classifier: only predicts up or down, with a probability',
  'k-nearest neighbours': 'finds the 15 most similar past months and averages what happened next',
  'Decision tree': 'splits past months into groups by simple yes/no rules on the signals',
  'Neural network': '8 hidden neurons learning curved patterns in the same signals',
}
export const short = (n) => n.replace('Hedge price is right (baseline)', 'Market’s hedge price (baseline)').replace('Moving average (12 months)', 'Moving average')
const TRAIN_C = '#94a3b8', VAL_C = '#2563eb', TEST_C = '#d97706'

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
  const beatTest = mlReg.filter((r) => r['test rmse'] < base['test rmse']).map((r) => r.model)
  const nVal = (T.select || []).filter(Boolean).length, nTest = T.months.filter((m) => m >= T.test_from).length
  const [pick, setPick] = useState(bestVal.model)
  const [view, setView] = useState('line')
  const sel = P.pred[pick] ? pick : bestVal.model
  const selC = FAM_COLOR[rows.find((r) => r.model === sel).family]
  const xv = T.months.map(toDate), xt = P.train_months.map(toDate)
  const isTest = T.months.map((m) => m >= T.test_from), t0 = toDate(T.test_from)
  const sel_ = T.select || T.months.map((m) => !isTest), grp = T.months.map((m, i) => (isTest[i] ? 'test' : sel_[i] ? 'val' : 'mid'))
  const v1 = toDate(T.months[sel_.lastIndexOf(true)])
  const selRow = rows.find((r) => r.model === sel) || {}
  const CL = Object.fromEntries(data.risk_model.class_eval.classify.map((c) => [c.model, c]))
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
      sub: `${short(sel)}: what it predicted each month would cost, at decision time, vs what diesel actually cost · left of the line: training months it learned from · shaded: validation 2021–24 and the 2026 test year, never seen`,
      legend: [{ label: 'Actual diesel', color: INK.text }, { label: `${short(sel)} predicted`, color: selC }, { label: 'Market’s hedge price (baseline)', color: INK.muted, dash: true }],
      chart: [
        { x: [...xt, ...xv], y: [...P.train_actual, ...P.actual], type: 'scatter', mode: 'lines', line: { color: INK.text, width: 2 }, hovertemplate: 'actual %{y:$.2f}<extra></extra>' },
        { x: xt, y: P.train_pred[sel], type: 'scatter', mode: 'lines', line: { color: selC, width: 1.8 }, hovertemplate: 'predicted %{y:$.2f}<extra></extra>' },
        { x: xv, y: P.pred[sel], type: 'scatter', mode: 'lines', line: { color: selC, width: 2.4 }, hovertemplate: 'predicted %{y:$.2f}<extra></extra>' },
        { x: [...xt, ...xv], y: [...P.train_hedge, ...P.hedge], type: 'scatter', mode: 'lines', line: { color: INK.muted, width: 1.2, dash: 'dot' }, hovertemplate: 'hedge %{y:$.2f}<extra></extra>' },
      ],
      layout: { hovermode: 'x unified', margin: { t: 22 }, yaxis: { ...ax }, xaxis: { tickformat: '%Y', dtick: 'M12' },
        shapes: [{ type: 'rect', xref: 'x', yref: 'paper', x0: xv[0], x1: v1, y0: 0, y1: 1, fillcolor: 'rgba(37,99,235,0.07)', line: { width: 0 } },
          { type: 'rect', xref: 'x', yref: 'paper', x0: t0, x1: xv.at(-1), y0: 0, y1: 1, fillcolor: 'rgba(217,119,6,0.10)', line: { width: 0 } },
          { type: 'line', xref: 'x', yref: 'paper', x0: xv[0], x1: xv[0], y0: 0, y1: 1, line: { color: INK.muted, dash: 'dot', width: 1 } }],
        annotations: [
          { xref: 'x', yref: 'paper', x: xv[0], y: 1, text: `<b>Train</b> 2012–${P.train_end} · miss ${f(rows.find((r) => r.model === sel)['train rmse'])}/gal`, showarrow: false, xanchor: 'right', yanchor: 'bottom', xshift: -6, font: { size: 11, color: INK.text } },
          { xref: 'x', yref: 'paper', x: xv[0], y: 1, text: `<b>Validation</b> 2021–24 · miss ${f(selRow['val rmse'])}/gal`, showarrow: false, xanchor: 'left', yanchor: 'bottom', xshift: 6, font: { size: 11, color: VAL_C } },
          { xref: 'x', yref: 'paper', x: t0, y: 0.93, text: `<b>Test</b> 2026<br>miss ${f(selRow['test rmse'])}`, showarrow: false, xanchor: 'left', yanchor: 'top', xshift: 4, font: { size: 10.5, color: TEST_C } }] },
    },
    bars: {
      sub: 'Average miss in $/gal (RMSE, lower is better) · train = the months it learned from, validation 2021–24 and test 2026 = months it never saw · a big jump from train = overfitting',
      legend: [{ label: `Train 2012–${P.train_end}`, color: TRAIN_C, box: true }, { label: 'Validation 2021–24', color: VAL_C, box: true }, { label: 'Test 2026', color: TEST_C, box: true }],
      chart: [['train', TRAIN_C, 'Train'], ['val', VAL_C, 'Validation'], ['test', TEST_C, 'Test']].map(([k, c, n]) => ({
        x: reg.map((r) => short(r.model).replace(' (baseline)', '<br>(baseline)').replace('k-nearest neighbours', 'KNN').replace(/ (regression|network|tree|smoothing|average)$/, '<br>$1')),
        y: reg.map((r) => r[`${k} rmse`]), type: 'bar', name: n, marker: { color: c }, hovertemplate: `${n}: %{y:$.2f}/gal<extra></extra>` })),
      layout: { barmode: 'group', hovermode: 'closest', yaxis: { tickprefix: '$', tickformat: '.2f' }, xaxis: { tickfont: { size: 10 } },
        shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: base['val rmse'], y1: base['val rmse'], line: { color: INK.text, dash: 'dash', width: 1 } }],
        annotations: [{ xref: 'paper', x: 1, y: base['val rmse'], text: 'baseline, validation', showarrow: false, xanchor: 'right', yanchor: 'bottom', font: { size: 10, color: INK.text } }] },
    },
    scatter: {
      sub: `${short(sel)}: each dot is a month · on the diagonal = perfect forecast · gray = training months, blue = validation 2021–24, orange = test 2026`,
      legend: [{ label: 'Train', color: TRAIN_C, box: true }, { label: 'Validation', color: VAL_C, box: true }, { label: 'Test', color: TEST_C, box: true }],
      chart: (() => {
        const lo = Math.min(...P.actual, ...P.train_actual), hi = Math.max(...P.actual, ...P.train_actual)
        return [
          { x: [lo, hi], y: [lo, hi], type: 'scatter', mode: 'lines', line: { color: INK.faint, dash: 'dash', width: 1 }, hoverinfo: 'skip' },
          { x: P.train_actual, y: P.train_pred[sel], type: 'scatter', mode: 'markers', marker: { color: TRAIN_C, size: 5, opacity: 0.7 }, hovertemplate: 'actual %{x:$.2f} · predicted %{y:$.2f}<extra>train</extra>' },
          ...[['val', VAL_C, 'validation'], ['mid', '#93c5fd', '2025 (not scored)'], ['test', TEST_C, 'test']].map(([t, c, n]) => ({ x: P.actual.filter((_, i) => grp[i] === t), y: (P.pred[sel] || []).filter((_, i) => grp[i] === t), type: 'scatter', mode: 'markers', marker: { color: c, size: 7 }, hovertemplate: `actual %{x:$.2f} · predicted %{y:$.2f}<extra>${n}</extra>` })),
        ]
      })(),
      layout: { hovermode: 'closest', xaxis: { title: { text: 'Actual $/gal', font: { size: 10 } }, tickprefix: '$', tickformat: '.1f' }, yaxis: { title: { text: 'Predicted $/gal', font: { size: 10 } }, tickprefix: '$', tickformat: '.1f' } },
    },
  }
  const V = fitViews[view]

  const cards = {
    board: (
      <Card key="board" {...views.card('board')} title="Every model, every score: train → validation → test"
        sub="Each cell: train 2012–20 → validation 2021–24 (bold) → test 2026 (orange) · green = beats the market’s hedge price · red = falls apart on new months (overfitting) · click a row to chart it">
        <div>
          <table className="t tight numnowrap tvt">
            <thead>
              <tr><th></th><th colSpan={3} className="grp">Price forecast, $/gal (regression)</th><th colSpan={4} className="grp">Up or down call (classification)</th></tr>
              <tr><th>Model</th><th className="num" title="Root mean squared error: the typical miss, big misses count more. Lower is better.">RMSE</th><th className="num" title="Mean absolute error: the average miss. Lower is better.">MAE</th><th className="num" title="1 = perfect, 0 = no better than always guessing the average, below 0 = worse than that">R²</th>
                <th className="num" title="Share of months where it called the direction right">Accuracy</th><th className="num" title="When it said ‘lock in’, how often that was right">Precision</th><th className="num" title="Of the months where locking in paid off, how many it caught">Recall</th><th className="num" title="Balance of precision and recall">F1</th></tr>
            </thead>
            <tbody>{rows.map((r) => {
              const c = CL[r.model], isBase = r.family === 'baseline'
              const cell = (tr, va, fmt, good, bad, te) => (tr == null && va == null ? <td className="num">–</td> : (
                <td className="num"><span className="tv-t">{fmt(tr)}</span> → <b style={{ color: bad ? 'var(--bad, #dc2626)' : good ? 'var(--good, #059669)' : undefined }}>{fmt(va)}</b>{te !== undefined && <span style={{ color: TEST_C }}> → {fmt(te)}</span>}</td>))
              const rm = r['val rmse'], rmT = r['train rmse']
              return (
                <tr key={r.model} className={r.model === sel ? 'hl' : ''} style={{ cursor: P.pred[r.model] ? 'pointer' : 'default' }} title={PLAIN[r.model]}
                  onClick={() => P.pred[r.model] && setPick(r.model)}>
                  <td><span className="fdot" style={{ background: col(r) }} />{short(r.model)}</td>
                  {cell(rmT, rm, f, !isBase && rm != null && rm < base['val rmse'], rm != null && rmT != null && rm > 2.5 * rmT, r['test rmse'])}
                  {cell(r['train mae'], r['val mae'], f, !isBase && r['val mae'] != null && r['val mae'] < base['val mae'], r['val mae'] != null && r['val mae'] > 2.5 * r['train mae'], r['test mae'])}
                  {cell(r['train r2'], r['val r2'], r2, false, r['val r2'] != null && r['val r2'] < 0)}
                  {cell(c ? c.train.accuracy : r['train hit'], c ? c.val.accuracy : r['val hit'], pc, false, c && c.train.accuracy - c.val.accuracy > 0.2, r['test hit'])}
                  {c ? cell(c.train.precision, c.val.precision, pc, false, false) : <td className="num">–</td>}
                  {c ? cell(c.train.recall, c.val.recall, pc, false, c.val.recall < 0.3) : <td className="num">–</td>}
                  {c ? cell(c.train.f1, c.val.f1, r2, false, c.train.f1 - c.val.f1 > 0.25) : <td className="num">–</td>}
                </tr>
              )
            })}</tbody>
          </table>
        </div>
        <div className="note" style={{ marginTop: 6 }}>
          <b>{short(sel)}</b>: {PLAIN[sel]}. Logistic regression only predicts up or down, so it has no $/gal error. On validation {Math.round(data.risk_model.class_eval.val_up * 100)}% of months went up, so always saying “up” would score {Math.round(data.risk_model.class_eval.val_up * 100)}% accuracy.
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
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook Section 9 · train / validation / test</span>}
        lede={`How good is each price forecast? Every model learns from 2012–${P.train_end} (train) and is judged on MTA’s 2021–2024 months (validation) and once on Jan–Oct 2026 (test), in $/gal.`}
        right={<span className="pill">train {P.train_months.length} · validation {(T.select || []).filter(Boolean).length} · test {T.months.filter((m) => m >= T.test_from).length} months</span>} />
      <div className="kpis">
        <Kpi label="Baseline: market’s hedge price" value={`${usd(base['val rmse'], 2)}/gal`} foot="average miss on validation" color={INK.muted} highlight />
        <Kpi label="Best model, validation" value={`${usd(bestVal['val rmse'], 2)}/gal`} foot={`${short(bestVal.model)} · test 2026 ${usd(bestVal['test rmse'], 2)} · baseline ${usd(base['test rmse'], 2)}`} color={col(bestVal)} />
        <Kpi label="Models that beat the baseline" value={`${beatBase} of ${mlReg.length}`} foot="on validation error" />
        <Kpi label="Neural network overfits" value={`R² ${r2(nn['train r2'])} → ${r2(nn['val r2'])}`} foot="train → validation" color={FAM_COLOR['machine learning']} />
        <Kpi label="Best at direction, validation → test" value={`${pc(bestHit['val hit'])} → ${pc(bestHit['test hit'])}`} foot={`${short(bestHit.model)} · ${Math.round(bestHit['val hit'] * nVal)}/${nVal} → ${Math.round(bestHit['test hit'] * nTest)}/${nTest} months`} color={col(bestHit)} />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <><div className="grid">{cards.board}</div><div className="grid fill">{cards.fit}</div></>
      )}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> Forecast performance changed across periods. {short(bestVal.model)} beat the hedge-price baseline on validation ({usd(bestVal['val rmse'], 2)} vs {usd(base['val rmse'], 2)}/gal) but trailed it on the test ({usd(bestVal['test rmse'], 2)} vs {usd(base['test rmse'], 2)}){beatTest.length ? <>; {beatTest.map(short).join(' and ')} beat it on the test</> : null}. {short(bestHit.model)} called the direction right in {Math.round(bestHit['val hit'] * nVal)} of {nVal} validation months but {Math.round(bestHit['test hit'] * nTest)} of {nTest} test months: all {nTest} test prices ended above the estimated new-hedge price.
      </Takeaway>
    </>
  )
}
