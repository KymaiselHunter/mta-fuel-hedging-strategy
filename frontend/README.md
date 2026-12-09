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

## Preview build (branch `preview/thiha-past`)

This branch shows only the finished stations: 01 Data, 02 Optimization and 03 Result.
04 Present, 05–06 Future, 07 Backtest and the hedging assistant show a "Currently working on this" card.
Nothing was deleted: the switches live in `src/wip.js`. Set an entry to `false`, rebuild, and that page (or the assistant) comes back.
