import json
import unittest
from ml import train_deck as deck


class DeckTest(unittest.TestCase):
    def test_reproduce_and_isolation(self):
        data = deck.read()
        result = deck.study(data)
        saved = json.loads(deck.REPORT.read_text())
        self.assertEqual(result["external"], saved["external"])
        self.assertEqual(result["development"], saved["development"])
        self.assertEqual(result["trainingSpans"],14)
        for row in data:
            if row["site"]=="Tamil Nadu":
                row["velocity"]="4.0"
                row["rebound"]="33"
                row["finding"]="hairline" if row["finding"]=="wide" else "wide"
        changed = deck.study(data)
        for key in ["model","development"]:
            self.assertEqual(result[key],changed[key])

    def test_reject_duplicates_and_bad_data(self):
        rows = deck.read()
        for change in [dict(velocity="nan"),dict(rebound="0"),dict(finding="unknown"),
                       dict(velocity_refs=rows[1]["velocity_refs"]),dict(inspection="")]:
            with self.assertRaises(ValueError):
                deck.study([dict(rows[0],**change),*rows[1:]])
