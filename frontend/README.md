# React dashboard

The notebook serves this page. You do not need Node.js to use it:

1. Open `MTA_Fuel_Data_Prep_and_EDA.ipynb` and Run All.
2. Open the link printed by the last cell (<http://127.0.0.1:8765>).

`dist/` is the prebuilt page and is committed on purpose. The server reads one JSON payload built
from the notebook's in-memory results (`/api/payload`); no CSV or PNG is read.

## Assistant

The assistant panel calls Claude (Anthropic, default) or GPT (OpenAI) through the notebook's server.
Models are set in `ASSISTANT_MODELS` in the dashboard cell. Either set up this computer (`ant auth login`
or `ANTHROPIC_API_KEY`; `OPENAI_API_KEY` plus `pip install openai` for GPT) and rerun the dashboard cell,
or paste a key into the panel: it is held only in the kernel's memory. Without a key, the suggested
questions get prepared answers and everything else still works.

## Editing the page

Needs Node.js 20+.

```
cd frontend
npm install
npm run dev      # live-reload page at http://localhost:5173, uses the running notebook's /api
npm run build    # refresh dist/ before committing
```

| File | What it holds |
| --- | --- |
| `src/sections.js` | The seven stations on the timeline (Data, Past, Present, Future, Verdict) |
| `src/theme.js` | The one palette (policies, series, scenarios), light and dark |
| `src/sections/Optimization.jsx` | 02, the hindsight model in the class Excel colors with a month picker |
| `src/sections/Result.jsx` | 03, the policy comparison (unhedged, constant 50%, MTA actual, perfect foresight) |
| `src/sections/Backtest.jsx` | 07, the closing verdict |
| `src/sections/*.jsx` | One file per page |
| `src/components/Assistant.jsx` | Page-aware chat; one conversation for the whole visit |
| `src/placeholders.js` | **Illustrative** futures curve, scenarios and the toy model for pages 05–06, and the stand-in risk-aware rule on 07 |

Pages 05 and 06 (and the purple line on 07) use placeholders until the scenario model and the walk-forward
backtest are built in the notebook; then the notebook adds those results to the payload and `placeholders.js` goes away.

The navbar switch picks Auto (follows the system setting), Light or Dark; the choice is remembered in the browser.

## Public copy (GitHub Pages)

The website at https://kymaiselhunter.github.io/mta-fuel-hedging-strategy/ is rebuilt by
`.github/workflows/pages.yml` on every push to `main` that changes `frontend/`. Its numbers come from
`frontend/public/payload.json`, which the notebook's last cell writes on every run. To update the site:
run the notebook, commit `frontend/public/payload.json` (and any app changes), and push to `main`.

`VITE_STATIC=1 npx vite build` makes that copy locally: relative paths, the bundled `payload.json`, and no
notebook server. Its assistant gives the prepared answers; if the key box is turned on, visitors who paste their
own Anthropic or OpenAI key get live answers sent straight from their browser to that company (`src/api.js`).
No key ships with the site.
