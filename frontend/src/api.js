// Where the app gets its numbers and its AI answers.
// Notebook mode (default build): everything goes through the notebook's FastAPI server (/api/...).
// Public-site mode (`VITE_STATIC=1 vite build`, used for GitHub Pages): the numbers come from a bundled
// payload.json, and the assistant calls Anthropic or OpenAI straight from the visitor's browser with a key the
// visitor pastes. That key lives only in this page's memory: never stored, never sent anywhere but the AI company,
// and gone on reload. No key of ours is ever shipped with the site.
import PAGE_NOTES from './pageNotes.json'

export const STATIC = import.meta.env.VITE_STATIC === '1'

const MODELS = {
  anthropic: { model: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', company: 'Anthropic' },
  openai: { model: 'gpt-6.2-sol', label: 'GPT-6.2 Sol', company: 'OpenAI' },
}

let payload = null
const visitorKey = { value: null, provider: null }

export async function loadPayload() {
  const r = await fetch(STATIC ? `${import.meta.env.BASE_URL}payload.json` : '/api/payload')
  if (!r.ok) throw new Error(r.status)
  payload = await r.json()
  return payload
}

const status = (extra = {}) => ({
  ai: !!visitorKey.value, pasted_key: !!visitorKey.value,
  model: visitorKey.provider ? MODELS[visitorKey.provider].label : null, ...extra,
})

const keyProvider = (k) => (k.startsWith('sk-ant-') ? 'anthropic' : k.startsWith('sk-') ? 'openai' : null)

function headers(provider, key) {
  return provider === 'anthropic'
    ? { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true', 'content-type': 'application/json' }
    : { Authorization: `Bearer ${key}`, 'content-type': 'application/json' }
}

// One cheap request (model lookup, no tokens) to see whether the key works. Returns '' or why not.
async function tryKey(provider, key) {
  const cfg = MODELS[provider]
  const url = provider === 'anthropic' ? `https://api.anthropic.com/v1/models/${cfg.model}` : `https://api.openai.com/v1/models/${cfg.model}`
  try {
    const r = await fetch(url, { headers: headers(provider, key) })
    if (r.ok) return ''
    if (r.status === 404) return `This key cannot use ${cfg.label}.`
    return 'That key was not accepted.'
  } catch { return `${cfg.company} could not be reached (internet connection?).` }
}

export async function getStatus() {
  if (STATIC) return status()
  return (await fetch('/api/status')).json()
}

// Returns { ok, status }.
export async function setKey(key) {
  if (!STATIC) {
    const res = await fetch('/api/key', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }) })
    return { ok: res.ok, status: await res.json() }
  }
  const provider = keyProvider(key)
  if (!provider) return { ok: false, status: status({ error: 'That does not look like an Anthropic (sk-ant-...) or OpenAI (sk-...) key.' }) }
  const why = await tryKey(provider, key)
  if (why) return { ok: false, status: status({ error: why }) }
  Object.assign(visitorKey, { value: key, provider })
  return { ok: true, status: status() }
}

export async function clearKey() {
  if (!STATIC) return (await fetch('/api/key', { method: 'DELETE' })).json()
  Object.assign(visitorKey, { value: null, provider: null })
  return status()
}

// Same facts and instructions the notebook server gives the model (_assistant_system in the notebook).
function systemPrompt(page, context) {
  const p = payload
  const facts = { meta: p.meta, hindsight_averages: p.hindsight.averages, exposure_kpis: p.exposure.kpis, explore_kpis: p.explore.kpis }
  if (page === 'explore' && p.explore.sources) facts.sources = p.explore.sources
  if (['optimization', 'result', 'backtest'].includes(page)) facts.hindsight_months = p.hindsight.months
  const rm = p.risk_model
  if (rm && ['market', 'plan', 'scenarios', 'backtest'].includes(page)) {
    facts.risk_settings = rm.settings
    facts.planning_months = rm.months
    facts.today_benchmarks = rm.today.benchmarks
    if (page === 'market') facts.scenario_centres = rm.scenarios
    if (page === 'plan' || page === 'scenarios') {
      facts.best_if_known = rm.today.best_if_known
      facts.dial_grid = [...rm.dial_grid.filter((g) => !g.band), ...rm.dial_grid.filter((g) => g.band && g.regret === rm.settings.regret)]
    }
    if (page === 'backtest') {
      facts.backtest_months = rm.backtest.months
      facts.backtest_grid = rm.backtest_grid.map(({ cost, ...g }) => g)
      facts.long_history = rm.backtest.long_history
    }
  }
  return 'You are the hedging assistant inside a dashboard that analyzes MTA diesel fuel hedging. '
    + 'Answer in 2-5 short sentences of plain, professional language for business and finance readers. Do not mention classes or coursework. '
    + 'Use only the numbers given below; if a number is not given, say you do not have it. '
    + 'Pages 05-07 use the notebook risk-aware model; its numbers depend on the settings named in the page context. '
    + 'Never present the hindsight optimum as achievable.\n\n'
    + `Current page: ${PAGE_NOTES[page] || page}\n`
    + `Selected on the page: ${context || 'nothing'}\n\n`
    + `Model results (JSON): ${JSON.stringify(facts)}`
}

// Returns the server-shaped reply: { reply, offline?, ai? }.
export async function chat({ page, context, messages }) {
  if (!STATIC) {
    const res = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ page, context, messages }) })
    return res.json()
  }
  const { value: key, provider } = visitorKey
  if (!key) return { offline: true, ai: false, reply: 'Add an API key below to ask your own questions.' }
  const cfg = MODELS[provider]
  const msgs = messages.slice(-20).filter((t) => ['user', 'assistant'].includes(t.role) && t.content.trim())
  const system = systemPrompt(page, context)
  let r
  try {
    r = provider === 'anthropic'
      ? await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: headers(provider, key), body: JSON.stringify({
        model: cfg.model, max_tokens: 4000, system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }], messages: msgs }) })
      : await fetch('https://api.openai.com/v1/responses', { method: 'POST', headers: headers(provider, key), body: JSON.stringify({
        model: cfg.model, instructions: system, input: msgs, max_output_tokens: 4000 }) })
  } catch {
    return { offline: true, ai: true, reply: `${cfg.company} could not be reached. Check the internet connection and ask again.` }
  }
  if (r.status === 401 || r.status === 403) {
    Object.assign(visitorKey, { value: null, provider: null })
    return { offline: true, ai: false, reply: `${cfg.company} stopped accepting the key. Add a new key below.` }
  }
  if (r.status === 429 || r.status >= 500) return { offline: true, ai: true, reply: `${cfg.label} is busy right now. Wait a few seconds and ask again.` }
  if (!r.ok) return { offline: true, ai: true, reply: `${cfg.label} could not answer that (error ${r.status}). Try again or ask another question.` }
  const j = await r.json()
  if (provider === 'anthropic') {
    if (j.stop_reason === 'refusal') return { reply: "I can't help with that one. Try asking about the charts on this page." }
    return { reply: j.content.filter((b) => b.type === 'text').map((b) => b.text).join('') }
  }
  return { reply: (j.output || []).flatMap((o) => o.content || []).filter((c) => c.type === 'output_text').map((c) => c.text).join('') }
}
