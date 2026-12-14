# Fuel Hedging Lab

**A decision dashboard for MTA's diesel fuel hedging: what it did, what it could have done, and what to lock in next.**

[**Open the live dashboard →**](https://kymaiselhunter.github.io/mta-fuel-hedging-strategy/) · [GitHub repository](https://github.com/KymaiselHunter/mta-fuel-hedging-strategy)

![Overview](docs/img/overview.png)

MTA buys about 65 million gallons of diesel a year for its buses. To keep its budget steady it **hedges**:
months ahead, it locks in the price of about half of each month's fuel. Fuel Hedging Lab answers one
question for a budget team: **should MTA lock in more, less, or keep doing what it does?**

It does that on MTA's own records. Seventy real fuel months (January 2021 to October 2026) show how much MTA
locked in, at what price, and what diesel actually cost. Every strategy in the dashboard makes MTA's monthly
decision on those same months and is scored in dollars against what MTA really paid.

## What it tells you

- **Hedging works, and MTA's 50% is a sound floor.** Without hedges MTA would have paid about $118M more over
  2021–26.
- **Locking in a little more would have saved more.** The winning rule keeps MTA's 50% and adds up to 20%
  when the price scenarios lean toward a spike. It saved **$36.6M** against MTA on 2021–26.
- **Better forecasts did not mean better decisions.** No machine-learning model predicted diesel better than
  the hedge price itself. Rules that plan for a bad year did better than models that tried to call the
  price.
- **For the next 12 months** the same rule says to go from 47% to about 70% locked in. In a bull year that
  cuts the fuel budget MTA would need from about $338M to $279M.

## A tour of the dashboard

The timeline at the top runs from the data, through the past and today, to the risk-aware model (set-up, optimization, result, in the same order as the hindsight pages), prediction and the decision.
Each page ends with a one-line takeaway and a **Next** button.

| # | Page | The question it answers |
| --- | --- | --- |
| 01 | Overview | What is this for, how is it organised, and what data is behind it? |
| 02 | Data | What did MTA hedge each month, and what did diesel cost? |
| 03 | Optimization | With perfect hindsight, what should MTA have locked in each month? |
| 04 | Result | How did MTA compare with no hedging, a flat 50%, and perfect hindsight? |
| 05 | Market today | What does MTA already hold, and where could diesel go next year? |
| 06 | Risk set-up | What changes from the hindsight model when the price is unknown: Bear and Bull from history, 2,000 simulated futures |
| 07 | Risk model | The hindsight Solver model rebuilt with those futures: new gallons per month, limits, average bill vs bad year |
| 08 | Risk result | What that model would have saved on 2021–26, re-solved with only the prices known at each report |
| 09 | Forecasts | Can models predict the price better than the market does? |
| 10 | Scoreboard | Which methods performed best? Every strategy side by side, in dollars, with downside risk and forecast skill |
| 11 | Head-to-head | How and why do two methods perform differently? Coverage, cost and the monthly and cumulative difference |
| 12 | Recommendation | What should MTA do with these findings? A strategy chosen on validation, what to lock in through Sep 2028, its modeled cost and what happens if prices move |

![Risk-aware](docs/img/riskopt.png)

**Risk-aware** takes three pages, in the same order as the hindsight ones. The set-up says what changes when
the price is unknown: Bear and Bull come from the 10th and 90th percentile of what diesel did after past high-price
months, and 2,000 simulated futures are spread around them. The model page is the hindsight Solver sheet again, with
those futures in the spot column and an objective that weighs the average bill against a bad year (the worst 5%).
The result page shows what it would have saved on 2021–26, re-solved at every MTA report.

![Scoreboard](docs/img/scoreboard.png)

**Scoreboard** ranks every strategy: optimization settings, scenario rules, fixed rules, smoothing forecasts and
five machine-learning models, picked on validation (2021–24) and judged once on the 2026 test. Pick two methods and
press **Compare methods** to open them on the next page with the same hedge rule and period.

![Head-to-head](docs/img/headtohead.png)

**Head-to-head** puts any two methods on the same months, fuel and hedge rule (MTA as reported by default): how
much each locked in, what each paid, the monthly difference and its running total, which ends at the difference in
total cost.

![Recommendation](docs/img/recommendation.png)

**Recommendation** is the conclusion. It starts on the strategy chosen on validation 2021–24 (never on the test),
explains how it decides, shows what to lock in now and in later reports through Sep 2028, its modeled 12-month bill
and worst-5% bill against keeping existing hedges only, and what happens if diesel rises, falls, stays flat or
follows the hedge curve. Any other forward-looking method can be picked; perfect foresight stays a benchmark.

### The hedging assistant

A side panel explains every page and chart in plain words and answers suggested questions from the same
results. Click any card to make it the assistant's focus. Custom questions are not yet supported.

### Built for presenting

The dashboard has light, dark and auto themes. It fits any laptop or desktop window (1280×720 to 1920×1080)
without scrolling, and has a phone layout.

## The data

| Dataset | Source | What it gives |
| --- | --- | --- |
| MTA fuel hedging | MTA open data (data.ny.gov) | Gallons hedged and the locked-in price for each future month, every report since March 2025 |
| MTA Fuel Hedge Program reports | 42 MTA board-book PDFs | The same table for December 2020 to February 2025 |
| NY Harbor diesel spot price | FRED, St. Louis Fed | What diesel actually cost each month, 2006–2026 |
| NY Harbor diesel futures | U.S. Energy Information Administration | Market prices to lock in diesel 1–4 months ahead, 1994–2024, used as the hedge price for the models' 2012–2020 training years |
| MTA Statement of Operations | MTA open data (data.ny.gov) | Context only: MTA's operating budget, shown on Overview and Data. No result uses it; future work could fit hedging decisions within MTA's budget. (The budget line on the charts comes from the hedging dataset's adopted budget price × estimated gallons.) |

The Overview page opens each original file as a spreadsheet. The files themselves are never edited.

## How it is built

One Jupyter notebook does all the analysis and serves the dashboard from the same results:

- the data cleaning,
- a hindsight optimization (linear programming),
- price scenarios and a risk-aware optimizer (CVaR, solved with HiGHS),
- a walk-forward backtest,
- forecasting models trained on 2012–2020 and judged on 2021–2026: moving average, exponential smoothing,
  linear and logistic regression, k-nearest neighbours, a decision tree and a neural network.

The notebook (`MTA_Fuel_Data_Prep_and_EDA.ipynb`) follows the dashboard: one section per page (1 Overview to
12 Recommendation), each with its own charts and tables, then Appendix A (model checks) and Appendix B (exports and the
dashboard build). Its interactive charts also carry a static image, so they display on GitHub.

The dashboard itself is React with Plotly charts.

## Limits

- 2021–26 was used to compare strategies and pick the winner, so the winner's savings there are optimistic.
- Six years with two large price spikes (2022 and 2026) drive much of every total.
- Prices are the NY Harbor market price. MTA's delivered price differs by a roughly fixed margin.
- The four price scenarios are treated as equally likely.
- This is a course project for NYIT BUSA 630 (Decision Making and Prediction, Fall 2026), not trading advice.
