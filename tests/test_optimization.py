"""Verify the original optimization code in the consolidated notebook."""
import unittest
import numpy as np
import pandas as pd
from notebook_test_support import archived_results, cell_source, load_definitions


class OptimizationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.scope = load_definitions()

    def test_price_ordering_tie_and_fixed_bounds(self):
        optimize = self.scope['optimize_coverage']
        self.assertEqual(optimize(4, 3, .2, .6)['optimal_coverage'], .6)
        self.assertEqual(optimize(2, 3, .2, .6)['optimal_coverage'], .2)
        self.assertEqual(optimize(3, 3, .2, .6)['optimal_coverage'], .2)
        self.assertEqual(optimize(4, 3, .5, .5)['optimal_coverage'], .5)

    def test_invalid_prices_and_bounds_are_rejected(self):
        for values in [(0, 3, 0, 1), (2, -3, 0, 1), (np.nan, 3, 0, 1),
                       (2, np.inf, 0, 1), (2, 3, -.1, 1), (2, 3, .8, .2), (2, 3, 0, 1.1)]:
            with self.subTest(values=values), self.assertRaises(ValueError):
                self.scope['optimize_coverage'](*values)

    def test_solution_matches_independent_dense_grid(self):
        rng = np.random.default_rng(630)
        for _ in range(100):
            s, k = rng.uniform(.1, 10, 2)
            low, high = np.sort(rng.uniform(0, 1, 2))
            result = self.scope['optimize_coverage'](s, k, low, high)
            h = np.linspace(low, high, 1001)
            grid_cost = (1 - h) * s + h * k
            self.assertAlmostEqual(result['optimal_cost_per_gallon'], grid_cost.min(), places=12)

    def test_monthly_and_period_cells_accept_feasible_and_restrictive_bounds(self):
        supplied = archived_results()
        historical = supplied.rename(columns={
            'reporting_month': 'snapshot_month',
            'market_price_usd_per_gallon': 'fred_price_usd_per_gallon',
            'cost_reported': 'reported_cost_proxy_usd_per_gallon',
        }).copy()
        historical['coverage_pct'] = supplied.reported_coverage * 100
        original = historical.copy(deep=True)
        monthly_code = cell_source('LdbujRwik3E2')
        checks_code = cell_source('gdtOoRS2k6nO')
        for lower, upper in [(0.0, 1.0), (.2, .6), (0.0, .25), (.5, .5), (1.0, 1.0)]:
            with self.subTest(bounds=(lower, upper)):
                scope = {**self.scope, 'historical': historical,
                         'LOWER_BOUND': lower, 'UPPER_BOUND': upper}
                exec(compile(monthly_code, '<monthly solve>', 'exec'), scope)
                exec(compile(checks_code, '<period checks>', 'exec'), scope)
                self.assertTrue(scope['period_checks'])
                self.assertTrue(all(row['result'] == 'PASS' for row in scope['period_checks']))
                pd.testing.assert_frame_equal(historical, original)
                if (lower, upper) == (0.0, 1.0):
                    pd.testing.assert_frame_equal(scope['period_results'], supplied,
                                                  check_exact=False, rtol=0, atol=1e-12)
                if upper == .25:
                    self.assertTrue((scope['period_results'].reported_minus_optimized < 0).any())


if __name__ == '__main__':
    unittest.main()
