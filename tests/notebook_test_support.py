"""Load testable definitions from the sole notebook without running its pipeline.

Archived CSV data is a regression fixture for tests only. The active notebook
must prepare and pass its own in-memory results directly to visualizations.
"""
import ast
from dataclasses import dataclass
import json
from pathlib import Path
import sys
from types import ModuleType

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import matplotlib.dates as mdates
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch
from matplotlib.ticker import PercentFormatter, StrMethodFormatter
import numpy as np
import pandas as pd
from scipy.optimize import linprog

ROOT = Path(__file__).resolve().parents[1]
NOTEBOOK_PATH = ROOT / 'MTA_Diesel_Fuel_Hedging_Optimization.ipynb'


def read_notebook():
    return json.loads(NOTEBOOK_PATH.read_text(encoding='utf-8'))


def cell_source(cell_id):
    cells = [cell for cell in read_notebook()['cells'] if cell.get('id') == cell_id]
    if len(cells) != 1:
        raise AssertionError(f'Expected one notebook cell with id {cell_id!r}; found {len(cells)}.')
    return ''.join(cells[0]['source'])


def _name_targets(target):
    if isinstance(target, ast.Name):
        return True
    return isinstance(target, (ast.Tuple, ast.List)) and all(_name_targets(t) for t in target.elts)


def load_definitions():
    """Execute only definitions and literal constants from explicitly tagged cells."""
    module = ModuleType('mta_notebook_test_definitions')
    # dataclasses may inspect the defining module when resolving annotations.
    sys.modules[module.__name__] = module
    namespace = module.__dict__
    namespace.update({
        'np': np, 'pd': pd, 'plt': plt, 'mdates': mdates,
        'dataclass': dataclass, 'linprog': linprog,
        'FancyBboxPatch': FancyBboxPatch, 'FancyArrowPatch': FancyArrowPatch,
        'PercentFormatter': PercentFormatter, 'StrMethodFormatter': StrMethodFormatter,
        'Path': Path, 'display': lambda *args, **kwargs: None, 'Markdown': str,
    })
    tagged = [cell for cell in read_notebook()['cells']
              if cell['cell_type'] == 'code'
              and 'test-definitions' in cell.get('metadata', {}).get('tags', [])]
    if not tagged:
        raise AssertionError('The notebook has no code cells tagged test-definitions.')
    for cell in tagged:
        kept = []
        for node in ast.parse(''.join(cell['source'])).body:
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                kept.append(node)
            elif isinstance(node, (ast.Assign, ast.AnnAssign)):
                targets = node.targets if isinstance(node, ast.Assign) else [node.target]
                if not all(_name_targets(target) for target in targets) or node.value is None:
                    continue
                try:
                    ast.literal_eval(node.value)
                except (ValueError, TypeError, SyntaxError):
                    continue
                kept.append(node)
        code = ast.fix_missing_locations(ast.Module(body=kept, type_ignores=[]))
        exec(compile(code, f"<notebook cell {cell.get('id', '?')}>", 'exec'), namespace)
    return namespace


def archived_results():
    path = ROOT / 'contributions' / 'thiha' / '2026-12-07' / 'optimization_monthly_results.csv'
    return pd.read_csv(path, parse_dates=['fuel_month', 'reporting_month'])


def with_inputs(frame, market, hedge, lower, upper):
    """Create a consistent result fixture for ties or alternative coverage bounds."""
    data = frame.copy(deep=True)
    data['market_price_usd_per_gallon'] = market
    data['hedge_price_usd_per_gallon'] = hedge
    data['lower_bound'] = lower
    data['upper_bound'] = upper
    s, k = data.market_price_usd_per_gallon, data.hedge_price_usd_per_gallon
    lo, hi = data.lower_bound, data.upper_bound
    data['optimized_coverage'] = np.where(k < s, hi, lo)
    for column, h in [('cost_unhedged', 0), ('cost_reported', data.reported_coverage),
                      ('cost_constant_50', .5), ('cost_optimized', data.optimized_coverage)]:
        data[column] = s + h * (k - s)
    data['reported_minus_optimized'] = data.cost_reported - data.cost_optimized
    for column, h in [('unhedged_feasible', 0), ('reported_feasible', data.reported_coverage),
                      ('constant_50_feasible', .5)]:
        data[column] = (h >= lo) & (h <= hi)
    data['check_lower_bound'] = data.optimized_coverage >= lo
    data['check_upper_bound'] = data.optimized_coverage <= hi
    data['decision_rule'] = np.where(
        k > s, 'hedge price above market price -> lowest allowed coverage',
        np.where(k < s, 'hedge price below market price -> highest allowed coverage',
                 'prices equal -> all coverage levels tie; lower bound chosen'))
    return data
