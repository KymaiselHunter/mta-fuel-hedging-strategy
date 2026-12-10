# MTA Fuel Hedging: Historical Analysis and Optimization

NYIT · BUSA 630

## One notebook, one run

Open **MTA_Fuel_Data_Prep_and_EDA.ipynb**, select a Python environment with the
requirements installed, restart the kernel and Run All. The complete flow is:

1. Read the three original Excel workbooks.
2. Prepare and validate the data.
3. Explore reported coverage, prices and the scope of the usable dataset.
4. Solve and check the single-month and full-period hindsight optimization.
5. Display the result-comparison and professor-facing explanation dashboards.
6. Optionally export CSVs, audit records and PNGs.
7. Launch the React dashboard from the same in-memory results.

All stages use the same in-memory data. The notebook does not read generated
CSVs or PNGs, does not run another notebook, and does not import local analysis
modules. Existing exports are not prerequisites. Set `EXPORT_FILES = False`
to keep results in the notebook without publishing output files.

## Run and submit

Install with `python -m pip install -r requirements.txt`. Start in the project
folder (or set `PROJECT_DIR` in the setup cell). Input files can be in `raw/`
or beside the notebook. A submission needs one notebook, requirements and:

- `MTA_Fuel_Hedging_20261113 (1).xlsx`
- `MTA_Statement_of_Operations__Beginning_2019_20261113 (1).xlsx`
- `MDFUELNYH (1).xlsx`

The source links and field definitions are in the notebook. The original Excel
files are never edited. `data/`, `audit/` and `figures/` are optional outputs;
`history/`, `tests/`, `.venv/` and `contributions/` are development material and
do not need to be submitted. Thiha's original notebook is retained byte-for-byte
inside `contributions/thiha/2026-12-07/thiha_original_notebook.zip` for provenance.

The existing `run_history.py` helper can archive exports when both it and a
local `history/` directory are present; neither is required by the analysis.

## Interpretation

The model uses 19 historical fuel months (April 2025–October 2026). Thiha solves
each continuous coverage decision separately and verifies the result with a
joint 19-variable LP. Both give the same optimum because no constraints link
the months. The average modeled optimum is $2.253579 per gallon, compared with
$2.721783 at reported coverage. These are equal-month means, not total spending.

The benchmark uses realized prices and treats historical average hedge prices
as applicable to hypothetical quantities. It is not a forecast, executable
trading strategy, or evidence of achievable savings. The separate latest-
position exposure view contains 23 months without realized outcomes.

## Development checks

Run `python -m unittest discover -s tests -v`. Tests read definitions directly
from tagged cells in the canonical notebook; no parallel analysis implementation
is maintained in Python modules. Full Run All has also been checked in an
input-only folder with CSV reading disabled.

## React dashboard

The final section of the notebook builds one results payload from the in-memory run and serves the
prebuilt React page in `frontend/dist/` at <http://127.0.0.1:8765> (FastAPI, local only). The page follows
the notebook left to right: Past (01 Explore the data, 02 Hindsight benchmark), Present (03 Current
exposure) and Future (04 Possible futures, 05 Risk-aware hedging). Pages 04 and 05 are labeled
illustrative until the scenario model is built. An assistant panel on every page answers with Claude or GPT
when a key is set up on this computer or pasted into the panel. See `frontend/README.md`.
Set `LAUNCH_APP = False` in the last cell for a report-only run.

## Gradio presentation (previous app)

The final section of the same notebook launches a local Gradio app with two
tabs: Results over time and Optimization walkthrough. The interface uses interactive Plotly charts and native
page elements, with the same model functions and in-memory results. No exported CSV/PNG is
an input to the interface, and no second notebook or analysis module is used.

Run All to perform the analysis and launch the app. It appears inline and prints
a localhost browser URL. Keep the kernel alive. Choose All months, a year, or
an individual month using the relevant controls. The app captures the completed
run in memory; rerun the analysis and final section to refresh it. Re-running
the launch cell closes only its own previous app before opening the new one.

The Gradio app is now off by default; set `LAUNCH_DASHBOARD = True` in its cell to open it.
`EXPORT_FILES` controls saved outputs independently of the app. No public share
link is created (`share=False`); the server binds to `127.0.0.1`.

A project-local `.venv` is configured on this computer. In VS Code, select its
Python interpreter as the notebook kernel. For a fresh machine, create an
environment and install `requirements.txt`. Gradio 6.33.0 was used for testing.

### Interactive controls

- Results: filter by year, hover for exact values, click the legend to hide/show
  policies, and drag to zoom. Double-click a chart to reset its zoom.
- Walkthrough: choose all months for the joint formulation or one month for its
  actual inputs and cost curve. Move the coverage slider to evaluate a decision;
  the trial cost and point update as the value changes. The optimum stays fixed.
- The model's coverage bounds remain enforced in the optimization. A slider
  choice outside those bounds is explicitly labeled infeasible.

The UI charts contain interactive data, not image snapshots. Matplotlib charts
and PNG exports are retained separately for the notebook/report. There is still
one notebook and no CSV handoff, frontend build, or separate analysis module.
Plotly 6.9.0 and Gradio 6.33.0 were used for testing.

### Visual quality review

The web interface and the notebook use the same policy colors, values and model.
The web results page includes labeled average-cost comparisons alongside the time
series, monthly coverage bounds and differences. The walkthrough includes the
five-step solve with actual selected-month values, a shaded feasible interval,
an annotated optimum and an independent trial-coverage marker. The notebook's
static month views leave room around endpoint markers for readable exports.

Quality checks cover the all-month view, each year, both price orderings,
equal-price cases, fixed/restrictive bounds, and small browser windows.
