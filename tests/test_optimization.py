"""Exercise notebook calculation code without rerunning the large Excel import."""
import ast
import json
from pathlib import Path
import unittest
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
NB = json.loads((ROOT/'MTA_Fuel_Data_Prep_and_EDA.ipynb').read_text(encoding='utf-8'))
src = lambda n: ''.join(NB['cells'][n]['source'])
scope = {'np':np}
functions = [n for n in ast.parse(src(31)).body if isinstance(n,ast.FunctionDef) and n.name in {'coverage_cost','optimize_coverage','is_feasible'}]
exec(compile(ast.Module(body=functions,type_ignores=[]),'<notebook functions>','exec'),scope)
optimize = scope['optimize_coverage']

class OptimizationTests(unittest.TestCase):
    def test_prices_bounds_ties_and_invalid_inputs(self):
        self.assertEqual(optimize(4,3,.2,.6)['optimal_coverage'],.6)
        self.assertEqual(optimize(2,3,.2,.6)['optimal_coverage'],.2)
        self.assertEqual(optimize(3,3,.2,.6)['optimal_coverage'],.2)
        self.assertEqual(optimize(4,3,.5,.5)['optimal_coverage'],.5)
        for args in [(0,3,0,1),(2,-3,0,1),(np.nan,3,0,1),(2,np.inf,0,1),(2,3,-.1,1),(2,3,.8,.2),(2,3,0,1.1)]:
            with self.subTest(args=args),self.assertRaises(ValueError): optimize(*args)

    def test_matches_grid_for_varied_prices_and_bounds(self):
        rng=np.random.default_rng(630)
        for _ in range(100):
            s,k=rng.uniform(.1,10,2)
            low,high=np.sort(rng.uniform(0,1,2))
            r=optimize(s,k,low,high)
            costs=scope['coverage_cost'](np.linspace(low,high,1001),s,k)
            self.assertLessEqual(abs(r['optimal_cost_per_gallon']-costs.min()),1e-12)

    def test_period_validation_allows_infeasible_baselines(self):
        reference=ROOT/'contributions'/'thiha'/'2026-12-07'/'optimization_monthly_results.csv'
        if not reference.exists():
            reference=ROOT.parent/'original_run'/'data'/'optimization_monthly_results.csv'
        d=pd.read_csv(reference,parse_dates=['fuel_month','reporting_month'])
        historical=d.rename(columns={'reporting_month':'snapshot_month','market_price_usd_per_gallon':'fred_price_usd_per_gallon','cost_reported':'reported_cost_proxy_usd_per_gallon'}).copy()
        historical['coverage_pct']=d.reported_coverage*100
        for low,high in [(0,1),(.2,.6),(0,.25),(.5,.5),(1,1)]:
            with self.subTest(bounds=(low,high)):
                ns={**scope,'pd':pd,'historical':historical,'LOWER_BOUND':low,'UPPER_BOUND':high,'display':lambda *a:None,'Markdown':str}
                exec(compile(src(36),'<monthly solve>','exec'),ns)
                exec(compile(src(39),'<period checks>','exec'),ns)
                self.assertEqual(len(ns['period_checks']),9)
                self.assertTrue(all(c['result']=='PASS' for c in ns['period_checks']))
                if high==.25:
                    self.assertTrue((ns['period_results'].reported_minus_optimized<0).any())

if __name__=='__main__': unittest.main()
