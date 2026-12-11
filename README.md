# MTA Diesel Fuel Hedging: Decision Making and Prediction

NYIT · BUSA 630 Decision Making and Prediction · Fall 2026

**Live dashboard: <https://kymaiselhunter.github.io/mta-fuel-hedging-strategy/>**

The MTA buys tens of millions of gallons of diesel a year for its buses. To keep the budget steady it
*hedges*: months ahead of time it locks in a price on part of each month's fuel, and it aims for about
50%. This project asks three questions:

1. **Past, with hindsight:** if MTA had known the real prices, how much should it have locked in, and how
   far was it from that?
2. **Prediction:** without hindsight, could a forecast or a risk-aware optimizer have done better than
   MTA's 50% rule on months the models never trained on?
3. **Decision:** what should MTA lock in for the next 12 months, and how much bad-year risk does each
   choice carry?

Everything comes from one Jupyter notebook. The notebook does the analysis and then serves an interactive
React dashboard built from the same in-memory results. The public link above is a static copy of that
dashboard.

<!-- Screenshots of every page go here once the page layout is final. -->

## The data

| Source | What it gives | Period |
| --- | --- | --- |
| MTA Fuel Hedging open data (`MTA_Fuel_Hedging_20261113 (1).xlsx`) | Gallons hedged and average hedge price for each future fuel month, at each monthly report | Mar 2025 – Nov 2026 |
| 40 MTA "Fuel Hedge Program" board reports (`raw/mta_hedge_reports/`, fetched by `tools/fetch_mta_hedge_reports.py`) | The same table from older PDF reports | Dec 2020 – Feb 2025 |
| MTA Statement of Operations (`MTA_Statement_of_Operations__Beginning_2019_20261113 (1).xlsx`) | Fuel spending in MTA's financial plan, used for the budget comparison | 2019 – 2026 |
| FRED NY Harbor ultra-low-sulfur diesel spot price (`MDFUELNYH (1).xlsx`) | The market price each month | 2006 – Oct 2026 |

Together these give **70 fuel months (January 2021 to October 2026)** where we know how much MTA had locked
in, at what price, and what diesel actually cost. Those 70 months are the yardstick for every method. The
original Excel files are never edited; source links and field definitions are in the notebook.

## How the analysis works

The notebook runs top to bottom in one pass (Run All). Its parts:

**Part 1. Data preparation and EDA.** Reads the workbooks, stacks the older board reports under the open
data, checks every row (reports with broken price columns are flagged and skipped), and keeps one position
per fuel month: the last report before that month.

**Part 2. Hindsight benchmark (perfect foresight).** For each month, a linear program picks the coverage
(0 to 100%) that would have given the lowest fuel bill if the real price had been known. The rule is simple:
lock in everything when the market ended above the hedge price, nothing when it ended below. Solving all 70
months jointly gives the same answer as solving them one at a time, which the notebook checks. Over the 70
months the average cost was **$2.51/gal for MTA as reported**, $2.51 for a constant 50%, $2.84 with no
hedging, and **$2.11 with perfect foresight**. This is a benchmark, not an achievable strategy.

**Part 3. Current exposure.** What MTA already holds for the next 12 months as of the November 2026 report.

**Part 4. Price scenarios.** Four possible paths for diesel over the next year:
*Hedge price* (prices follow today's new-hedge prices), *Bear* and *Bull* (the 10th and 90th percentile of
what happened after past high-price months, scaled to today's $4.95 spot), and *Flat* (spot stays put).
Each scenario gets 500 random paths, so the model looks at 2,000 possible years.

**Part 5. Risk-aware hedging model.** For any amount locked in, the notebook works out the average bill and
the bad-year bill (the average of the worst 5% of paths, CVaR 95%). A risk dial weighs the two:
score = (1 − dial) × average + dial × bad year, plus a penalty for over-hedging before a price fall.
Dial 0 is *cheapest on average*, 0.5 *balanced*, 1 *safest*. A linear program (HiGHS) picks the gallons.

**Part 6. Backtest without perfect information.** The optimizer is rerun at every MTA report since 2021,
using only prices known on that date, and its bills are compared with what MTA actually paid.

**Part 7. The dashboard's model: 50% plus a margin.** MTA's 50% stays as a floor, and the model decides how
much extra (0 to +20%) to add. Tuned on 2021–2025, the best fixed margin is +20% (70% in total).

**Part 8. Two rules, every method.** Each method makes MTA's monthly hedging decision on the 70 months and is
scored in dollars against MTA's real bill:

- *Free hedge*: the method picks 0–95% coverage.
- *50% floor + up to 20%*: the method keeps MTA's 50% and picks a margin.

The methods are fixed rules (flat 50%, a fixed +20% margin), the three optimizer settings, the futures tilt (add coverage
when the scenarios sit above the hedge price; "fear of a spike" counts Bull double), and forecasting models
from class: moving average, exponential smoothing, linear and logistic regression, k-nearest neighbours,
decision tree and a neural network. Perfect foresight is shown as the ceiling.

Forecasting models are trained on **2012–2020** and judged on **2021–2026**. MTA's hedge price only exists
from 2021, so each training month uses the NY Harbor futures price 12 months earlier as a stand-in (EIA's
contracts 1–4, carried out to 12 months; about $0.05/gal from MTA's real prices where both exist). Because we
compared methods and picked winners on 2021–2026, that period is a validation set, not an untouched test,
so the winners' savings are optimistic.

**Part 9. The class toolkit on this data.** Tuning (for example k in k-nearest neighbours), feature
importance, confusion matrices, precision, recall and AUC for "will hedging pay off this month?".

### Main results (2021–2026, saved versus what MTA actually paid)

| Method | Free hedge (0–95%) | 50% floor + up to 20% |
| --- | ---: | ---: |
| Perfect foresight (ceiling) | +$133.6M | +$53.0M |
| Fixed +20% margin (tuned on 2021–25, so in-sample) | | +$47.9M |
| Futures tilt: fear of a spike | | **+$36.6M** |
| Optimization: safest (dial 1) | +$33.8M | +$33.0M |
| Logistic regression | **+$36.1M** (but −$14.2M in the 2026 spike) | +$22.6M |
| Decision tree | +$12.3M | +$20.7M |
| Optimization: balanced (dial 0.5) | +$9.2M | +$9.2M |
| Flat 50% | +$1.6M | +$1.6M |
| No hedging | −$118.0M | |

Locking in more paid off in these years because they had two large price spikes (2022 and 2026). The
optimizer does not forecast; it simply cares about the bad year. The machine-learning models, trained on
calmer 2012–2020 data, mostly expected prices to fall back and were unstable from year to year. With only
about 170 training months they overfit.

## The dashboard

The navbar is a timeline from data, through the past and today, to prediction and the decision:

| # | Page | What it shows |
| --- | --- | --- |
| 01 | Overview | The cover page: what hedging is, how to read the numbers, the nine pages, and the four original datasets (each opens as a spreadsheet) |
| 02 | Data | MTA's hedges and diesel prices month by month; how coverage builds up report by report |
| 03 | Optimization | The hindsight model in the class Excel layout, for any month |
| 04 | Result | MTA vs no hedging, constant 50% and perfect foresight, in dollars and $/gal |
| 05 | Market today | What MTA holds now, the new-hedge prices and the four price scenarios |
| 06 | Forecasts | Each forecasting model on one timeline: training months, then validation months |
| 07 | Risk-aware optimization | How the optimizer decides without a forecast, the risk dial, and what each setting locked in |
| 08 | Scoreboard | Every method side by side: saved vs MTA by rule and period, how much each locked in month by month, downside risk and forecast vs decision skill |
| 09 | Method deep dive | One method vs MTA: how much it locked in each month, what each gallon cost, the months it helped or cost money, and its next 12 months |

Each page has a takeaway and a **Next** button. The **hedging assistant** on the right explains every page
and every chart and answers suggested questions with prepared text built from this notebook run. Custom
questions are disabled for now because no API key is connected. Running locally, you can paste your own
Anthropic or OpenAI key into the panel; it is held in the kernel's memory only, never written to disk or
logs, and never sent back to the browser.

The dashboard has Auto, Light and Dark themes and fits laptop and desktop windows (1280×720 to 1920×1080)
without scrolling, with a phone layout as well.

## Run it yourself

1. Install Python 3.12 and the requirements: `python -m pip install -r requirements.txt`.
2. Put the three Excel files in `raw/` or next to the notebook.
3. Open `MTA_Fuel_Data_Prep_and_EDA.ipynb`, restart the kernel and **Run All**.
4. Open the link printed by the last cell (<http://127.0.0.1:8765>). Keep the kernel running.

Settings in the notebook:

- `EXPORT_FILES = False` keeps results in memory and writes no CSVs or PNGs.
- `LAUNCH_APP = False` in the last cell gives a report-only run.
- `LAUNCH_DASHBOARD = True` also opens the earlier Gradio app (off by default).

The notebook reads only the original inputs. It does not read the exported CSVs or PNGs, run other
notebooks, or import local analysis modules. `data/`, `audit/` and `figures/` are optional outputs.

## Repository layout

| Path | What it holds |
| --- | --- |
| `MTA_Fuel_Data_Prep_and_EDA.ipynb` | The whole analysis and the dashboard server |
| `raw/` | Original inputs and the older MTA board reports |
| `frontend/` | React dashboard source (`src/`) and the prebuilt page (`dist/`); see `frontend/README.md` |
| `tests/` | `python -m unittest discover -s tests -v`; tests read definitions from tagged notebook cells |
| `tools/fetch_mta_hedge_reports.py` | Downloads and parses the 2020–2025 board reports |
| `data/`, `figures/`, `audit/` | Optional exports from a run |
| `contributions/` | Team members' original work, kept for provenance |

## Limits

- Prices come from the NY Harbor spot series; MTA's actual delivered price differs by a roughly fixed margin.
- Dollar figures use estimated gallons (hedged gallons ÷ reported coverage).
- The hindsight benchmark and Part 2's single-month model treat MTA's average hedge price as available for
  any extra gallons.
- 70 months contain two big spikes, which drive much of every total.
- The four scenarios are weighted equally.
- Nothing here is trading advice.
