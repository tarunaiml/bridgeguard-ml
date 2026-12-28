import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/"ml"))
from rail_rounds import build
from train_followup import evaluate


class FollowupTests(unittest.TestCase):
    def test_report(self):
        audit = build()
        self.assertEqual(audit, json.loads((ROOT/"src/lib/railRounds.json").read_text()))
        self.assertEqual((len(audit["bridges"]),audit["measurements"],audit["eligible"]), (19,47,0))
        self.assertTrue(all(b["deterioration"] is None for b in audit["bridges"]))
        self.assertIsNone(audit["risk"])
        self.assertIsNone(evaluate([])["metrics"])
        self.assertEqual((ROOT/"ml/data/untreated_followup.csv").read_text(),
                         (ROOT/"public/untreated-followup.csv").read_text())

    def fixture(self):
        # Fabricated unit-test records only. Never written to any dataset or report.
        return [dict(site_id=f"test-{i}-{split}", component_id="mock", crack_id="marked", measurement_method="test",
                     repair_log_start="2000-01-01",repair_log_end="2001-04-01", country="IN", split=split,
                     first_date="2000-01-01", second_date="2000-04-01", assessment_date="2001-04-01",
                     width1_mm="1", width2_mm=str(1+i), same_location_method="yes",
                     untreated_through_assessment="yes", engineer_change=label,
                     measurement_source="mock", repair_log_source="mock", assessment_source="mock")
                for split in ("train","calibrate","external") for i,label in enumerate(("stable","worse"))]

    def test_reject(self):
        for k,v in [("assessment_date","2000-03-01"), ("untreated_through_assessment","unknown"),
                    ("same_location_method","no"), ("repair_log_start","2000-01-02"), ("repair_log_end","2001-03-31"),
                    ("crack_id","unknown"), ("measurement_method",""), ("repair_log_source",""), ("width1_mm","nan"),
                    ("engineer_change","within limits"), ("site_id"," TEST-0-TRAIN ")]:
            rows = self.fixture()
            rows[-1][k] = v
            with self.assertRaises(ValueError):
                evaluate(rows)

    def test_external_labels_excluded(self):
        rows = self.fixture()
        self.assertIsNone(evaluate(rows[:-1])["metrics"])
        a = evaluate(rows)
        rows[-1]["engineer_change"],rows[-2]["engineer_change"] = "stable","worse"
        b = evaluate(rows)
        self.assertEqual([r["probability"] for r in a["external"]], [r["probability"] for r in b["external"]])
        self.assertNotEqual(a["metrics"]["brier"],b["metrics"]["brier"])
