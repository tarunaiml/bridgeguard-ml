import sys
import unittest
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "ml"))
from train_materials import build, inputs, evaluate


class MaterialsTest(unittest.TestCase):
    def test_published(self):
        data = build()
        published = json.loads((ROOT / "src/lib/materialStudy.json").read_text())
        self.assertEqual(len(data["field"]), 22)
        self.assertEqual(sum(len(r["readings"]) for r in data["rows"]), 26)
        self.assertEqual(data["rows"], published["rows"])
        for target in ("defect", "serious"):
            result = data[target]
            for k, v in result["scores"].items():
                self.assertAlmostEqual(v, published[target]["scores"][k])
                errors = [(p[k]-r[target])**2 for p, r in zip(result["predictions"], data["rows"])]
                self.assertAlmostEqual(v, sum(errors)/len(errors))
        self.assertTrue(data["challenge"]["reverse"]["outside"])
        self.assertTrue(data["challenge"]["deterioration"]["outside"])

    def test_state_exclusion(self):
        rows = inputs()
        for key in ("defect", "serious"):
            original = evaluate(rows, key)["predictions"]
            modified = [dict(r) for r in rows]
            for r in modified:
                if r["region"] == "Goa":
                    r[key] = 1-r[key]
            changed = evaluate(modified, key)["predictions"]
            for i, r in enumerate(rows):
                if r["region"] == "Goa":
                    self.assertEqual(original[i], changed[i])
