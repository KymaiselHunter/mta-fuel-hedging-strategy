"""Check in-memory result views defined by the single notebook."""
from types import SimpleNamespace
import unittest
from unittest.mock import patch
import numpy as np
import pandas as pd
from matplotlib.figure import Figure
import matplotlib.pyplot as plt
from notebook_test_support import archived_results, load_definitions, with_inputs


class NotebookDashboardTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.scope = load_definitions()
        cls.data = archived_results()

    def test_joint_objective_matches_all_19_independent_months(self):
        solve = self.scope['solve_trace']
        whole = solve(self.data)
        self.assertEqual(len(whole.rows), 19)
        self.assertAlmostEqual(whole.joint_objective, 2.253578947368421, places=12)
        monthly = [solve(self.data, month) for month in self.data.fuel_month]
        self.assertTrue(all(len(result.rows) == 1 for result in monthly))
        self.assertAlmostEqual(np.mean([result.joint_objective for result in monthly]),
                               whole.joint_objective, places=12)
        np.testing.assert_array_equal(whole.rows.monthly_solution, whole.rows.joint_solution)
        np.testing.assert_allclose(
            whole.objective_coefficients,
            (self.data.hedge_price_usd_per_gallon - self.data.market_price_usd_per_gallon) / 19,
            rtol=0, atol=1e-12)

    def test_year_and_month_selection_recalculate_counts_and_values(self):
        for year, count in [(None, 19), (2025, 9), (2026, 10)]:
            selected = self.scope['select_period'](self.data, year)
            summary = self.scope['summarize'](self.data, year)
            self.assertEqual(len(selected), count)
            self.assertTrue(summary.Months.eq(count).all())
            self.assertAlmostEqual(summary.loc['Reported coverage', 'Mean modeled USD/gallon'],
                                   selected.cost_reported.sum() / count)
        september = self.scope['solve_trace'](self.data, '2026-09-01')
        self.assertEqual(september.rows.reporting_month.iloc[0], pd.Timestamp('2026-07-01'))
        self.assertEqual(len(self.scope['trace_table'](september)), 1)
        with self.assertRaises(ValueError):
            self.scope['select_period'](self.data, 2024)
        with self.assertRaises(ValueError):
            self.scope['solve_trace'](self.data, '2024-01-01')

    def test_corrupt_results_are_rejected_before_visualization(self):
        mutations = [lambda d: d.assign(cost_optimized=0),
                     lambda d: d.assign(optimized_coverage=.5),
                     lambda d: d.assign(reported_feasible=False),
                     lambda d: d.assign(market_price_usd_per_gallon=np.nan),
                     lambda d: d.drop(index=5),
                     lambda d: d.assign(fuel_month=d.fuel_month.iloc[0])]
        for mutate in mutations:
            with self.subTest(mutation=mutate), self.assertRaises(ValueError):
                self.scope['validate_results'](mutate(self.data.copy(deep=True)))

    def test_ties_fixed_and_restrictive_bounds_remain_valid(self):
        n = len(self.data)
        s, k = self.data.market_price_usd_per_gallon, self.data.hedge_price_usd_per_gallon
        cases = [(np.full(n, 3.), np.full(n, 3.), .2, .8),
                 (s, k, .45, .45), (s, k, 0., .25),
                 (s, k, np.linspace(0, .2, n), np.linspace(.6, .9, n))]
        for market, hedge, lower, upper in cases:
            data = with_inputs(self.data, market, hedge, lower, upper)
            model = self.scope['solve_trace'](data)
            self.assertLessEqual(model.objective_difference, 1e-10)
            self.assertTrue((model.rows.monthly_solution >= data.lower_bound).all())
            self.assertTrue((model.rows.monthly_solution <= data.upper_bound).all())
        restricted = with_inputs(self.data, s, k, 0., .25)
        summary = self.scope['summarize'](restricted)
        self.assertEqual(summary.loc['Reported coverage', 'Months outside bounds'], 19)
        self.assertTrue((restricted.reported_minus_optimized < 0).any())

    def test_solver_failure_cannot_be_labeled_verified(self):
        failed = SimpleNamespace(success=False, message='infeasible')
        with patch.dict(self.scope, {'linprog': lambda **kwargs: failed}):
            with self.assertRaisesRegex(RuntimeError, 'did not solve'):
                self.scope['solve_trace'](self.data)

    def test_view_operations_leave_shared_analysis_data_unchanged(self):
        original = self.data.copy(deep=True)
        validated = self.scope['validate_results'](self.data)
        selected = self.scope['select_period'](self.data, 2025)
        self.scope['summarize'](self.data, 2026)
        self.scope['solve_trace'](self.data)
        validated.iloc[0, validated.columns.get_loc('cost_reported')] = -1
        selected.iloc[0, selected.columns.get_loc('cost_reported')] = -1
        pd.testing.assert_frame_equal(self.data, original)

    def test_all_dashboard_views_return_renderable_figures(self):
        builders = [lambda: self.scope['draw_overview'](self.data),
                    lambda: self.scope['draw_overview'](self.data, 2025),
                    lambda: self.scope['draw_month'](self.data, '2026-09-01'),
                    lambda: self.scope['draw_method_dashboard'](self.scope['solve_trace'](self.data)),
                    lambda: self.scope['draw_method_dashboard'](self.scope['solve_trace'](self.data, '2025-04-01'))]
        try:
            for build in builders:
                figure = build()
                self.assertIsInstance(figure, Figure)
                figure.canvas.draw()
                self.assertTrue(figure.axes)
                plt.close(figure)
            self.assertEqual(plt.get_fignums(), [])
        finally:
            plt.close('all')


if __name__ == '__main__':
    unittest.main()
