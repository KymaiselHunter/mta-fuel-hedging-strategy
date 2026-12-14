import { useState } from 'react'
import Chart from '../components/Chart'
import { Card, Chips, Kpi, Legend, SectionHead, Takeaway } from '../components/ui'
import { INK } from '../theme'
import { usePageViews } from '../components/Filters'
import { FAM_COLOR, PLAIN } from './Models'

// The class toolkit (notebook Part 9, risk_model.class_eval): each technique shown the way the course notebooks
// show it. Pick a model; left = how it was tuned (coefficients, k, depth, alpha/window, loss curve), right = which
// signals it leans on (permutation importance, or coefficients for logistic regression). Train 2012-2020 vs
// validation 2021-2025 in every chart (2026 is the test year, left out).
const TRAIN_C = '#94a3b8', VAL_C = '#2563eb'
const FEAT_SHORT = { mom3: '3-month change', mom12: '12-month change', vol12: 'Volatility', level5y: 'vs 5-year avg', basis: 'Futures gap' }
const MODELS = [
  { value: 'lin', label: 'Linear', name: 'Linear regression' },
  { value: 'log', label: 'Logistic', name: 'Logistic regression' },
  { value: 'knn', label: 'KNN', name: 'k-nearest neighbours' },
  { value: 'tree', label: 'Tree', name: 'Decision tree' },
  { value: 'nn', label: 'Neural net', name: 'Neural network' },
  { value: 'smooth', label: 'Smoothing', name: 'Exponential smoothing' },
]

export default function Toolkit({ data, section, total, next, onNext, setContext }) {
  const C = data.risk_model.class_eval
  const [m, setM] = useState('knn')
  const views = usePageViews({ setContext, page: 'toolkit', names: { tune: 'How the model was tuned', signals: 'Which signals it uses' } })
  const focus = views.focus
  const feats = Object.keys(C.features)
  const curve = (pts, key, title, xtitle, extra = {}) => ({
    title, legend: [{ label: 'Train', color: TRAIN_C }, { label: 'Validation', color: VAL_C }],
    chart: [['train', TRAIN_C, 'Train'], ['val', VAL_C, 'Validation']].map(([k, c, n]) => ({ x: pts.map((p) => p[key]), y: pts.map((p) => p[k]), type: 'scatter', mode: 'lines+markers',
      name: n, line: { color: c, width: 2.2 }, marker: { size: 6 }, hovertemplate: `${n}: %{y:$.2f}/gal<extra>${xtitle} %{x}</extra>` })),
    layout: { hovermode: 'closest', xaxis: { title: { text: xtitle, font: { size: 10 } }, ...extra }, yaxis: { title: { text: 'Average miss, $/gal', font: { size: 10 } }, tickprefix: '$', tickformat: '.2f' } },
  })
  const bestOf = (pts, key) => pts.reduce((a, p) => (p.val < a.val ? p : a))[key]
  const nnBest = C.nn_loss.reduce((a, p) => (p.val < a.val ? p : a))
  const coefBars = (w, title, unit) => ({
    title, legend: [{ label: 'Pushes toward “price goes up”', color: '#059669', box: true }, { label: 'Pushes toward “down”', color: '#dc2626', box: true }],
    chart: [{ y: feats.map((k) => FEAT_SHORT[k]), x: feats.map((k) => w[k]), type: 'bar', orientation: 'h', marker: { color: feats.map((k) => (w[k] >= 0 ? '#059669' : '#dc2626')) },
      hovertemplate: `%{x:.3f} ${unit}<extra>%{y}</extra>` }],
    layout: { hovermode: 'closest', margin: { l: 110 }, yaxis: { autorange: 'reversed' }, xaxis: { zeroline: true, zerolinecolor: INK.muted, title: { text: unit, font: { size: 10 } } } },
  })
  const tune = {
    lin: coefBars(C.coef.linear, 'Linear regression: coefficients', 'effect of 1 standard deviation on the edge'),
    log: coefBars(C.coef.logistic, 'Logistic regression: coefficients', 'log-odds per standard deviation'),
    knn: curve(C.knn_curve, 'k', 'KNN: error as k grows', 'k (neighbours)'),
    tree: curve(C.tree_curve, 'depth', 'Decision tree: error as the tree grows', 'max depth'),
    nn: curve(C.nn_loss, 'epoch', 'Neural network: loss curve', 'training epochs', { type: 'log' }),
    smooth: curve(C.ses_curve, 'alpha', 'Exponential smoothing: error by weight on the newest month', 'alpha'),
  }[m]
  const impName = { lin: 'Linear regression', knn: 'k-nearest neighbours', tree: 'Decision tree', nn: 'Neural network' }[m]
  const signals = impName ? {
    title: `${impName}: feature importance`, sub: 'Permutation importance: how much worse the training error gets when one signal is shuffled ($/gal) · longer bar = leans on it more',
    chart: [{ y: feats.map((k) => FEAT_SHORT[k]), x: feats.map((k) => C.importance[impName][k]), type: 'bar', orientation: 'h', marker: { color: FAM_COLOR['machine learning'] }, hovertemplate: '+%{x:$.3f}/gal<extra>%{y}</extra>' }],
    layout: { hovermode: 'closest', margin: { l: 110 }, yaxis: { autorange: 'reversed' }, xaxis: { tickprefix: '$', tickformat: '.2f' } },
  } : m === 'smooth' ? {
    title: 'Moving average: error by window', sub: 'Average of the last n months as the forecast · train vs validation',
    ...curve(C.ma_curve, 'window', '', 'window (months)'),
  } : {
    title: 'Logistic regression: what the model says', sub: `Chance that locking in pays off = 1 / (1 + e^−(${C.coef.logistic_intercept.toFixed(2)} + Σ coefficient × signal)) · signals are standardized`,
    chart: [{ type: 'bar', y: feats.map((k) => FEAT_SHORT[k]), x: feats.map((k) => Math.abs(C.coef.logistic[k])), orientation: 'h', marker: { color: FAM_COLOR['machine learning'] }, hovertemplate: '|%{x:.2f}|<extra>%{y}</extra>' }],
    layout: { hovermode: 'closest', margin: { l: 110 }, yaxis: { autorange: 'reversed' }, xaxis: { title: { text: 'size of coefficient', font: { size: 10 } } } },
  }
  const top = (w) => feats.reduce((a, k) => (Math.abs(w[k]) > Math.abs(w[a]) ? k : a))
  const name = MODELS.find((x) => x.value === m).name
  const subs = {
    lin: 'Standardized coefficients: each bar is the change in the predicted edge for a 1-standard-deviation move in that signal · fit on train only',
    log: 'Standardized coefficients of the up/down classifier · positive = makes “locking in pays off” more likely',
    knn: 'Small k memorizes the training months (train error near 0) and misses on validation; large k averages too much',
    tree: 'Deeper trees fit the training months better and validation worse: the classic overfitting picture',
    nn: 'Error after each stretch of training · train keeps falling while validation stops improving = overfitting',
    smooth: 'alpha = weight on the newest month (0.05 = slow, long memory · 0.9 = mostly last month)',
  }

  const cards = {
    tune: (
      <Card key="tune" {...views.card('tune')} title={tune.title} sub={subs[m]}>
        <div onClick={(e) => e.stopPropagation()} style={{ margin: '2px 0 4px' }}><Chips value={m} onChange={setM} options={MODELS} /></div>
        <Legend items={tune.legend} />
        <Chart fill min={150} data={tune.chart} layout={tune.layout} />
        <div className="note" style={{ marginTop: 6 }}><b>{name}</b>: {PLAIN[name]}.</div>
      </Card>
    ),
    signals: (
      <Card key="signals" {...views.card('signals')} title={signals.title} sub={signals.sub}>
        {signals.legend && <Legend items={signals.legend} />}
        <Chart fill min={150} data={signals.chart} layout={signals.layout} />
      </Card>
    ),
  }

  return (
    <>
      <SectionHead section={section} total={total} tag={<span className="tag illus">Notebook Section 9 · class toolkit</span>}
        lede={`Each technique from class, tuned and inspected the way the course notebooks do it. Train = 2012–${C.train_end} (${C.train_n} months), validation = 2021–2024 (${C.val_n} months; 2026 is kept as the test year).`}
        right={<span className="pill">5 signals · target: diesel vs hedge price</span>} />
      <div className="kpis">
        <Kpi label="KNN: best k" value={bestOf(C.knn_curve, 'k')} foot={`k = 1 scores $0 on train: pure memory`} color={FAM_COLOR['machine learning']} highlight={m === 'knn'} />
        <Kpi label="Tree: best depth" value={bestOf(C.tree_curve, 'depth')} foot="deeper fits train better, validation worse" color={FAM_COLOR['machine learning']} highlight={m === 'tree'} />
        <Kpi label="Neural net: validation bottoms at" value={`epoch ${nnBest.epoch}`} foot="after that it only memorizes" color={FAM_COLOR['machine learning']} highlight={m === 'nn'} />
        <Kpi label="Strongest signal (logistic)" value={FEAT_SHORT[top(C.coef.logistic)].replace('-month change', '-mo change')} foot={`coefficient ${C.coef.logistic[top(C.coef.logistic)].toFixed(2)}`} highlight={m === 'log' || m === 'lin'} />
        <Kpi label="Smoothing: best alpha" value={bestOf(C.ses_curve, 'alpha')} foot={`best moving-average window: ${bestOf(C.ma_curve, 'window')} months`} color={FAM_COLOR.smoothing} highlight={m === 'smooth'} />
      </div>

      {focus ? <div className="grid fill">{cards[focus]}</div> : (
        <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1.25fr) minmax(0,1fr)' }}>{cards.tune}{cards.signals}</div>
      )}

      <Takeaway next={next} onNext={onNext}>
        <b>Takeaway.</b> Every model shows the same pattern from class: as it gets more flexible (small k, deeper tree, more epochs) the training error falls and the validation error does not. The 12-month price change and volatility carry most of the signal. The futures gap adds nothing here, because before 2021 there is no MTA hedge price, so it is the same in every training month.
      </Takeaway>
    </>
  )
}
