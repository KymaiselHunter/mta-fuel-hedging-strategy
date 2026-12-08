# Thiha optimization audit — December 7, 2026

Accepted as a perfect-foresight historical benchmark. The original submission
is preserved inside `thiha_original_notebook.zip` without byte changes; it is
provenance, not a second notebook to run or submit. The Downloads copies
also match the two attachments retrieved from the referenced BUSA 630 chat.

## Relationship to the local project

The Desktop repository started clean on `main` at `a77adf4`.
The original notebook has 32 cells. Thiha's has 40: its first 30 cell sources
are identical, and the two unfinished optimization sections are expanded into
ten cells of explanation, computation, figures and validation. There is no
divergent preparation logic to merge. This is a content extension; the supplied
files do not include a Git branch or ancestry to fast-forward.

## Independent verification

- Rebuilt the 19 selected months directly from the two raw hedge/price Excel
  workbooks using exact duplicate removal, conflicting-pair exclusion and
  the latest report strictly before each fuel month.
- Verified all CSV fields: dates, lead time, input prices, reported coverage,
  optimization choices, four costs, differences, bounds, decision rules and
  feasibility flags. Numeric tolerance: absolute 1e-12.
- An independent SciPy linear program confirmed all 19 decisions and the
  objective. Coverage is 0% in nine months and 100% in ten months.
- Original notebook: all 23 code cells executed without errors after adding
  the missing Jinja2 dependency. The integrated notebook executed all 24 code
  cells without errors, including its final publication cell.
- The generated default results reproduce the supplied CSV. Optimizer tests
  also cover invalid inputs, equal prices, 100 varied price/bound cases, and
  five period-bound configurations, including fixed and restrictive bounds.

| Coverage choice | Equal-month mean modeled USD/gallon |
| --- | ---: |
| Unhedged | 3.1014210526 |
| Reported | 2.7217831579 |
| Constant 50% | 2.7117631579 |
| Perfect foresight | 2.2535789474 |

The mean reported-to-hindsight gap is 0.4682042105 USD/gallon.
The period is April 2025–October 2026. September 2026 uses July 2026's report
(two-month lead); the other 18 months use one-month leads.

## Integration requirements

1. Declare Jinja2 for pandas styled tables and SciPy for the joint LP check.
2. Publish outputs after both preparation and optimization validation. Keep
   optimization outputs in the same temporary run so optional local history
   captures the CSV, figures and validation records together.
3. Require nonnegative reported-minus-optimized gaps only when reported
   coverage is feasible. A baseline outside tightened bounds may be cheaper
   than the constrained optimum without indicating a solver error.
4. Keep the default April example check independent of user-selected bounds.
   Count equal lower/upper bounds correctly and check LP success before using
   its objective.

## Interpretation limits

This is not an achievable-savings estimate or a prospective trading policy.
It uses realized prices, applies historical average hedge prices to hypothetical
quantities, and permits reversing existing commitments. It does not reconstruct
or optimize the purchase schedule, add transaction costs or executable new
quotes, or model uncertain future prices. Monthly costs are equally weighted;
they are not volume-weighted total dollar costs. These limitations must remain
visible in visualizations.

The original Excel inputs are preserved. No source refresh or external data
verification was performed; this audit concerns the supplied frozen exports.
