"""Checks on the dashboard data the notebook writes (frontend/public/payload.json): the train/validation/test
split respects decision dates, policies start from MTA's holdings at the decision report, the unhedged benchmark
is all spot, and the displayed objective includes the regret penalty."""
import json
import unittest
from pathlib import Path

PAYLOAD = Path(__file__).resolve().parents[1] / 'frontend' / 'public' / 'payload.json'


class SplitAndPolicyPayload(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rm = json.loads(PAYLOAD.read_text(encoding='utf-8'))['risk_model']
        cls.T, cls.M = cls.rm['tracks'], cls.rm['margin']

    def test_selection_months_published_before_first_test_decision(self):
        split = self.M['split']
        picked = [m for m, s in zip(self.T['months'], self.T['select']) if s]
        self.assertTrue(picked)
        self.assertLess(max(picked), split['first_test_decision'])
        self.assertEqual(self.T['test_from'], f"{split['test'][0]}-01")
        tests = [m for m in self.T['months'] if m >= self.T['test_from']]
        self.assertEqual(len(tests), 10)

    def test_best_methods_picked_on_validation(self):
        for tr, name in self.T['best'].items():
            rows = [r for r in self.T['table'] if r['track'] == tr and r['family'] not in ('reference', 'ceiling')]
            top = max(rows, key=lambda r: r['saved 2021-24'])
            self.assertEqual(top['method'], name)

    def test_policies_start_from_holdings_at_decision(self):
        cov0 = self.M['past']['cov0']
        for tr in ('A', 'B'):
            for name, s in self.T['series'][tr].items():
                if name in ('MTA as reported', 'Unhedged'):
                    continue
                for c, h in zip(s['coverage'], cov0):
                    self.assertGreaterEqual(c, h - 1e-4, f'{tr} {name} sells hedges held at the report')
        fixed = self.T['series']['B'][next(n for n in self.T['series']['B'] if n.startswith('Fixed'))]['coverage']
        for c, h in zip(fixed, cov0):
            self.assertLessEqual(c, max(0.5 + self.M['default'], h) + 1e-4)

    def test_unhedged_is_all_spot(self):
        p = self.M['past']
        allspot = sum((r - u) * g for r, u, g in zip(p['cost_reported'], p['cost_unhedged'], p['gallons']))
        row = next(r for r in self.T['table'] if r['track'] == 'A' and r['method'] == 'Unhedged')
        self.assertAlmostEqual(row['saved total'] / 1e6, allspot / 1e6, delta=0.05)

    def test_objective_includes_regret(self):
        for g in self.rm['dial_grid']:
            want = (1 - g['dial']) * g['expected'] + g['dial'] * g['cvar'] + g['regret_penalty']
            self.assertAlmostEqual(g['objective'], want, delta=2)
            if g['regret'] > 0:
                self.assertGreaterEqual(g['regret_penalty'], 0)


if __name__ == '__main__':
    unittest.main()
