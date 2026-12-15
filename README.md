# MTA Diesel Fuel Hedging Strategy

**How much diesel should the MTA protect against a price spike, and how much flexibility should it keep in case
prices fall?**

**Authors:** [Kyle Bautista](https://github.com/KymaiselHunter) and
[Thiha Kyawswar](https://www.linkedin.com/in/thiha-kyawswar-51a6131a6/)  
NYIT · BUSA 630 · Decision Making and Prediction · Fall 2026

| Start here | |
| --- | --- |
| **Live interactive dashboard** | [kymaiselhunter.github.io/mta-fuel-hedging-strategy](https://kymaiselhunter.github.io/mta-fuel-hedging-strategy/) |
| **Final written report (PDF)** | [report/BUSA630_MTA_Diesel_Fuel_Hedging_Report_Bautista_Kyawswar.pdf](report/BUSA630_MTA_Diesel_Fuel_Hedging_Report_Bautista_Kyawswar.pdf) · [open in the browser](https://kymaiselhunter.github.io/mta-fuel-hedging-strategy/report/BUSA630_MTA_Diesel_Fuel_Hedging_Report_Bautista_Kyawswar.pdf) |
| **Final written report (Word)** | [report/BUSA630_MTA_Diesel_Fuel_Hedging_Report_Bautista_Kyawswar.docx](report/BUSA630_MTA_Diesel_Fuel_Hedging_Report_Bautista_Kyawswar.docx) |
| **Main Jupyter notebook** | [MTA_Diesel_Fuel_Hedging_Optimization.ipynb](MTA_Diesel_Fuel_Hedging_Optimization.ipynb) · [read it as a web page](https://kymaiselhunter.github.io/mta-fuel-hedging-strategy/notebook/MTA_Diesel_Fuel_Hedging_Optimization.html) (no Jupyter needed) |
| **70-month comparison data** | [results/mta_70_month_comparison.csv](results/mta_70_month_comparison.csv) |
| **Run it yourself** | [Running the project locally](#running-the-project-locally) |

![Overview page of the dashboard](docs/img/overview.png)

The MTA buys diesel for its buses and **hedges** part of it: months ahead, it fixes the price of roughly half of each
month's expected fuel. We rebuilt 70 delivery months (January 2021 to October 2026) from the MTA's public hedge
reports and New York Harbor diesel prices, asked what the best decision would have been with hindsight, tried to
forecast when hedging would pay off, and tested a risk-aware purchasing plan against 2,000 simulated price paths.

We did not have the MTA's invoices or swap settlements, so every historical cost is an estimate: the *modeled cost at
the MTA's reported coverage*, not what the MTA was billed.

## What we found

- **Fixed 70% coverage performed best over the historical sample.** Under our 50%–70% coverage rule it was the
  strongest choice on 2021–24 validation and saved $49.0M against modeled MTA coverage over all 70 months
  ($18.7M on the January–October 2026 test).
- **The sample contains significant price shocks that favor higher coverage.** All ten test months rewarded more
  hedging, so the test says little about a falling market.
- **About 90% of the fixed 70% advantage came from 2022 ($25.4M) and January–October 2026 ($18.7M).** It cost about
  $0.86M more than modeled MTA coverage in 2024 and $0.80M more in 2025.
- **Perfect foresight shows considerable theoretical room for improvement:** $154.4M below modeled MTA coverage over
  70 months if every gallon could be repriced with hindsight.
- **No tested method consistently identified those opportunities in advance.** Fourteen policies were compared: fixed
  targets, seven forecasting methods, three risk settings and two scenario-based rules.
- **Forecasting performance varied considerably across evaluation periods.** Logistic regression picked the cheaper
  option in 39 of 48 validation months but only 1 of 10 test months.
- **A 50% baseline with a flexible margin of up to 20 percentage points is a promising approach for further
  evaluation**, against fixed 50% and 70% targets and through periods of sustained price declines.
- **The historical results do not establish that permanently increasing coverage is universally optimal.**

| Savings vs modeled MTA coverage, 50%–70% rule | Validation 2021–24 | 2025 | Test Jan–Oct 2026 | All 70 months |
| --- | ---: | ---: | ---: | ---: |
| Fixed 70% target | $31.1M | −$0.8M | $18.7M | $49.0M |
| Spike-weighted futures tilt (best adaptive) | $25.5M | −$0.9M | $13.2M | $37.8M |
| Balanced risk-aware optimization | $7.3M | −$0.5M | $3.5M | $10.4M |
| Fixed 50% target | $0.3M | −$0.2M | $1.1M | $1.2M |
| Perfect foresight (benchmark, not a strategy) | $35.1M | $0.4M | $18.7M | $54.2M |

Across the same 70 months, the MTA's reported hedge positions lowered estimated diesel commodity costs by $128.1M
relative to buying everything at spot. The 50%–70% band is a project assumption: the MTA's published approach builds
toward about 50% coverage, and we let methods add up to 20 percentage points on top. It is not an MTA limit.

**Next 12 months (December 2026 to November 2027).** Reaching 70% coverage would add about 14.9 million gallons.
Compared with keeping existing hedges alone, the simulated average bill falls by $11.0M; in the falling-price scenario
it rises by $7.2M. A separate optimization allowing up to 95% coverage selects about 83% at the default risk and regret
settings. Choosing a higher cap is a policy decision that the historical test cannot settle. Before changing policy,
the MTA would need current swap quotes, expected fuel volumes and approved limits.

The [written report](report/BUSA630_MTA_Diesel_Fuel_Hedging_Report_Bautista_Kyawswar.pdf) explains the method and
results in five pages; the notebook holds every calculation behind them.

## What is in this repository

```
MTA_Diesel_Fuel_Hedging_Optimization.ipynb   the analysis: data preparation, optimization, forecasts, risk model, results
report/                  final written report, PDF and Word
results/                 mta_70_month_comparison.csv, one row per delivery month (written by the notebook)
raw/                     original input data, never edited
  MTA_Fuel_Hedging_20261113.xlsx                         MTA open data: hedge positions, Mar 2025 – Nov 2026
  mta_hedge_reports/                                     MTA Fuel Hedge Program reports, Dec 2020 – Apr 2025 (+ combined CSV)
  MDFUELNYH.xlsx                                         FRED: NY Harbor diesel spot price, monthly
  eia_ny_harbor_ho_ulsd_futures_*.csv, eia_ho_futures/   EIA: NY Harbor heating oil futures, contracts 1–4
  MTA_Statement_of_Operations__Beginning_2019_20261113.xlsx   MTA operating budget (context only)
frontend/                the interactive dashboard (React, Plotly, Vite)
  public/payload.json    every number the dashboard shows, written by the notebook's last cell
  dist/                  prebuilt dashboard for the notebook's local server
  src/                   dashboard source code, one file per page in src/sections/
docs/
  img/                   screenshots used in this README
  notebook/              HTML copy of the executed notebook
tests/                   unit tests for the optimization, risk model and dashboard data
tools/                   scripts that downloaded the MTA reports and EIA futures, and optional run bookkeeping
contributions/thiha/     Thiha's original optimization notebook and its audit, kept for the contribution record
.github/workflows/       builds and publishes the dashboard, report and notebook copy to GitHub Pages
requirements.txt         Python packages (minimum versions); requirements-lock.txt has the exact versions used
```

## A tour of the dashboard

The timeline at the top runs from the data, through the past and today, to the risk-aware model, prediction and the
decision. Each page ends with a one-line takeaway and a **Next** button. The notebook's Sections 1–12 follow the same
pages, and the Overview page has a **View report** link to the written report.

| # | Page | The question it answers |
| --- | --- | --- |
| 01 | Overview | What is the business question, and what is the short answer? |
| 02 | Data | What did the MTA hedge each month, and what did diesel cost? |
| 03 | Optimization | With perfect hindsight, what coverage would have cost least each month? |
| 04 | Result | How did modeled MTA coverage compare with no hedging, a flat 50% and perfect hindsight? |
| 05 | Market today | What does the MTA already hold, and what would a new hedge cost? |
| 06 | Risk set-up | What could diesel cost next year? Four assumed scenarios and 2,000 simulated price paths |
| 07 | Risk model | The page 03 Solver layout with those paths: new gallons per month, balancing the average bill, expensive years and overpaying if prices fall |
| 08 | Risk result | What the risk-aware plan protects against and costs, next to a month-by-month historical replay |
| 09 | Forecasts | Can models predict the price better than the hedge price does? |
| 10 | Scoreboard | Which methods performed best on validation, and how did they do on the test? |
| 11 | Head-to-head | How and why do two methods differ month by month? |
| 12 | Recommendation | What could the MTA do next, what does it cost over 12 months, and what if prices fall? |

![Risk model page](docs/img/riskopt.png)

**Risk-aware** takes three pages, in the same order as the hindsight ones. The set-up shows four assumed price
scenarios (rising prices, falling prices, flat prices and the hedge-price path, 25% each) with 500 simulated paths
each. The model page is the hindsight Solver sheet again: it chooses new gallons for the next 12 months together,
weighing the average bill, the average of the worst 5% of years (λ) and a regret penalty for locking in too much
before prices fall. The result page compares the plan with keeping existing hedges and shows a separate
month-by-month historical replay.

![Scoreboard page](docs/img/scoreboard.png)

**Scoreboard** ranks every method: optimization settings, scenario rules, smoothing forecasts and five
machine-learning models, picked on validation (2021–24) and judged once on the January–October 2026 test. Fixed
rules and perfect foresight are shown beside the ranking. Pick two methods and press **Compare methods** to open
them on the next page with the same hedge rule and period.

![Head-to-head page](docs/img/headtohead.png)

**Head-to-head** puts any two methods on the same months, fuel and hedge rule: how much each locked in, what each
cost, the monthly difference and its running total.

![Recommendation page](docs/img/recommendation.png)

**Recommendation** starts on the strategy chosen on validation 2021–24 (never on the test), shows what to lock in
now, its modeled 12-month bill and worst-5% average against keeping existing hedges only, what happens if diesel
rises, falls, stays flat or follows the hedge curve, and the full purchase schedule through September 2028.

A side panel explains every page and chart and gives prepared answers to suggested questions, built from the same
notebook results. The public site does not offer free-form chat. The dashboard has light, dark and auto themes and
is laid out for laptop and projector windows (1280×720 to 1920×1080), with a phone layout.

## The data

| Dataset | Source | What it gives |
| --- | --- | --- |
| MTA fuel hedging | [MTA open data (data.ny.gov)](https://data.ny.gov/Transportation/MTA-Fuel-Hedging/dips-jfpb) | Gallons hedged and the average hedge price for each future month, reports from March 2025 to November 2026 |
| MTA Fuel Hedge Program reports | MTA board-book reports (40 used, December 2020 to February 2025) | The same table for earlier reports. 42 files were downloaded; March and April 2025 are taken from the open data |
| NY Harbor diesel spot price | [FRED, St. Louis Fed (MDFUELNYH)](https://fred.stlouisfed.org/series/MDFUELNYH) | Monthly diesel benchmark, June 2006 to October 2026 |
| NY Harbor diesel futures | [U.S. Energy Information Administration](https://www.eia.gov/dnav/pet/pet_pri_fut_s1_d.htm) | Contracts 1–4, used to build the hedge price for the forecasting models' training years before the MTA's reports |
| MTA Statement of Operations | [MTA open data (data.ny.gov)](https://data.ny.gov/Transportation/MTA-Statement-of-Operations-Beginning-2019/yg77-3tkj) | Context only: the MTA's operating budget, shown on Overview and Data. No result uses it |

All market data is frozen at the November 2026 report; nothing is downloaded when the notebook runs. Twelve of the
70 delivery months use an older position because the immediately preceding monthly report was not available. The
budget line on some charts is a proxy (the MTA's adopted budget price × estimated gallons), not the MTA's budget.

**70-month comparison table.** [results/mta_70_month_comparison.csv](results/mta_70_month_comparison.csv) has one
row per delivery month with the evaluation period, the position source, estimated gallons, the spot and reported
hedge prices, reported coverage, and the modeled cost per gallon unhedged, at the MTA's reported coverage, at a
constant 50% and with perfect foresight, plus the fixed 70% target and the spike-weighted futures tilt (coverage and
dollars saved against modeled MTA coverage). The notebook writes it from the same in-memory results as the dashboard;
nothing in it is calculated separately. Costs are commodity costs in US dollars per gallon, before delivery charges
and fees.

## How it is built

One notebook does all the analysis and writes the dashboard's data:

- data cleaning and validation,
- a hindsight optimization (linear programming),
- price scenarios and a risk-aware optimizer (CVaR with a regret penalty, solved with HiGHS),
- a month-by-month historical replay,
- forecasting models trained on data through 2020, compared on 2021–24 and tested on January–October 2026: moving
  average, exponential smoothing, linear and logistic regression, k-nearest neighbours, a decision tree and a
  neural network.

The notebook follows the dashboard: Sections 1–12 match pages 01–12, then Appendix A (model checks) and Appendix B
(exports and the dashboard build). The dashboard is React with Plotly charts, built with Vite; GitHub Pages shows the
precomputed notebook results.

## Running the project locally

You need Python 3.12 and, only to rebuild the dashboard, Node.js 22.

**1. Set up Python** (from the project folder):

```
python -m venv .venv
.venv\Scripts\activate            # Windows; on macOS or Linux: source .venv/bin/activate
python -m pip install -r requirements-lock.txt
```

`requirements-lock.txt` pins the exact versions used for the submitted results; `requirements.txt` lists minimum
versions if you prefer the newest packages.

**2. Run the notebook.** Open `MTA_Diesel_Fuel_Hedging_Optimization.ipynb` in Jupyter or VS Code, restart the kernel
and run all cells (about 6 minutes). The inputs are read from `raw/`. The last cells write
`frontend/public/payload.json` and `results/mta_70_month_comparison.csv`, and start a local copy of the dashboard at
<http://127.0.0.1:8765>. Set `LAUNCH_APP = False` in the last cell to skip the server. Optional CSV and audit
exports go to `data/`, `audit/` and `figures/` (not tracked).

**3. Run the tests:**

```
python -m unittest discover -s tests -v
```

**4. Rebuild the dashboard (optional).** The repository already contains a prebuilt copy, so this is only needed after
changing `frontend/src`:

```
cd frontend
npm ci
npm run dev                         # live page at http://localhost:5173, using the running notebook
npm run build                       # refresh dist/ for the notebook's local server
```

The public website is built by `.github/workflows/pages.yml` with `VITE_STATIC=1`, which bundles
`frontend/public/payload.json`; it also publishes the PDF report and the notebook's HTML copy. On Windows PowerShell,
set the variable with `$env:VITE_STATIC = '1'` before `npx vite build --outDir site`.

### Viewing the notebook without running it

The notebook is large (about 5 MB with outputs), and GitHub's preview may not load it. Three alternatives:

- the [web copy on GitHub Pages](https://kymaiselhunter.github.io/mta-fuel-hedging-strategy/notebook/MTA_Diesel_Fuel_Hedging_Optimization.html),
- the same file in this repository, [docs/notebook/MTA_Diesel_Fuel_Hedging_Optimization.html](docs/notebook/MTA_Diesel_Fuel_Hedging_Optimization.html)
  (download it and open it in a browser),
- [nbviewer](https://nbviewer.org/github/KymaiselHunter/mta-fuel-hedging-strategy/blob/main/MTA_Diesel_Fuel_Hedging_Optimization.ipynb).

Interactive charts in Sections 5–12 also carry a static image, so they display in all three.

## Limits

- Costs are modeled from reported positions and the NY Harbor benchmark, not invoices or swap settlements. The
  MTA's delivered price differs by delivery charges, fees and basis.
- Methods were chosen on 2021–24 validation and scored once on January–October 2026. Forecast performance changed
  across periods: models that looked useful on validation did not hold up on the test.
- Six years with two large price spikes (2022 and 2026) drive most totals. All ten test months rewarded more
  hedging, so the test says little about a falling market.
- The four price scenarios get equal 25% weights by assumption. Simulated outcomes are conditional estimates, not
  forecasts.
- Monthly gallons are estimated from hedged gallons and reported coverage.
- This is a course project for NYIT BUSA 630, not trading advice.

## Project history and AI use

The version presented in class on December 14, 2026 is preserved as the tag
[`v1.0-class-presentation`](https://github.com/KymaiselHunter/mta-fuel-hedging-strategy/tree/v1.0-class-presentation)
and the branch `archive/class-presentation-2026-12-14`. The final submission is the tag `v1.1-final-submission`; it
adds the written report, final file names and this documentation without changing any result. Thiha's original
optimization notebook is preserved under `contributions/thiha/` with its audit.

We used AI coding assistants (Claude and ChatGPT/Codex) to help write code, check calculations and draft text. We
reviewed the outputs, reran the notebook end to end, compared the regenerated dashboard data with the checked-in
file and ran the test suite before publishing.
