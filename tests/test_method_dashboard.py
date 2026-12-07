import json
from pathlib import Path
import unittest
from unittest.mock import patch
from types import SimpleNamespace
import matplotlib
matplotlib.use('Agg')
import numpy as np
import pandas as pd
from optimization_visualization import load_results
import optimization_method_dashboard as method

ROOT=Path(__file__).resolve().parents[1]

def with_inputs(d,s,k,lo,hi):
    """Construct internally consistent rows for edge-case verification."""
    d=d.copy()
    d['market_price_usd_per_gallon']=s;d['hedge_price_usd_per_gallon']=k
    d['lower_bound']=lo;d['upper_bound']=hi
    d['optimized_coverage']=np.where(np.asarray(k)<np.asarray(s),hi,lo)
    for col,h in [('cost_unhedged',0),('cost_reported',d.reported_coverage),('cost_constant_50',.5),('cost_optimized',d.optimized_coverage)]:
        d[col]=np.asarray(s)+h*(np.asarray(k)-np.asarray(s))
    d['reported_minus_optimized']=d.cost_reported-d.cost_optimized
    for col,h in [('unhedged_feasible',0),('reported_feasible',d.reported_coverage),('constant_50_feasible',.5)]:d[col]=(h>=lo)&(h<=hi)
    d['check_lower_bound']=True;d['check_upper_bound']=True
    return d


class MethodDashboardTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):cls.data,_=load_results(ROOT)

    def test_joint_model_matches_all_separate_months(self):
        whole=method.solve_trace(self.data)
        self.assertEqual(len(whole.rows),19)
        self.assertAlmostEqual(whole.joint_objective,2.253578947368421,places=12)
        costs=[]
        for month in self.data.fuel_month:
            model=method.solve_trace(self.data,month)
            self.assertEqual(len(model.rows),1)
            self.assertAlmostEqual(model.monthly_objective,model.joint_objective,places=12)
            costs.append(model.joint_objective)
        self.assertAlmostEqual(np.mean(costs),whole.joint_objective,places=12)
        np.testing.assert_allclose(whole.objective_coefficients,(self.data.hedge_price_usd_per_gallon-self.data.market_price_usd_per_gallon)/19,rtol=0,atol=1e-12)
        np.testing.assert_array_equal(whole.rows.monthly_solution,whole.rows.joint_solution)

    def test_ties_fixed_and_month_specific_bounds(self):
        n=len(self.data)
        cases=[(np.full(n,3.),np.full(n,3.),np.full(n,.2),np.full(n,.8)),
               (self.data.market_price_usd_per_gallon,self.data.hedge_price_usd_per_gallon,np.full(n,.45),np.full(n,.45)),
               (self.data.market_price_usd_per_gallon,self.data.hedge_price_usd_per_gallon,np.linspace(0,.2,n),np.linspace(.6,.9,n))]
        for s,k,lo,hi in cases:
            model=method.solve_trace(with_inputs(self.data,s,k,lo,hi))
            self.assertLessEqual(model.objective_difference,1e-10)
            self.assertTrue((model.rows.monthly_solution>=lo).all())
            self.assertTrue((model.rows.monthly_solution<=hi).all())

    def test_solver_failure_is_not_presented_as_verified(self):
        with patch.object(method,'linprog',return_value=SimpleNamespace(success=False,message='infeasible')):
            with self.assertRaisesRegex(RuntimeError,'did not solve'):method.solve_trace(self.data)
        with self.assertRaisesRegex(ValueError,'available fuel month'):method.solve_trace(self.data,'2024-01-01')

    def test_filter_updates_model_and_solver_table(self):
        import ipywidgets as widgets
        import matplotlib.pyplot as plt
        from IPython.display import Markdown
        nb=json.loads((ROOT/'MTA_Optimization_Method_Dashboard.ipynb').read_text(encoding='utf-8'))
        code=next(''.join(c['source']) for c in nb['cells'] if ''.join(c['source']).startswith('view_filter ='))
        ns={'results':self.data,'all_months':method.solve_trace(self.data),'widgets':widgets,'plt':plt,'Markdown':Markdown,'display':lambda *a:None,'solve_trace':method.solve_trace,'draw_method_dashboard':method.draw_method_dashboard,'trace_table':method.trace_table}
        exec(compile(code,'<method dashboard filter>','exec'),ns)
        for month in [pd.Timestamp('2025-04-01'),pd.Timestamp('2026-09-01'),None]:
            ns['view_filter'].value=month
            expected=19 if month is None else 1
            self.assertEqual(len(ns['active_model'].rows),expected)
            self.assertEqual(len(method.trace_table(ns['active_model'])),expected)
            if month is not None:self.assertEqual(ns['active_model'].rows.fuel_month.iloc[0],month)
        self.assertEqual(len(plt.get_fignums()),0)

if __name__=='__main__':unittest.main()
