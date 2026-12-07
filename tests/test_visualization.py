import unittest
import json
from pathlib import Path
import numpy as np
import matplotlib
matplotlib.use('Agg')
import optimization_visualization as viz

ROOT=Path(__file__).resolve().parents[1]

class VisualizationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls): cls.frame,cls.source=viz.load_results(ROOT)

    def test_filters_recalculate_means_and_counts(self):
        for year,count in [(None,19),(2025,9),(2026,10)]:
            d=viz.select_period(self.frame,year)
            summary=viz.summarize(self.frame,year)
            self.assertEqual(len(d),count)
            self.assertTrue(summary.Months.eq(count).all())
            self.assertAlmostEqual(summary.loc['Reported coverage','Mean modeled USD/gallon'],d.cost_reported.sum()/count)
        with self.assertRaises(ValueError):viz.select_period(self.frame,2024)

    def test_bad_rows_do_not_silently_draw(self):
        mutations=[lambda d:d.assign(cost_optimized=0),lambda d:d.assign(optimized_coverage=.5),lambda d:d.assign(reported_feasible=False),lambda d:d.assign(market_price_usd_per_gallon=np.nan),lambda d:d.iloc[:-1].drop(index=5),lambda d:d.assign(fuel_month=d.fuel_month.iloc[0])]
        for change in mutations:
            with self.subTest(change=change),self.assertRaises(ValueError):viz.validate_results(change(self.frame.copy()))

    def test_constrained_results_keep_infeasible_comparisons_visible(self):
        d=self.frame.copy();d['lower_bound']=0.;d['upper_bound']=.25
        s,k=d.market_price_usd_per_gallon,d.hedge_price_usd_per_gallon
        d['optimized_coverage']=np.where(k<s,.25,0.)
        d['cost_optimized']=s+d.optimized_coverage*(k-s)
        d['reported_minus_optimized']=d.cost_reported-d.cost_optimized
        d['reported_feasible']=False;d['constant_50_feasible']=False
        d=viz.validate_results(d)
        summary=viz.summarize(d)
        self.assertEqual(summary.loc['Reported coverage','Months outside bounds'],19)
        self.assertTrue((d.reported_minus_optimized<0).any())

    def test_notebook_dropdown_callbacks(self):
        import ipywidgets as widgets
        import matplotlib.pyplot as plt
        nb=json.loads((ROOT/'MTA_Optimization_Visualization.ipynb').read_text(encoding='utf-8'))
        code=next(''.join(c['source']) for c in nb['cells'] if ''.join(c['source']).startswith('year_control ='))
        ns={'viz':viz,'results':self.frame,'widgets':widgets,'plt':plt,'display':lambda *a:None}
        exec(compile(code,'<visualization controls>','exec'),ns)
        for year,count in [(2025,9),(2026,10),(None,19)]:
            ns['year_control'].value=year
            self.assertEqual(len(ns['month_control'].options),count)
            if year is not None:self.assertEqual(ns['month_control'].value.year,year)
        ns['month_control'].value=self.frame.fuel_month.iloc[0]
        self.assertEqual(len(plt.get_fignums()),0)

if __name__=='__main__':unittest.main()
