"""Isolation checks for inspection probability calibration."""
import copy
import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "ml"))
from calibrate_inspections import train
from train_inspections import build


class TestCalibrationIsolation(unittest.TestCase):
    def test_label_invariance(self):
        for key, data in build().items():
            with self.subTest(study=key):
                changed = copy.deepcopy(data)
                for row in changed["test"]:
                    row["label"] = 1 - row["label"]
                a, b = train(key, data), train(key, changed)
                for field in ("slope", "bias", "weights", "intercept", "train", "scale", "mean"):
                    self.assertEqual(a[field], b[field])
                self.assertEqual([r["probability"] for r in a["test"]],
                                 [r["probability"] for r in b["test"]])
                self.assertNotEqual(a["results"]["brier"], b["results"]["brier"])

    def test_groups_never_overlap(self):
        for key, data in build().items():
            data["test"][0]["bridge"] = data["train"][0]["bridge"]
            with self.assertRaises(ValueError):
                train(key, data)
