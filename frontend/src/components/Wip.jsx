import { SectionHead, Takeaway } from './ui'
import { WIP_NOTES } from '../wip'

// Placeholder shown for stations that are still being built (see wip.js).
export default function Wip({ section, total, next, onNext, onRestart }) {
  return (
    <>
      <SectionHead section={section} total={total} lede="This part of the dashboard is still being built." tag={<span className="tag illus">In progress</span>} />
      <div className="wip-card">
        <div className="wip-icon">🛠</div>
        <h2>Currently working on this</h2>
        <p><b>Planned:</b> {WIP_NOTES[section.id]}</p>
        <p className="sub">Start with 01 Data, 02 Optimization and 03 Result, which are finished.</p>
      </div>
      <Takeaway next={next} onNext={next ? onNext : onRestart} label={next ? undefined : 'Back to the start ↺'}>
        <b>In progress.</b> This station will be filled in as the team finishes its part.
      </Takeaway>
    </>
  )
}
