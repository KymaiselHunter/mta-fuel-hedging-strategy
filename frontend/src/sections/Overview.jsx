import { useEffect, useState } from 'react'
import { Card, Kpi, SectionHead, Takeaway } from '../components/ui'
import { SERIES } from '../theme'
import { usd, mgal } from '../format'
import { SECTIONS } from '../sections'
import { roadFacts } from '../road'

// The written report (PDF). The GitHub Pages copy serves it next to the site (report/, copied by the Pages
// workflow from the repository's report/ folder); the notebook's local server links to the published copy.
const REPORT_FILE = 'BUSA630_MTA_Diesel_Fuel_Hedging_Report_Bautista_Kyawswar.pdf'
const REPORT_URL = import.meta.env.VITE_STATIC === '1'
  ? `${import.meta.env.BASE_URL}report/${REPORT_FILE}`
  : `https://kymaiselhunter.github.io/mta-fuel-hedging-strategy/report/${REPORT_FILE}`

// Overview: the cover page. What hedging is and how to read the numbers, every page by its station number,
// and the original datasets (click one for a spreadsheet view of its first rows).
const SHORT = {
  overview: 'This page', explore: 'What MTA hedged and what diesel cost', optimization: 'The best possible, with hindsight',
  result: 'MTA’s coverage vs no hedge, 50% and hindsight', market: 'Holdings, hedge prices, exposure',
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
        lede="How much diesel should MTA protect against a price spike, and how much flexibility should it keep if prices fall? Short answer: higher coverage helped most in spikes, and we found little evidence of reliable market timing."
        right={<div className="ov-head-right">
          <a className="pill report-link" href={REPORT_URL} target="_blank" rel="noopener noreferrer" title="Open the written report (PDF, 5 pages) in a new tab">View report ↗</a>
          <span className="pill">NYIT BUSA 630 · Decision making &amp; prediction</span>
        </div>} />
      <div className="grid fill" style={{ gridTemplateColumns: 'minmax(0,1.05fr) minmax(0,1.55fr) minmax(0,0.85fr)' }}>
        <Card title="What this dashboard is for" sub="Start here">
          <div className="intro">
            <section><h4>The question</h4>
              <p>MTA runs thousands of diesel buses. To keep its fuel budget steady it <b>hedges</b>: months ahead, it locks in the price of part of the fuel it will burn, about <b>half</b> of each month. If diesel then rises, the locked price saves money; if it falls, MTA pays more than it had to. Would a different rule have saved MTA money, and how much should it lock in next?</p></section>
            <section><h4>The short answer</h4>
              <p>Within our assumed 50%–70% coverage band, a <b>fixed 70% target</b> was the strongest choice on 2021–24 validation and cost {signM(fixedB['saved 2026']).replace('+', '')} less than modeled MTA coverage on the Jan–Oct 2026 test. All ten test months rewarded more hedging, so the test says little about a falling market, where 70% would cost more.</p></section>
            <section><h4>How to read the numbers</h4>
              <p>Historical costs are <b>modeled</b> from MTA’s reported positions and NY Harbor prices, not invoices. Every savings figure names its baseline: <b>not hedging</b> (pages 04 and 08), <b>modeled MTA coverage</b> (MTA = $0) or not hedging (10 and 11), or <b>keeping existing hedges only</b> (12). <b>Perfect foresight</b> is a benchmark, not a strategy. Methods are picked on 2021–24 and judged once on Jan–Oct 2026.</p></section>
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
            <Kpi label="Fixed 70% target vs MTA" value={signM(fixedB['saved 2021-24'])} foot={`validation 2021–24 (4 years) · test Jan–Oct 2026: ${signM(fixedB['saved 2026'])}`} color="#64748b" />
            <Kpi label="Best adaptive vs MTA" value={signM(bestB['saved 2021-24'])} foot={`${bestB.method} · validation 2021–24 · test: ${signM(bestB['saved 2026'])}`} color="#7c3aed" />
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
        <b>Takeaway.</b> Forecasts did not reliably time the market. Holding more coverage did pay in these mostly rising-price years: the fixed 70% target saved {signM(fixedB['saved 2021-24'])} on 2021–24 and {signM(fixedB['saved 2026'])} on the Jan–Oct 2026 test against modeled MTA coverage (perfect foresight within the same band: {signM(ceilB['saved 2021-24'])} and {signM(ceilB['saved 2026'])}).
      </Takeaway>
    </>
  )
}
