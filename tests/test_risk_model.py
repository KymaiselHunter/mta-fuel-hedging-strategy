"""Check the Parts 4-6 risk-aware model engine read from the notebook's tagged cells."""
import unittest
import numpy as np
import pandas as pd
from notebook_test_support import load_definitions


class RiskModelTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.ns = load_definitions()

    def test_implied_layer_price_recovers_the_added_gallons_price(self):
        snaps = pd.DataFrame({
            'fuel_month': pd.to_datetime(['2027-01-01'] * 3),
            'snapshot_month': pd.to_datetime(['2026-01-01', '2026-02-01', '2026-03-01']),
            'lead_months': [12, 11, 10],
            'hedged_gallons': [100.0, 150.0, 150.0],
            'hedge_price_usd_per_gallon': [2.0, 2.2, 2.2],
        })
        layers = self.ns['implied_layer_prices'](snaps)
        self.assertEqual(len(layers), 1)                       # no purchase in March -> no layer
        self.assertAlmostEqual(layers.layer_price.iloc[0], (2.2 * 150 - 2.0 * 100) / 50)

    def test_forward_curve_anchors_and_flat_tail(self):
        f = self.ns['forward_curve']([0, 5, 10, 20, 30], [10, 20], [3.0, 3.2], 5.0)
        np.testing.assert_allclose(f, [5.0, 4.0, 3.0, 3.2, 3.2])

    def test_cvar_is_the_average_of_the_worst_tail(self):
        costs = np.arange(1, 101, dtype=float)
        r = self.ns['risk_summary'](costs, np.full(100, 0.01), alpha=0.95)
        self.assertAlmostEqual(r['expected'], 50.5)
        self.assertAlmostEqual(r['cvar'], np.mean(costs[-5:]))
        self.assertEqual(r['worst'], 100)

    def test_lp_agrees_with_brute_force(self):
        rng = np.random.default_rng(1)
        Q, H, K, F = np.array([1.0, 1.0]), np.array([0.3, 0.5]), np.array([2.0, 2.0]), np.array([3.0, 2.9])
        S = 3.0 * np.exp(rng.normal(0, 0.25, size=(300, 2)))
        p = np.full(300, 1 / 300)
        ns = self.ns
        obj = lambda x, d: ((1 - d) * ns['risk_summary'](ns['path_costs'](x, Q, H, K, F, S), p)['expected']
                            + d * ns['risk_summary'](ns['path_costs'](x, Q, H, K, F, S), p)['cvar'])
        grid = np.linspace(0, 1, 51)
        for d in [0.0, 0.3, 0.8]:
            x = ns['solve_risk_plan'](Q, H, K, F, S, p, d)
            best = min(obj(np.array([a * 0.7, b * 0.5]), d) for a in grid for b in grid)
            self.assertLessEqual(obj(x, d), best + 1e-6)
            self.assertTrue(np.all(x >= -1e-9) and np.all(H + x <= Q + 1e-9))

    def test_risk_neutral_tie_buys_nothing_and_cap_can_be_infeasible(self):
        ns = self.ns
        Q, H, K, F = np.array([1.0]), np.array([0.5]), np.array([2.0]), np.array([3.0])
        S = np.array([[2.0], [4.0]])
        p = np.array([0.5, 0.5])
        np.testing.assert_allclose(ns['solve_risk_plan'](Q, H, K, F, S, p, 0.0), [0.0])
        np.testing.assert_allclose(ns['solve_risk_plan'](Q, H, K, F, S, p, 1.0), [0.5])   # hedging removes the tail
        self.assertIsNone(ns['solve_risk_plan'](Q, H, K, F, S, p, 0.5, cvar_cap=1.0))

    def test_ladder_buys_four_percent_inside_the_window_until_49(self):
        buys = self.ns['ladder_purchases'](np.array([100.0, 100.0, 100.0]), np.array([45.0, 20.0, 49.0]),
                                           np.array([12, 22, 15]), reports=12)
        np.testing.assert_allclose(buys.sum(axis=1), [4.0, 29.0, 0.0])
        self.assertAlmostEqual(buys[0, 0], 4.0)                     # lead 11 at the first report

    def test_scenarios_are_ordered_and_simulation_is_centred(self):
        ns = self.ns
        hist = 2 + np.sin(np.arange(240) / 7) + np.arange(240) / 200
        steps = np.arange(1, 13)
        centres = ns['scenario_paths'](hist, 3.0, steps, np.full(12, 2.8))
        self.assertTrue(np.all(centres['Bear'] <= centres['Bull']))
        paths, labels, probs = ns['simulate_paths'](centres, hist, steps, n=200)
        self.assertAlmostEqual(probs.sum(), 1.0)
        for name, c in centres.items():
            np.testing.assert_allclose(paths[labels == name].mean(axis=0), c)

    def test_regret_dial_gives_in_between_coverage_and_matches_brute_force(self):
        ns = self.ns
        rng = np.random.default_rng(3)
        Q, H, K, F = np.array([1.0]), np.array([0.3]), np.array([2.0]), np.array([3.0])
        S = 3.4 * np.exp(rng.normal(0, 0.3, size=(400, 1)))      # spot expected above the hedge price
        p = np.full(400, 1 / 400)
        x0 = ns['solve_risk_plan'](Q, H, K, F, S, p, 0.0)
        self.assertAlmostEqual(x0[0], 0.7, places=6)              # no regret: hedge fully
        obj = lambda x: (ns['risk_summary'](ns['path_costs'](x, Q, H, K, F, S), p)['expected']
                         + ns['regret_penalty'](x, Q, H, F, S, p, 0.5))
        x = ns['solve_risk_plan'](Q, H, K, F, S, p, 0.0, regret=0.5)
        self.assertTrue(0.0 < x[0] < 0.7)                         # regret pulls it off the end
        best = min(obj(np.array([g])) for g in np.linspace(0, 0.7, 701))
        self.assertLessEqual(obj(x), best * 1.001)

    def test_min_new_and_volume_range_bound_the_plan(self):
        ns = self.ns
        Q, H, K = np.array([1.0, 1.0]), np.array([0.2, 0.97]), np.array([2.0, 2.0])
        S = np.array([[2.0, 2.0], [2.2, 2.1]]); p = np.array([0.5, 0.5])
        x = ns['solve_risk_plan'](Q, H, K, np.array([3.0, 3.0]), S, p, 0.0, min_new=0.04, volume_range=0.05)
        np.testing.assert_allclose(x, [0.04, 0.0], atol=1e-9)     # hedging loses money: stop at the floor
        x = ns['solve_risk_plan'](Q, H, K, np.array([1.0, 1.0]), S, p, 0.0, min_new=0.04, volume_range=0.05)
        np.testing.assert_allclose(H + x, [0.95, 0.97], atol=1e-9)  # hedging pays: stop at 95%, never sell


if __name__ == '__main__':
    unittest.main()
