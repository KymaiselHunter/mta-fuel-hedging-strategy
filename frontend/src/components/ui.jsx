export function Kpi({ label, value, foot, color, highlight }) {
  return (
    <div className={`kpi${highlight ? ' hl' : ''}`}>
      <div className="k-label">{color && <span className="swatch" style={{ background: color }} />}{label}</div>
      <div className="k-value">{value}</div>
      {foot && <div className="k-foot">{foot}</div>}
    </div>
  )
}

export function Card({ title, sub, right, children, style, className = '', onPick, picked }) {
  // onPick: clicking the card tells the assistant which chart the user means (it shows questions about it).
  return (
    <div className={`card ${className}${onPick ? ' pickable' : ''}${picked ? ' picked' : ''}`} style={style} onClick={onPick}>
      {(title || right) && (
        // Title and controls share the first row; the subtitle runs full width under them.
        // On short windows the subtitle collapses into the ⓘ next to the title (same text on hover).
        <div className="card-head">
          <h3>{title}{typeof sub === 'string' && <span className="sub-tip"><Tip text={sub} /></span>}</h3>
          {right}
        </div>
      )}
      {sub && <div className="sub card-sub">{sub}</div>}
      {children}
    </div>
  )
}

export function Legend({ items }) {
  return (
    <div className="legend">
      {items.map((it) => (
        <span key={it.label}>
          <i className={`${it.box ? 'box' : ''} ${it.dash ? 'dash' : ''}`} style={{ background: it.color, color: it.color }} />
          {it.label}
        </span>
      ))}
    </div>
  )
}

export function Chips({ options, value, onChange }) {
  return (
    <div className="chips">
      {options.map((o) => (
        <button key={o.value} className={`chip${o.value === value ? ' on' : ''}`} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  )
}

export function Takeaway({ children, next, onNext, label }) {
  return (
    <div className="takeaway">
      <div>{children}</div>
      {(next || label) && <button className="next" onClick={onNext}>{label || `Next: ${next} →`}</button>}
    </div>
  )
}

export function SectionHead({ section, total, lede, tag, right }) {
  return (
    <div className="head">
      <div className="head-left">
        <span className="bullet ink">{section.num}</span>
        <div>
          <div className="eyebrow">Section {section.num} of {String(total).padStart(2, '0')} · {section.era}</div>
          <h1>{section.title}{tag}</h1>
          <p className="lede">{lede}</p>
        </div>
      </div>
      {right}
    </div>
  )
}

export function Tabs({ options, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={o.value === value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  )
}

// One labeled horizontal bar, scaled against `max`. Bars start at $0.
export function HBar({ label, value, right, color, max, strong }) {
  return (
    <div className="hbar">
      <div className="row"><span>{label}</span><b style={strong ? { color } : undefined}>{right}</b></div>
      <div className="track"><div style={{ width: `${Math.max(0, Math.min(1, value / max)) * 100}%`, background: color }} /></div>
    </div>
  )
}

// A small ⓘ that explains a term on hover or keyboard focus.
export function Tip({ text }) {
  return <span className="tip" tabIndex={0} role="note" aria-label={text} data-tip={text}>i</span>
}
