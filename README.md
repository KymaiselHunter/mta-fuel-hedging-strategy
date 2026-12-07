# MTA Fuel Hedging: Historical Analysis and Optimization

NYIT · BUSA 630

This project analyzes reported MTA fuel hedge positions against monthly New York
Harbor diesel prices. The notebook includes source inspection, preparation,
validation, exploratory figures, baseline cost comparisons, and optimization
results for 19 historical months. The optimization is a perfect-foresight
benchmark, not an implementable trading policy or evidence of achievable savings.

## Files

- `MTA_Fuel_Data_Prep_and_EDA.ipynb`: the analysis notebook, including saved tables
  and charts for reading without execution.
- `raw/`: the three original Excel datasets listed below.
- `requirements.txt`: Python dependencies, including SciPy for the joint solve.
- `contributions/thiha/2026-12-07/`: unchanged incoming notebook and CSV, hashes,
  and the integration audit.
- `tests/`: checks for the optimizer under default, constrained and fixed bounds.

The sharing package excludes generated folders and development history.
Running the notebook creates `data/` (prepared tables), `audit/` (quality and
validation records), and `figures/` (PNG charts). These outputs are regenerated
from the original Excel datasets; they are not required as starting inputs.

## Original Datasets

| File | Source |
| --- | --- |
| `MTA_Fuel_Hedging_20261113 (1).xlsx` | [MTA Fuel Hedging](https://data.ny.gov/Transportation/MTA-Fuel-Hedging/dips-jfpb) |
| `MTA_Statement_of_Operations__Beginning_2019_20261113 (1).xlsx` | [MTA Statement of Operations](https://data.ny.gov/Transportation/MTA-Statement-of-Operations-Beginning-2019/yg77-3tkj) |
| `MDFUELNYH (1).xlsx` | [FRED diesel series](https://fred.stlouisfed.org/series/MDFUELNYH) |

Original files are read without modification. Exact filenames are preserved to
identify the supplied export versions.

## Run Locally

Open the project folder in Jupyter or VS Code. Install the dependencies in the
selected Python environment:

```bash
python -m pip install -r requirements.txt
```

Save the notebook, restart its kernel, and run all cells in order. The first
code cell sets `PROJECT_DIR`; the default `Path('.')` uses the current working
directory. Set it to the project folder if the notebook starts elsewhere.
Input datasets are located in `raw/` or directly in `PROJECT_DIR`.

All preparation and optimization checks must pass before generated files are
published together. The results CSV is `data/optimization_monthly_results.csv`;
optimization charts are `figures/06_*.png` through `figures/08_*.png`. Expected
counts refer to the supplied exports and stated selection rules. A changed source
or method requires a documented review of the checks and interpretation.

## Run in Google Colab

Upload the `.ipynb` file using Colab's notebook upload option. In the runtime's
Files panel, upload the three Excel datasets with their original filenames.
They may be placed directly in `/content` or in `/content/raw`. The default
project directory is suitable when the runtime's working directory is `/content`.

If dependencies are missing, upload `requirements.txt` and run this in a setup
cell before the analysis:

```python
%pip install -r requirements.txt
```

Run all analysis cells in order. Download generated files or save them to durable
storage before the runtime ends. Sharing a notebook does not share its runtime's
uploaded data files. See the [official Colab documentation](https://research.google.com/colaboratory/faq.html).

The preparation is tested locally, including an input-only directory with no
history helper or generated outputs. A hosted Colab execution has not been
performed as part of this revision.

## Analysis Scope

The core join uses covered fuel month and produces 19 historical monthly
comparisons. Operations records are profiled separately because scenarios,
agencies, expense types and plan vintages require explicit aggregation rules
before a financial-context join. The latest-position view contains 23 months
without realized outcomes in the supplied price export.

Estimated costs are per-gallon commodity proxies, not verified MTA invoices or
settlements. Existing average hedge prices are not executable new-trade quotes.
The notebook distinguishes the historical hindsight formulation from a future
decision model with uncertain prices.

## Optional Local History

An existing local development folder may contain `history/` and `run_history.py`.
When both are present with the saved notebook and the standard `raw/` layout,
successful runs also preserve a dated source-and-output snapshot, including
optimization results, charts and validation records. They are not
required to execute the sharing package and are excluded from it.

## Hindsight Benchmark

Thiha's contribution retains the original preparation cells and solves
`C(h) = (1-h)S + hK` within specified coverage bounds. With default bounds of
0%–100%, it selects 0% in nine months and 100% in ten months. The equal-month
average modeled costs are $3.1014 unhedged, $2.7218 at reported coverage,
$2.7118 at constant 50%, and $2.2536 with perfect foresight.

The difference is a per-gallon model gap, not total dollar savings. The model
uses realized prices, treats historical average hedge prices as applicable to
hypothetical quantities, and permits changing existing commitments. It does
not optimize the purchase schedule or represent future price uncertainty.
September 2026 uses a July report (two-month lead); other months use one-month leads.

Run `python -m unittest discover -s tests -v` to check the optimizer. Restart the
notebook and run all cells for full raw-input and publication validation.

## Interactive Visualization

Open `MTA_Optimization_Visualization.ipynb` and run all cells after installing
`python -m pip install -r requirements-visualization.txt`. It offers a year
selector for four overview charts and a month selector for the cost-versus-
coverage explanation. Saved static views remain readable without a kernel;
live dropdowns require a Jupyter frontend with widgets enabled.

`optimization_visualization.py` validates the CSV and owns chart calculations.
It reads regenerated `data/optimization_monthly_results.csv` when present, or
the hash-verified archived submission otherwise. An invalid generated table
raises an error. Exports use the current selection when the export cell is run:
`figures/09_optimization_overview.png` and
`figures/10_optimization_month_detail.png`.

All charts identify the perfect-foresight limitation and use equal-month
per-gallon comparisons. The visualization does not change Thiha's optimizer.

## Optimization Method Dashboard

`MTA_Optimization_Method_Dashboard.ipynb` is the separate professor-facing
dashboard. It shows the inputs, continuous decision variable, cost objective,
coverage constraints and actual solution flow. Use its View filter for all
19 months or any individual month; expand the solver table for each price,
slope, coverage and cost. It reruns the endpoint calculation and a SciPy/HiGHS
LP from the validated inputs and verifies both against Thiha's results.

Thiha's main computation solves months separately. Its full-period cell also
checks a joint 19-variable LP. These are equivalent because the objective is
separable and the constraints do not link months. The coverage varies across
months, but the model is not dynamic programming or an implementable trading
policy. The dashboard retains those interpretation limits.

Use the existing `requirements-visualization.txt`. Exported views are
`figures/11_optimization_method_all_months.png`,
`figures/12_optimization_method_september_2026.png`, and
`figures/13_optimization_method_selected.png`. The last export follows the
filter when its export cell is rerun. `optimization_method_dashboard.py`
contains the formulation, fresh solve, verification and drawing functions.
