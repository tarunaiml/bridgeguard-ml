import sys
import unittest
import json
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "ml"))
from train_transfer import build, read


class TransferTests(unittest.TestCase):
    def test_reproduction(self):
        data = build()
        report = json.loads((ROOT / "src/lib/transferAudit.json").read_text())
        self.assertFalse(data["forecastValidated"])
        self.assertEqual(len(data["pairs"]), 9)
        self.assertEqual(len({(x["site"],x["span"],x["metric"]) for x in data["pairs"]}), 9)
        self.assertEqual(len(data["candidate"]["sites"]), 16)
        self.assertEqual(sum(len(c["scores"]) for c in data["corridors"].values()), 17)
        for k, result in data["stats"].items():
            errors = [(r["scores"][k]["p"] - int(r["condition"] == "poor"))**2
                      for r in data["results"] if r["source"] == "Nagaland"]
            self.assertEqual(len(errors), 6)
            self.assertAlmostEqual(sum(errors)/6, report["stats"][k]["brier"])
            self.assertAlmostEqual(result["brier"], report["stats"][k]["brier"])

    def test_no_external_labels_used(self):
        data = build()
        def flip(name):
            rows = read(name)
            for r in rows:
                if r["source"] == "Nagaland":
                    r["condition"] = "poor" if r["condition"] == "good" else "good"
            return rows
        with patch("train_transfer.read", side_effect=flip):
            other = build()
        self.assertEqual(data["candidate"], other["candidate"])
        self.assertNotEqual(data["stats"], other["stats"])
        for a,b in zip(data["results"], other["results"]):
            self.assertEqual(a["scores"], b["scores"])
