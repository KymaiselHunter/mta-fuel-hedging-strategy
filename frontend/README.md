# React dashboard

The notebook serves this page. You do not need Node.js to use it:

1. Open `MTA_Fuel_Data_Prep_and_EDA.ipynb` and Run All.
2. Open the link printed by the last cell (<http://127.0.0.1:8765>).

`dist/` is the prebuilt page and is committed on purpose. The server reads one JSON payload built
from the notebook's in-memory results (`/api/payload`); no CSV or PNG is read.

## Assistant

The assistant panel calls Claude (`claude-opus-5-5`) through the notebook's server, only on this
computer. Sign in once with `ant auth login` (or set an `ANTHROPIC_API_KEY` environment variable),
then rerun the dashboard cell. Without credentials, everything else still works.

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
| `src/sections.js` | The five stations on the timeline |
| `src/theme.js` | The one palette (policies, series, scenarios) |
| `src/sections/*.jsx` | One file per page |
| `src/components/Assistant.jsx` | Page-aware chat; one conversation for the whole visit |
| `src/placeholders.js` | **Illustrative** futures curve, scenarios and the toy model for pages 04–05 |

Pages 04 and 05 use placeholders until the scenario model is built in the notebook; then the notebook
adds those results to the payload and `placeholders.js` goes away.
