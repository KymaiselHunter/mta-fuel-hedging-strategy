import { useEffect, useState } from 'react'
import { Card, Kpi, SectionHead, Takeaway } from '../components/ui'
import { SERIES } from '../theme'
import { usd, mgal } from '../format'
import { SECTIONS } from '../sections'
import { roadFacts } from '../road'

// Overview: the cover page. What hedging is and how to read the numbers, every page by its station number,
// and the original datasets (click one for a spreadsheet view of its first rows).
const SHORT = {
  overview: 'This page', explore: 'What MTA hedged and what diesel cost', optimization: 'The best possible, with hindsight',
  result: 'MTA vs no hedge, 50% and perfect foresight', market: 'Holdings, hedge prices, exposure',
  models: 'Can models predict the price?', risksetup: 'What could diesel cost? 2,000 futures', riskopt: 'How much fuel should MTA hedge?', riskresult: 'What the plan protects and costs', scoreboard: 'Which methods performed best?',
  compare: 'How and why two methods differ',
  recommend: 'What should MTA do next?',
}
// Why each file is in the project and which pages use it (short; the notebook's longer note is in the spreadsheet view).
const WHY = {
  hedges: 'MTA’s real hedges and locked-in prices, Mar 2025 on · Data, Result, Market today, Scoreboard, Head-to-head',
  older: 'The same hedges back to Dec 2020, so 2021–26 can be scored · Data, Result, Scoreboard',
  prices: 'The price MTA pays on fuel it did not hedge, and what every forecast is scored against · all pages',
  futures: 'The hedge price for 2012–2020, so the forecast models can be trained before MTA’s reports start · Forecasts',
  operations: 'Context only: MTA’s operating budget, shown for reference; no result uses it. Future work could fit hedging decisions within MTA’s budget',
}
const COLS = (n) => Array.from({ length: n }, (_, i) => (i < 26 ? '' : String.fromCharCode(64 + Math.floor(i / 26))) + String.fromCharCode(65 + (i % 26)))

function Sheet({ ds, onClose }) {
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  const letters = COLS(ds.columns.length)
  return (
    <div className="sheet-modal" onClick={onClose} role="dialog" aria-label={ds.name}>
      <div className="sheet-win" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-top">
          <div><b>{ds.name}</b> <span className="fine">· {ds.file}</span>
            <div className="fine">{ds.who} · {ds.rows.toLocaleString()} rows × {ds.cols} columns · {ds.note || `first ${ds.sample.length} rows shown`}</div></div>
          <button className="chip" onClick={onClose} aria-label="Close">Close ✕</button>
        </div>
        <div className="xl-wrap">
          <table className="xl">
            <thead>
              <tr><th className="xl-corner" />{letters.map((l) => <th key={l} className="xl-col">{l}</th>)}</tr>
              <tr><th className="xl-row">1</th>{ds.columns.map((c) => <th key={c} className="xl-head">{c}</th>)}</tr>
            </thead>
            <tbody>{ds.sample.map((r, i) => (
              <tr key={i}><th className="xl-row">{i + 2}</th>{r.map((v, j) => <td key={j} className={typeof v === 'number' ? 'num' : ''}>{typeof v === 'number' ? (Number.isInteger(v) && Math.abs(v) < 10000 ? v : v.toLocaleString(undefined, { maximumFractionDigits: 6 })) : v}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default function Overview({ data, section, total, next, onNext, onGo }) {
  const rm = data.risk_model
  const { bestB, fixedB, ceilB, forecastLine, signM } = roadFacts(data)
  const gallons = rm.months.reduce((a, m) => a + m.expected, 0)
  const [open, setOpen] = useState(null)
  const sets = data.datasets || []
  const eras = []
  SECTIONS.forEach((s, i) => {
    if (eras.at(-1)?.era !== s.era) eras.push({ era: s.era, items: [] })
    eras.at(-1).items.push({ ...s, i })
  })

  return (
    <>
      <SectionHead section={section} total={total}
        lede="MTA buys diesel for its buses every month. Should it lock in more of the price ahead of time, less, or keep doing what it does? Twelve pages answer that, from MTA’s own hedge reports and market prices."
        right={<span className="pill">NYIT BUSA 630 · Decision making &amp; prediction</span>} />
      <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1.05fr) minmax(0,1.55fr) minmax(0,0.85fr)' }}>
        <Card title="What this dashboard is for" sub="Start here">
          <div className="intro">
            <section><h4>The question</h4>
              <p>MTA runs thousands of diesel buses. To keep its fuel budget steady it <b>hedges</b>: months ahead, it locks in the price of part of the fuel it will burn, about <b>half</b> of each month. If diesel then rises, the locked price saves money; if it falls, MTA pays more than it had to. Would a different rule have saved MTA money, and how much should it lock in next?</p></section>
            <section><h4>How the pages answer it</h4>
              <p><b>Past:</b> what MTA did, and the best it could have done with hindsight. <b>Today:</b> what MTA holds and what diesel could cost. <b>Risk-aware:</b> the hindsight model without knowing the future. <b>Prediction:</b> can models forecast the price? <b>Decision making:</b> one method in depth, every method side by side, then what the pick means for MTA’s budget.</p></section>
            <section><h4>How to read the numbers</h4>
              <p>Every “saved” figure is what MTA actually paid minus what a method would have paid, on MTA’s 2021–2026 months, so MTA itself is <b>$0</b>. <b>Perfect foresight</b> knows the future and is shown only as the ceiling. Models learned from 2012–2020. Methods and the margin are picked on 2021–24 (prices known before the first 2026 decision) and judged once on the 2026 test; every policy starts from what MTA held at its decision report.</p></section>
          </div>
        </Card>
        <div className="ov-mid">
        <Card title="Datasets in this project" sub="The original files, never edited · why each is used · click one to see it as a spreadsheet">
          <div className="dsets">
            {sets.map((d) => (
              <button key={d.id} className="dset" onClick={() => setOpen(d)}>
                <span className="dset-name"><b>{d.name}</b><span className="dset-size">{d.rows.toLocaleString()} rows × {d.cols} cols</span></span>
                <span className="dset-who">{d.who}</span>
                <span className="dset-what">{d.what}</span>
                <span className="dset-used"><b>Why:</b> {WHY[d.id] || d.used}</span>
              </button>
            ))}
            {!sets.length && <div className="note">Rerun the notebook to load the dataset previews.</div>}
          </div>
        </Card>
        <Card title="In short" sub="The headline numbers">
          <div className="ov-kpis">
            <Kpi label="Diesel, next 12 months" value={`${mgal(gallons, 0)} gal`} foot="what MTA expects to burn" color={SERIES.spot} highlight />
            <Kpi label="MTA’s policy" value="≈ 50%" foot="of each month’s fuel locked in" />
            <Kpi label="Spot diesel today" value={`${usd(rm.settings.spot)}/gal`} foot="NY Harbor, the price MTA is exposed to" />
            <Kpi label="Fixed rule vs MTA" value={`${signM(fixedB['saved 2021-24'])} → ${signM(fixedB['saved 2026'])}`} foot="50% + 20% · validation 2021–24 → test 2026" color="#64748b" />
            <Kpi label="Best adaptive vs MTA" value={`${signM(bestB['saved 2021-24'])} → ${signM(bestB['saved 2026'])}`} foot={`${bestB.method} · validation → test`} color="#7c3aed" />
          </div>
        </Card>
        </div>
        <Card title="The twelve pages" sub="Table of contents · same numbers as the timeline · click to go">
          <div className="pages">
            {eras.map((g) => (
              <div key={g.era} className="pages-era">
                <div className="pages-era-name">{g.era}</div>
                {g.items.map((s) => (
                  <button key={s.id} className={`pages-row${s.id === section.id ? ' here' : ''}`} onClick={() => onGo(s.i)}>
                    <span className="pages-n">{s.num}</span><span className="pages-t"><b>{s.name}</b><span>{SHORT[s.id]}</span></span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </Card>
      </div>
      {open && <Sheet ds={open} onClose={() => setOpen(null)} />}
      <Takeaway next={next} onNext={onNext}>
        <b>The short answer.</b> {forecastLine}, so better guessing is not a reliable way to save. Locking in more than MTA’s 50% did save: the fixed 50% + 20% rule beat MTA by {signM(fixedB['saved 2021-24'])} on 2021–24 and {signM(fixedB['saved 2026'])} on the 2026 test, out of a possible {signM(ceilB['saved 2021-24'])} and {signM(ceilB['saved 2026'])} with perfect foresight. Both periods were mostly rising-price years; all ten 2026 months favoured hedging more, so the test says little about a falling market.
      </Takeaway>
    </>
  )
}
