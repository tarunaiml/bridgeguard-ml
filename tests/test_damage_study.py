import json
import tempfile
import unittest
from pathlib import Path

from ml.damage_study import SOURCE, REPORT, read_cases, study


class TestChambal(unittest.TestCase):
    def test_report(self):
        result = study()
        self.assertEqual(result, json.loads(REPORT.read_text()))
        self.assertEqual(result["change_pct"], [-10.682, 0, 0, 0, 0])
        self.assertEqual(result["reference_distance_pct"], 10.682)
        self.assertEqual(result["exploratory_fit"]["feature"], "longitudinal_hz")
        self.assertIsNone(result["held_out_bridge_confusion_matrix"])

    def test_bad_records(self):
        data = SOURCE.read_text()
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "cases.csv"
            for original, invalid in [("India", "unknown"), ("field", "simulation"),
                                      ("P-6", "P-7"), ("3.93", "nan"),
                                      ("cracked", "passage")]:
                path.write_text(data.replace(original, invalid))
                with self.assertRaises(ValueError):
                    read_cases(path)
