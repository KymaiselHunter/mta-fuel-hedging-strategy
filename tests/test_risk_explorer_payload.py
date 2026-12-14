"""Checks on the data behind the redesigned risk pages 06-08 (risk_model.explorer in frontend/public/payload.json):
the simulated price matrix, every (risk preference, regret) plan the dashboard can show, its 2,000 path bills and
its regret charge. Every number must tie back to the notebook's dial_grid, so the pages never show a plan, chart or
bill from a different setting."""
import json
import unittest
from pathlib import Path

PAYLOAD = Path(__file__).resolve().parents[1] / 'frontend' / 'public' / 'payload.json'
GRID = [0.0, 0.25, 0.5, 0.75, 1.0]


def bad_year(bills, level=0.95):
    """CVaR95 of equally likely bills: the average of the most expensive 5%."""
    n = round(len(bills) * (1 - level))
    tail = sorted(bills, reverse=True)[:n]
    return sum(tail) / n


class RiskExplorerPayload(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rm = json.loads(PAYLOAD.read_text(encoding='utf-8'))['risk_model']
        cls.X = cls.rm['explorer']
        cls.months = cls.rm['months']
        cls.grid = {(g['dial'], g['regret']): g for g in cls.rm['dial_grid'] if not g['band']}
        cls.plans = {(p['dial'], p['regret']): p for p in cls.X['plans']}

    def test_price_matrix_shape_and_labels(self):
        S, labels = self.X['S'], self.rm['build']['labels']
        self.assertEqual(len(S), 2000)
        self.assertTrue(all(len(row) == len(self.months) == 12 for row in S))
        self.assertEqual(len(labels), 2000)
        self.assertEqual([labels.count(j) for j in range(4)], [500] * 4)
        probs = self.rm['build']['probs']
        self.assertAlmostEqual(max(probs) - min(probs), 0, places=9)  # equally likely: CVaR95 = mean of worst 100

    def test_matrix_column_means_match_scenario_centres(self):
        # The paths of each scenario average exactly its centre line (notebook check), so the 2,000-path mean of
        # each month equals the weighted mean of the four centres.
        sc, w = self.rm['scenarios'], self.rm['settings']['weights']
        for t, m in enumerate(self.months):
            k = sc['months'].index(m['month'])
            centre = sum(w[n] * sc['centres'][n][k] for n in w) / sum(w.values())
            mean = sum(row[t] for row in self.X['S']) / len(self.X['S'])
            self.assertAlmostEqual(mean, centre, delta=0.002)

    def test_every_supported_setting_present(self):
        self.assertEqual(sorted(self.plans), sorted((d, r) for r in GRID for d in GRID))
        self.assertEqual(sorted(self.grid), sorted(self.plans))

    def test_gallons_match_dial_grid_coverage(self):
        for key, p in self.plans.items():
            for m, x, c in zip(self.months, p['x'], self.grid[key]['coverage']):
                self.assertAlmostEqual((m['hedged'] + x) / m['expected'], c, delta=2e-4, msg=str(key))

    def test_bills_reproduce_average_and_bad_year(self):
        for key, p in self.plans.items():
            g, bills = self.grid[key], p['bills']
            self.assertEqual(len(bills), 2000)
            self.assertAlmostEqual(sum(bills) / len(bills) * 1e6, g['expected'], delta=2e3, msg=str(key))
            self.assertAlmostEqual(bad_year(bills) * 1e6, g['cvar'], delta=2e3, msg=str(key))

    def test_bills_equal_the_cost_formula_on_every_path(self):
        # C_s = sum_t H K + x F + (Q - H - x) S_{s,t}, checked on a spread of paths for two settings
        for key in [(0.5, 0.5), (1.0, 0.25)]:
            p = self.plans[key]
            for s in range(0, 2000, 97):
                c = sum(m['hedged'] * m['existing_price'] + x * m['new_hedge_price']
                        + (m['expected'] - m['hedged'] - x) * S for m, x, S in zip(self.months, p['x'], self.X['S'][s]))
                self.assertAlmostEqual(c / 1e6, p['bills'][s], delta=0.02)

    def test_objective_includes_regret_penalty(self):
        strength = self.rm['settings']['regret_strength']
        for (d, r), p in self.plans.items():
            g = self.grid[(d, r)]
            pen = sum(p['regret_by_month'])
            self.assertAlmostEqual(pen, g['regret_penalty'], delta=20)
            self.assertAlmostEqual((1 - d) * g['expected'] + d * g['cvar'] + pen, g['objective'], delta=50)
            for m, x, dt, pm in zip(self.months, p['x'], self.X['regret_scale'], p['regret_by_month']):
                want = r * strength * dt * x ** 2 / max(m['expected'] - m['hedged'], 1)
                self.assertAlmostEqual(pm, want, delta=max(5, want * 1e-3))
            if r == 0:
                self.assertEqual(pen, 0)

    def test_constraints_hold_for_every_setting(self):
        s = self.rm['settings']
        for key, p in self.plans.items():
            for m, x in zip(self.months, p['x']):
                Q, H = m['expected'], m['hedged']
                hi = max(0.0, s['max_coverage_effective'] * Q - H)
                self.assertGreaterEqual(x, -1)                                   # existing hedges never sold
                self.assertGreaterEqual(x, min(s['min_new'] * Q, hi) - 2)        # 4% minimum where there is room
                self.assertLessEqual(H + x, s['max_coverage_effective'] * Q + 2)  # 95% cap
                self.assertGreaterEqual(Q - H - x, 0)                             # open gallons not negative

    def test_benchmark_bills_match_benchmarks(self):
        for name, b in self.X['benchmarks'].items():
            ref = self.rm['today']['benchmarks'][name]
            self.assertAlmostEqual(sum(b['bills']) / len(b['bills']) * 1e6, ref['expected'], delta=2e3)
            self.assertAlmostEqual(bad_year(b['bills']) * 1e6, ref['cvar'], delta=2e3)
        self.assertEqual(sum(self.X['benchmarks']['No new hedges']['x']), 0)

    def test_old_three_setting_bills_agree(self):
        # The original page's bills (regret 0.5, dial 0 / 0.5 / 1) are the same numbers.
        old = self.rm['build']['bills']
        for d in (0.0, 0.5, 1.0):
            new = self.plans[(d, 0.5)]['bills']
            self.assertTrue(all(abs(a - b) < 0.006 for a, b in zip(old[f'dial {d:g}'], new)))

    def test_history_replay_matches_track_a_optimization(self):
        # Page 08's historical tab scores backtest_grid against MTA; at regret 0.5 it must equal the
        # Optimization methods the Scoreboard shows (same notebook run, same months).
        P, T = self.rm['margin']['past'], self.rm['tracks']
        names = {0.0: 'Optimization: cheapest on average', 0.5: 'Optimization: balanced', 1.0: 'Optimization: safest'}
        for d, name in names.items():
            bt = next(g for g in self.rm['backtest_grid'] if g['dial'] == d and g['regret'] == 0.5)
            saved = sum((r - c) * g for r, c, g in zip(P['cost_reported'], bt['cost'], P['gallons']))
            ref = next(r for r in T['table'] if r['track'] == 'A' and r['method'] == name)['saved total']
            self.assertAlmostEqual(saved, ref, delta=1e5, msg=name)


if __name__ == '__main__':
    unittest.main()
