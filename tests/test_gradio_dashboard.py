"""Verify interactive chart values, decision controls, and in-memory isolation."""
import json
import re
import unittest
from unittest.mock import patch
import numpy as np
import pandas as pd
from notebook_test_support import archived_results, load_definitions, with_inputs


class GradioDashboardTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.scope = load_definitions()
        cls.data = archived_results()
        def no_static(*args, **kwargs):
            raise AssertionError('The interactive dashboard must not render a static image.')
        with patch.dict(cls.scope, {name: no_static for name in ['draw_overview', 'draw_month', 'draw_method_dashboard']}):
            cls.demo, cls.callbacks = cls.scope['build_dashboard'](cls.data)

    @classmethod
    def tearDownClass(cls):
        cls.demo.close()

    def test_period_filters_recalculate_chart_values_and_summary(self):
        for period, count in [('all',19), ('2025',9), ('2026',10)]:
            cards, trend, coverage, gap, table, averages = self.callbacks['overview'](period)
            selected = self.data if period == 'all' else self.data.loc[self.data.fuel_month.dt.year.eq(int(period))]
            self.assertTrue(table.Months.eq(count).all())
            self.assertEqual(len(trend.data), 4)
            np.testing.assert_allclose(trend.data[3].y, selected.cost_optimized)
            np.testing.assert_allclose(coverage.data[1].y, selected.optimized_coverage)
            np.testing.assert_allclose(gap.data[0].y, selected.reported_minus_optimized)
            self.assertIn(f'${selected.cost_optimized.mean():.4f}', cards)
            np.testing.assert_allclose(averages.data[0].x,[selected[column].mean() for column,_,_,_ in self.scope['POLICIES']])
            np.testing.assert_allclose(coverage.data[2].y,selected.lower_bound)
            np.testing.assert_allclose(coverage.data[3].y,selected.upper_bound)
            self.assertEqual(len(trend.data[0].x), count)

    def test_chart_serialization_contains_interactive_data_not_images(self):
        import gradio as gr
        figures = list(self.callbacks['overview']('all')[1:4])
        figures.append(self.callbacks['overview']('all')[5])
        figures += list(self.callbacks['method']('all')[1:3])
        figures += list(self.callbacks['method']('2026-09-01',25)[1:3])
        for figure in figures:
            encoded = gr.Plot().postprocess(figure)
            self.assertEqual(encoded.type, 'plotly')
            payload = json.loads(encoded.plot)
            self.assertTrue(payload['data'])
            self.assertFalse(payload['layout'].get('images'))
            self.assertNotIn('data:image/', encoded.plot)
            self.assertEqual(payload['layout']['dragmode'], 'zoom')

    def test_walkthrough_preserves_all_and_month_solver_trace(self):
        for month, count in [('all',19),('2025-04-01',1),('2026-09-01',1)]:
            cards, slope, decision, verification, table, note, slider, left_heading, right_heading = self.callbacks['method'](month,50)
            self.assertEqual(len(table), count)
            self.assertIn('Joint LP cost', verification)
            self.assertEqual(slider['interactive'], month != 'all')
            self.assertIn('Decision variable', cards)
            self.assertIn('Follow the solution',cards)
            np.testing.assert_allclose(table['Monthly h*'], table['Joint LP h*'])
            if month == '2026-09-01':
                self.assertEqual(table['Report used'].iloc[0], '2026-07')
                self.assertIn('2-month lead', cards)
                self.assertIn('-2.7860',cards)
                self.assertIn('h* = 100%',cards)
                self.assertIn('September 2026',left_heading)

    def test_trial_slider_reproduces_model_and_does_not_change_optimum(self):
        for month in ['2025-04-01','2026-09-01']:
            row = self.data.loc[self.data.fuel_month.eq(pd.Timestamp(month))].iloc[0]
            for percentage in [0,37.5,50,100]:
                figure, note = self.callbacks['month'](month,percentage)
                h = percentage / 100
                expected = (1-h)*row.market_price_usd_per_gallon + h*row.hedge_price_usd_per_gallon
                trial = next(trace for trace in figure.data if trace.name == 'Your coverage')
                optimum = next(trace for trace in figure.data if trace.name == 'Optimum')
                self.assertAlmostEqual(trial.y[0], expected, places=12)
                self.assertEqual(trial.x[0], h)
                self.assertAlmostEqual(optimum.y[0], row.cost_optimized, places=12)
                displayed = float(re.search(r'\$(\d+\.\d+)/gal',note).group(1))
                self.assertLessEqual(abs(displayed-expected),.000051)

    def test_trial_feasibility_and_tied_costs(self):
        for market, hedge, lower, upper in [(3.,3.,.2,.8), (4.,3.,.2,.6), (4.,3.,.45,.45)]:
            frame = with_inputs(self.data,market,hedge,lower,upper)
            demo, callbacks = self.scope['build_dashboard'](frame)
            try:
                _, outside = callbacks['month']('2025-04-01',0)
                self.assertIn('infeasible',outside)
                _, inside = callbacks['month']('2025-04-01',(lower+upper)*50)
                self.assertNotIn('infeasible',inside)
                cards, *rest = callbacks['method']('all')
                self.assertIn(f'{lower:.0%}',cards)
                if market == hedge:
                    figure,_ = callbacks['month']('2025-04-01',50)
                    np.testing.assert_allclose(figure.data[0].y,3.)
            finally:
                demo.close()

    def test_snapshot_is_independent_and_source_data_stays_unchanged(self):
        frame = self.data.copy(deep=True)
        original = frame.copy(deep=True)
        demo, callbacks = self.scope['build_dashboard'](frame)
        try:
            callbacks['overview']('all')
            callbacks['method']('2026-09-01',75)
            pd.testing.assert_frame_equal(frame,original)
            frame['cost_optimized'] = -1
            table = callbacks['overview']('all')[4]
            value = table.loc[table['Coverage choice'].eq('Perfect foresight'),'Mean modeled USD/gallon'].iloc[0]
            self.assertAlmostEqual(value,2.253578947368421,places=6)
        finally:
            demo.close()

    def test_invalid_filters_and_trial_values_fail_clearly(self):
        for name,value in [('overview','2024'),('month','all'),('month','2024-01-01'),('method','unknown')]:
            with self.subTest(name=name),self.assertRaises(ValueError):
                self.callbacks[name](value)
        for invalid in [-1,101,np.nan,np.inf,'50']:
            with self.subTest(value=invalid),self.assertRaises(ValueError):
                self.callbacks['month']('2025-04-01',invalid)

    def test_month_optimum_is_labeled_and_distinct_when_trial_overlaps(self):
        for month in ['2025-04-01','2026-09-01']:
            row=self.data.loc[self.data.fuel_month.eq(pd.Timestamp(month))].iloc[0]
            figure,note=self.callbacks['month'](month,row.optimized_coverage*100)
            optimum=next(trace for trace in figure.data if trace.name=='Optimum')
            trial=next(trace for trace in figure.data if trace.name=='Your coverage')
            self.assertNotEqual(optimum.marker.symbol,trial.marker.symbol)
            self.assertGreater(trial.marker.size,optimum.marker.size)
            self.assertLess(figure.layout.xaxis.range[0],optimum.x[0])
            self.assertGreater(figure.layout.xaxis.range[1],optimum.x[0])
            self.assertLess(figure.layout.yaxis.range[0],optimum.y[0])
            self.assertIn(f'${row.cost_optimized:.4f}/gal',figure.layout.annotations[0].text)
            self.assertAlmostEqual(figure.layout.shapes[0].x0,row.lower_bound)
            self.assertAlmostEqual(figure.layout.shapes[0].x1,row.upper_bound)


if __name__ == '__main__':
    unittest.main()
