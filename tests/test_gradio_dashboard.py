import unittest
import pandas as pd
import matplotlib.pyplot as plt
from notebook_test_support import archived_results, load_definitions


class GradioDashboardTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.scope=load_definitions()
        cls.data=archived_results()
        cls.demo,cls.callbacks=cls.scope['build_dashboard'](cls.data)

    @classmethod
    def tearDownClass(cls):
        cls.demo.close()
        plt.close('all')

    def test_filters_recalculate_from_memory(self):
        for period,count in [('all',19),('2025',9),('2026',10)]:
            figure,table=self.callbacks['overview'](period)
            self.assertEqual(len(table),4)
            self.assertTrue(table.Months.eq(count).all())
            self.assertTrue(figure.axes)
        for month,count in [('all',19),('2025-04-01',1),('2026-09-01',1)]:
            figure,table,note=self.callbacks['method'](month)
            self.assertEqual(len(table),count)
            self.assertIn('Joint LP cost',note)
            self.assertTrue(figure.axes)
        self.assertEqual(plt.get_fignums(),[])

    def test_plot_outputs_serialize_as_png(self):
        import gradio as gr
        plot=gr.Plot(format='png')
        for figure in [self.callbacks['overview']('all')[0],self.callbacks['month']('2026-09-01'),self.callbacks['method']('all')[0]]:
            encoded=plot.postprocess(figure)
            self.assertEqual(encoded.type,'matplotlib')
            self.assertTrue(encoded.plot.startswith('data:image/png;base64,'))

    def test_app_snapshot_is_independent_of_later_data_edits(self):
        data=self.data.copy(deep=True)
        before=data.copy(deep=True)
        demo,callbacks=self.scope['build_dashboard'](data)
        try:
            pd.testing.assert_frame_equal(data,before)
            data['cost_optimized']=-1
            _,table=callbacks['overview']('all')
            value=table.loc[table['Coverage choice'].eq('Perfect foresight'),'Mean modeled USD/gallon'].iloc[0]
            self.assertAlmostEqual(value,2.253578947368421,places=12)
        finally:demo.close()

    def test_unavailable_filter_values_fail_clearly(self):
        for name,value in [('overview','2024'),('month','2024-01-01'),('method','unknown')]:
            with self.subTest(name=name),self.assertRaises(ValueError):self.callbacks[name](value)

if __name__=='__main__':unittest.main()
