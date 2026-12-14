# Fuel Hedging Lab

**Created by Kyle Bautista and Thiha Kyawswar**  
NYIT · BUSA 630 · Decision Making and Prediction · Fall 2026

**A decision dashboard for MTA's diesel fuel hedging: what it did, what it could have done, and what to lock in next.**

[**Open the live dashboard →**](https://kymaiselhunter.github.io/mta-fuel-hedging-strategy/) · [GitHub repository](https://github.com/KymaiselHunter/mta-fuel-hedging-strategy)

![Overview](docs/img/overview.png)

MTA buys diesel for its buses and **hedges** part of it: months ahead, it fixes the price of roughly half of each
month's expected fuel. Fuel Hedging Lab asks one question for a budget team: **how much diesel should MTA protect
against a price spike, and how much flexibility should it keep in case prices fall?**

We modeled costs from MTA's publicly reported hedge positions and New York Harbor diesel prices. We did not have
MTA's invoices or swap settlements, so every historical cost is an estimate: the modeled cost at MTA's reported
coverage, not what MTA was billed.

## What we found

Across 70 delivery months from January 2021 through October 2026, MTA’s reported hedge positions lowered estimated
diesel commodity costs by $128.1 million relative to buying everything at spot. We modeled costs from public hedge
positions and New York Harbor diesel prices. We did not have MTA’s invoices or swap settlements.

Under our 50%–70% coverage rule, the fixed 70% target performed best on 2021–24 validation data. We scored 2025
separately because its price outcomes arrived while 2026 decisions were being made. On the January–October 2026
test, the fixed target cost $18.7 million less than modeled MTA coverage. The best adaptive method on validation,
the spike-weighted futures tilt, cost $13.2 million less on the same test.

All ten test months favored additional hedging. A fixed 70% target therefore matched the best possible result
within that range without forecasting a single price. Its performance in falling markets remains a concern.

For December 2026 through November 2027, reaching 70% coverage would add approximately 14.9 million gallons.
Compared with keeping existing hedges alone, the simulated average bill falls by $11.0 million. In the
falling-price scenario it rises by $7.2 million. A separate optimization allowing up to 95% coverage selects about
83% at the default risk and regret settings.

| Savings vs modeled MTA coverage, 50%–70% rule | Validation 2021–24 | 2025 | Test Jan–Oct 2026 | All 70 months |
| --- | ---: | ---: | ---: | ---: |
| Fixed 70% target | $31.1M | −$0.8M | $18.7M | $49.0M |
| Spike-weighted futures tilt (best adaptive) | $25.5M | −$0.9M | $13.2M | $37.8M |
| Balanced optimization | $7.3M | −$0.5M | $3.5M | $10.4M |
| Perfect foresight (benchmark, not a strategy) | $35.1M | $0.4M | $18.7M | $54.2M |

About 90% of the fixed target's $49.0M historical advantage came from 2022 ($25.4M) and January–October 2026
($18.7M); it cost about $0.86M more than modeled MTA coverage in 2024 and $0.80M more in 2025.

**Why 70% and not 83%?** The fixed 70% target is the strongest validation choice within the assumed 50%–70% band
and already sits at its ceiling. The 83% plan comes from a different model that allows up to 95% coverage. In our
simulations it lowers the average bill by another $8.4M and the worst-5% average by $34.1M, but it adds about
8.5M more gallons and costs $2.9M more on average if prices fall. Choosing it is a policy decision about the cap,
which the historical test cannot settle.

> We would evaluate a 70% target within the 50%–70% policy range. It was the strongest validation choice and the
> highest coverage we tested in that range. Going beyond 70% buys more protection in our scenarios and gives up more
> benefit if diesel gets cheaper. Before changing policy, confirm current swap quotes, expected fuel volumes and
> approved limits.

The 50%–70% band is a project assumption: MTA's published approach builds toward about 50% coverage, and we let
methods add up to 20 percentage points on top. It is not an MTA limit.

## A tour of the dashboard

The timeline at the top runs from the data, through the past and today, to the risk-aware model (set-up,
optimization, result, in the same order as the hindsight pages), prediction and the decision. Each page ends with a
one-line takeaway and a **Next** button. The notebook's Sections 1–12 follow the same pages.

| # | Page | The question it answers |
| --- | --- | --- |
| 01 | Overview | What is the business question, and what is the short answer? |
| 02 | Data | What did MTA hedge each month, and what did diesel cost? |
| 03 | Optimization | With perfect hindsight, what coverage would have cost least each month? |
| 04 | Result | How did modeled MTA coverage compare with no hedging, a flat 50% and perfect hindsight? |
| 05 | Market today | What does MTA already hold, and what would a new hedge cost? |
| 06 | Risk set-up | What could diesel cost next year? Four assumed scenarios and 2,000 simulated price paths |
| 07 | Risk model | The page 03 Solver layout with those paths: new gallons per month, balancing the average bill, expensive years and overpaying if prices fall |
| 08 | Risk result | What the risk-aware plan protects against and costs, next to a month-by-month historical replay |
| 09 | Forecasts | Can models predict the price better than the hedge price does? |
| 10 | Scoreboard | Which methods performed best on validation, and how did they do on the test? |
| 11 | Head-to-head | How and why do two methods differ month by month? |
| 12 | Recommendation | What should MTA do next, what does it cost over 12 months, and what if prices fall? |

![Risk-aware](docs/img/riskopt.png)

**Risk-aware** takes three pages, in the same order as the hindsight ones. The set-up shows four assumed price
scenarios (rising prices, falling prices, flat prices and the hedge-price path, 25% each) with 500 simulated paths
each. The model page is the hindsight Solver sheet again: it chooses new gallons for the next 12 months together,
weighing the average bill, the average of the worst 5% of years (λ) and a regret penalty for locking in too much
before prices fall. The result page compares the plan with keeping existing hedges and shows a separate
month-by-month historical replay.

![Scoreboard](docs/img/scoreboard.png)

**Scoreboard** ranks every method: optimization settings, scenario rules, smoothing forecasts and five
machine-learning models, picked on validation (2021–24) and judged once on the January–October 2026 test. Fixed
rules and perfect foresight are shown beside the ranking. Pick two methods and press **Compare methods** to open
them on the next page with the same hedge rule and period.

![Head-to-head](docs/img/headtohead.png)

**Head-to-head** puts any two methods on the same months, fuel and hedge rule: how much each locked in, what each
cost, the monthly difference and its running total.

![Recommendation](docs/img/recommendation.png)

**Recommendation** starts on the strategy chosen on validation 2021–24 (never on the test), shows what to lock in
now, its modeled 12-month bill and worst-5% average against keeping existing hedges only, what happens if diesel
rises, falls, stays flat or follows the hedge curve, and the full purchase schedule through September 2028.

### Dashboard guide and AI use

A side panel explains every page and chart and gives **prepared answers** to suggested questions, built from the
same notebook results. The public site does not offer free-form chat. When the notebook runs locally with an
Anthropic or OpenAI key, the same panel can answer typed questions from the run's numbers.

We used AI coding assistants (Claude and ChatGPT/Codex) to help write code, check calculations and draft text. We
reviewed the outputs, reran the notebook end to end, compared the regenerated dashboard data with the checked-in
file and ran the test suite before publishing.

### Built for presenting

The dashboard has light, dark and auto themes. It is laid out for laptop and projector windows (1280×720 to
1920×1080); pages scroll when a window is short, and there is a phone layout.

## The data

| Dataset | Source | What it gives |
| --- | --- | --- |
| MTA fuel hedging | MTA open data (data.ny.gov) | Gallons hedged and the average hedge price for each future month, reports from March 2025 to November 2026 |
| MTA Fuel Hedge Program reports | MTA board-book reports (40 used, December 2020 to February 2025) | The same table for earlier reports. 42 files were downloaded; March and April 2025 are taken from the open data |
| NY Harbor diesel spot price | FRED, St. Louis Fed | Monthly diesel benchmark, June 2006 to October 2026 |
| NY Harbor diesel futures | U.S. Energy Information Administration | Contracts 1–4, used to build the hedge price for the forecasting models' training years before MTA's reports |
| MTA Statement of Operations | MTA open data (data.ny.gov) | Context only: MTA's operating budget, shown on Overview and Data. No result uses it |

Twelve of the 70 delivery months use an older position because the immediately preceding monthly report was not
available. The budget line on some charts is a proxy (MTA's adopted budget price × estimated gallons), not MTA's
budget. The Overview page opens each original file as a spreadsheet; the files themselves are never edited.

## How it is built

One Jupyter notebook, `MTA_Fuel_Data_Prep_and_EDA.ipynb`, does all the analysis and writes the dashboard's data
(`frontend/public/payload.json`):

- data cleaning and validation,
- a hindsight optimization (linear programming),
- price scenarios and a risk-aware optimizer (CVaR with a regret penalty, solved with HiGHS),
- a month-by-month historical replay,
- forecasting models fit on data through 2020, compared on 2021–24 and tested on January–October 2026: moving
  average, exponential smoothing, linear and logistic regression, k-nearest neighbours, a decision tree and a
  neural network.

The notebook follows the dashboard: Sections 1–12 match pages 01–12, then Appendix A (model checks) and Appendix B
(exports and the dashboard build). Its interactive charts also carry a static image.

The dashboard is React with Plotly charts, built with Vite. GitHub Pages shows the precomputed notebook results.

### Viewing the notebook

GitHub's notebook preview may not load a notebook this size. To read it locally, open it in Jupyter or VS Code, or
make an HTML copy:

```
jupyter nbconvert --to html MTA_Fuel_Data_Prep_and_EDA.ipynb
```

To rerun it: install `requirements.txt`, restart the kernel and run all cells (about 6 minutes). The last cell writes
`frontend/public/payload.json` and starts a local copy of the dashboard; set `LAUNCH_APP = False` in that cell to
skip the server. Tests: `python -m unittest discover -s tests -v`.

## Limits

- Costs are modeled from reported positions and the NY Harbor benchmark, not invoices or swap settlements. MTA's
  delivered price differs by delivery charges, fees and basis.
- Methods were chosen on 2021–24 validation and scored once on January–October 2026. Forecast performance changed
  across periods: models that looked useful on validation did not hold up on the test.
- Six years with two large price spikes (2022 and 2026) drive most totals. All ten test months rewarded more
  hedging, so the test says little about a falling market.
- The four price scenarios get equal 25% weights by assumption. Simulated outcomes are conditional estimates, not
  forecasts.
- Monthly gallons are estimated from hedged gallons and reported coverage.
- This is a course project for NYIT BUSA 630, not trading advice.
