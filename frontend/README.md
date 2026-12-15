# React dashboard

The published dashboard uses React and Plotly. Its 12 pages follow Sections 1–12 of the notebook
(`MTA_Diesel_Fuel_Hedging_Optimization.ipynb`). The notebook builds the dashboard data and solves the supported risk settings
in advance. The public site loads these results, compares policies and displays prepared answers. The optional local
server and Gradio interface are separate from the public deployment.

## Public copy (GitHub Pages)

The website at https://kymaiselhunter.github.io/mta-fuel-hedging-strategy/ is rebuilt by
`.github/workflows/pages.yml` on every push to `main` that changes `frontend/`. Its numbers come from
`frontend/public/payload.json`, which the notebook's last cell writes on every run. To update the site: run the
notebook, commit `frontend/public/payload.json` (and any app changes), and push to `main`. Never edit the JSON by
hand.

`VITE_STATIC=1 npx vite build` makes that copy locally: relative paths, the bundled `payload.json`, and no notebook
server. The side panel ("Dashboard guide") shows page explanations and prepared answers to suggested questions; the
public site has no free-form chat.

## Local copy from the notebook

1. Open the notebook and Run All.
2. Open the link printed by the last cell (<http://127.0.0.1:8765>).

`dist/` is the prebuilt page and is committed on purpose. The local server reads one JSON payload built from the
notebook's in-memory results (`/api/payload`).

Optional: with the notebook running locally, the side panel can also answer typed questions with Claude
(Anthropic) or GPT (OpenAI) if this computer is set up (`ANTHROPIC_API_KEY`, or `OPENAI_API_KEY` plus
`pip install openai`). Models are set in `ASSISTANT_MODELS` in the dashboard cell. Without a key, the suggested
questions get prepared answers and everything else works the same.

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
| `src/sections.js` | The 12 pages, in order, and their timeline groups |
| `src/sections/*.jsx` | One file per page (for example `Optimization.jsx` is 03, `RiskOpt.jsx` is 07, `Scoreboard.jsx` is 10, `Recommend.jsx` is 12) |
| `src/guide.jsx` | "About this dashboard": what each page shows, its data and its limits |
| `src/questions.js` | Suggested questions and their prepared answers, computed from the payload |
| `src/theme.js` | The palette (policies, series, scenarios), light and dark |
| `src/components/Assistant.jsx` | The side panel (dashboard guide and prepared answers) |
| `src/api.js` | Loads the payload (bundled on the public site, from the notebook server locally) |

The navbar switch picks Auto (follows the system setting), Light or Dark; the choice is remembered in the browser.
