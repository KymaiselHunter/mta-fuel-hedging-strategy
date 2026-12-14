import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { INK } from '../theme'
import { pct } from '../format'
import { usePageViews } from '../components/Filters'
import { FAM_COLOR, PLAIN, short } from './Models'

// Up or down? (notebook Part 9, risk_model.class_eval.classify). The hedge decision only needs the direction:
// lock in when diesel will end above the hedge price ("up"). Every forecast is turned into an up/down call and
// scored like the classification notebooks: confusion matrix, accuracy, precision, recall, F1, ROC-AUC.
const PALETTE = ['#0891b2', '#06b6d4', '#2563eb', '#d97706', '#db2777', '#16a34a', '#7c3aed']
const famOf = (n) => (n.startsWith('Moving') || n.startsWith('Exponential') ? 'smoothing' : 'machine learning')

function Matrix({ c, title }) {
  const n = c.tp + c.fp + c.fn + c.tn
  const cell = (v, good) => (
    <td style={{ textAlign: 'center', padding: '10px 6px', fontWeight: 700, fontSize: 18, color: INK.text,
      background: good ? `rgba(5,150,105,${0.12 + 0.6 * v / n})` : `rgba(220,38,38,${0.08 + 0.6 * v / n})` }}>{v}<div style={{ fontSize: 10, fontWeight: 400, color: INK.muted }}>{pct(v / n)}</div></td>
  )
  return (
    <div style={{ flex: '1 1 0', minWidth: 0 }}>
      <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>{title}</div>
      <table className="t" style={{ width: '100%', tableLayout: 'fixed' }}>
        <thead><tr><th style={{ width: '34%' }}></th><th className="num" style={{ textAlign: 'center' }}>Said up</th><th className="num" style={{ textAlign: 'center' }}>Said down</th></tr></thead>
        <tbody>
          <tr><td style={{ fontSize: 11.5 }}>Was up</td>{cell(c.tp, true)}{cell(c.fn, false)}</tr>
          <tr><td style={{ fontSize: 11.5 }}>Was down</td>{cell(c.fp, false)}{cell(c.tn, true)}</tr>
        </tbody>
      </table>
      <div style={{ fontSize: 11, color: INK.muted, marginTop: 4 }}>accuracy {pct(c.accuracy)} · precision {c.precision == null ? '–' : pct(c.precision)} · recall {c.recall == null ? '–' : pct(c.recall)}</div>
    </div>
  )
}

export default function Classify({ data, section, total, next, onNext, setContext }) {
  const C = data.risk_model.class_eval
  const rows = C.classify
  const [pick, setPick] = useState('Logistic regression')
  const [view, setView] = useState('report')
  const sel = rows.find((r) => r.model === pick) || rows[0]
  const views = usePageViews({ setContext, page: 'classify', names: { matrix: 'Confusion matrix: train vs validation', compare: 'Every model as an up/down call' } })
  const focus = views.focus
  const f2 = (v) => (v == null ? '–' : v.toFixed(2))
  const pc = (v) => (v == null ? '–' : pct(v))
  const bestAcc = rows.reduce((a, r) => (r.val.accuracy > a.val.accuracy ? r : a))
  const bestF1 = rows.reduce((a, r) => ((r.val.f1 ?? 0) > (a.val.f1 ?? 0) ? r : a))
  const bestAuc = rows.reduce((a, r) => ((r.val.auc ?? 0) > (a.val.auc ?? 0) ? r : a))
  const always = Math.max(C.val_up, 1 - C.val_up)

  const cards = {
    matrix: (
      <Card key="matrix" {...views.card('matrix')} title={`Confusion matrix: ${short(sel.model)}`}
        sub={`“Up” = diesel ended above the hedge price, so locking in paid off · green = right call, red = wrong · ${PLAIN[sel.model] || ''}`}>
        <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
          <Matrix c={sel.train} title={`Train · 2012–${C.train_end} · ${C.train_n} months`} />
          <Matrix c={sel.val} title={`Validation · 2021–2024 · ${C.val_n} months`} />
        </div>
        <div style={{ fontSize: 12, fontWeight: 600, margin: '10px 0 2px' }}>Accuracy, every model: train vs validation</div>
        <Chart fill min={110} data={[['train', '#94a3b8', 'Train'], ['val', '#2563eb', 'Validation']].map(([k, c, n]) => ({
          x: rows.map((r) => ({ 'Moving average (12 months)': 'Mov. avg', 'Exponential smoothing': 'Exp. smooth', 'Linear regression': 'Linear', 'Logistic regression': 'Logistic', 'k-nearest neighbours': 'KNN', 'Decision tree': 'Tree', 'Neural network': 'Neural net' }[r.model] || short(r.model))), y: rows.map((r) => r[k].accuracy),
          type: 'bar', name: n, marker: { color: c }, hovertemplate: `${n}: %{y:.0%}<extra></extra>` }))}
          layout={{ barmode: 'group', hovermode: 'closest', yaxis: { tickformat: '.0%', range: [0, 1] }, xaxis: { tickfont: { size: 9.5 } },
            shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: always, y1: always, line: { color: INK.text, dash: 'dash', width: 1 } }],
            annotations: [{ xref: 'paper', x: 1, y: always, text: 'always guess “up”', showarrow: false, xanchor: 'right', yanchor: 'bottom', font: { size: 10, color: INK.text } }] }} />
        <div className="note" style={{ marginTop: 6 }}>
          Precision = when it said “lock in”, how often that was right. Recall = of the months worth locking in, how many it caught. Validation was {pct(C.val_up)} up months, so always saying “{C.val_up >= 0.5 ? 'up' : 'down'}” would be {pct(always)} accurate.
        </div>
      </Card>
    ),
    compare: (
      <Card key="compare" {...views.card('compare')} title={view === 'report' ? 'Classification report' : 'ROC curves, validation'}
        sub={view === 'report' ? 'Every forecast as an up/down call · train vs validation · click a row for its confusion matrix' : 'Each curve trades catching up months (true positives) against false alarms · diagonal = coin flip · AUC = area under the curve'}
        right={<span onClick={(e) => e.stopPropagation()}><Chips value={view} onChange={setView} options={[{ value: 'report', label: 'Report' }, { value: 'roc', label: 'ROC' }]} /></span>}>
        {view === 'report' ? (
          <div className="scroll">
            <table className="t tight numnowrap">
              <thead><tr><th>Model</th><th className="num">Acc. train</th><th className="num">Acc. valid.</th><th className="num">Precision</th><th className="num">Recall</th><th className="num">F1</th><th className="num">AUC</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.model} className={r.model === sel.model ? 'hl' : ''} style={{ cursor: 'pointer' }} onClick={() => setPick(r.model)} title={PLAIN[r.model]}>
                  <td><span className="fdot" style={{ background: FAM_COLOR[famOf(r.model)] }} />{short(r.model)}</td>
                  <td className="num">{pc(r.train.accuracy)}</td>
                  <td className="num" style={{ fontWeight: 700, color: r.val.accuracy < always ? 'var(--bad, #dc2626)' : undefined }}>{pc(r.val.accuracy)}</td>
                  <td className="num">{pc(r.val.precision)}</td>
                  <td className="num">{pc(r.val.recall)}</td>
                  <td className="num">{f2(r.val.f1)}</td>
                  <td className="num">{f2(r.val.auc)}</td>
                </tr>
              ))}</tbody>
            </table>
            <div className="note" style={{ marginTop: 6 }}>Precision, recall, F1 and AUC are on validation. Red accuracy = worse than always guessing the more common answer ({pct(always)}).</div>
          </div>
        ) : (<>
          <Legend items={rows.map((r, i) => ({ label: `${short(r.model)} ${f2(r.val.auc)}`, color: PALETTE[i % PALETTE.length] }))} />
          <Chart fill min={150} data={[
            { x: [0, 1], y: [0, 1], type: 'scatter', mode: 'lines', line: { color: INK.faint, dash: 'dash', width: 1 }, hoverinfo: 'skip' },
            ...rows.map((r, i) => ({ x: r.roc.map((p) => p[0]), y: r.roc.map((p) => p[1]), type: 'scatter', mode: 'lines', name: short(r.model),
              line: { color: PALETTE[i % PALETTE.length], width: r.model === sel.model ? 3.2 : 1.6, shape: 'hv' }, hovertemplate: `${short(r.model)}<extra></extra>` })),
          ]} layout={{ hovermode: 'closest', xaxis: { title: { text: 'False alarm rate', font: { size: 10 } }, range: [0, 1], tickformat: '.0%' }, yaxis: { title: { text: 'Up months caught', font: { size: 10 } }, range: [0, 1.02], tickformat: '.0%' } }} />
        </>)}
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook Section 9 · classification</span>}
        lede="A hedge only needs the direction: lock in if diesel will end above the hedge price. Here every forecast becomes an up/down call and is scored the classification way."
        right={<span className="pill">validation: {pct(C.val_up)} of months were “up”</span>} />
      <div className="kpis">
        <Kpi label="Always guess the common answer" value={pct(always)} foot="accuracy to beat on validation" color={INK.muted} highlight />
        <Kpi label="Best accuracy, validation" value={pc(bestAcc.val.accuracy)} foot={short(bestAcc.model)} color={FAM_COLOR[famOf(bestAcc.model)]} />
        <Kpi label="Best F1, validation" value={f2(bestF1.val.f1)} foot={short(bestF1.model)} color={FAM_COLOR[famOf(bestF1.model)]} />
        <Kpi label="Best AUC, validation" value={f2(bestAuc.val.auc)} foot={short(bestAuc.model)} color={FAM_COLOR[famOf(bestAuc.model)]} />
        <Kpi label={`${short(sel.model)}: train → validation`} value={`${pct(sel.train.accuracy)} → ${pct(sel.val.accuracy)}`} foot="accuracy" />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.1fr)' }}>{cards.matrix}{cards.compare}</div>
      )}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> {bestAcc.val.accuracy > always ? `${short(bestAcc.model)} beat always guessing (${pct(bestAcc.val.accuracy)} vs ${pct(always)}).` : `No model beat simply always guessing “up” (${pct(always)}); the best, ${short(bestAcc.model)}, got ${pct(bestAcc.val.accuracy)}. Diesel mostly rose in 2021–2026, which a model trained on 2012–2020 did not expect.`} Most models are far more accurate on the months they trained on, the same overfitting seen in $/gal. Next, the question that matters: does acting on these calls save money against what MTA paid, and does optimization do better?
      </Takeaway>
    </>
  )
}
