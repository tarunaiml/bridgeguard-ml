import json
import tempfile
import unittest
from pathlib import Path

from ml.damage_study import SOURCE, ROOT, read_cases
from ml.external_damage import evaluate


class EvidenceTests(unittest.TestCase):
    def test_field_inventory(self):
        rows = json.loads((ROOT / "src/lib/indiaInspections.json").read_text(encoding="utf8"))
        self.assertEqual(len({r["bridge"] for r in rows}), 12)
        self.assertEqual(sum(r["label"] == "Pier cracking" for r in rows), 5)
        for row in rows:
            self.assertTrue(row["source"].startswith("https://"))
            self.assertNotIn("longitudinal_hz", row)

    def test_reject_overlap(self):
        with self.assertRaisesRegex(ValueError, "test bridge"):
            evaluate(SOURCE)

    def test_external_protocol_with_test_fixtures_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "fixture.csv"
            data = SOURCE.read_text().replace("Chambal Railway Bridge", "Test fixture")
            path.write_text(data)
            with self.assertRaisesRegex(ValueError, "Exact training"):
                evaluate(path)
            data = data.replace("4.40", "4.45").replace("3.93", "3.90")
            path.write_text(data)
            self.assertEqual(evaluate(path)["confusion_matrix"], [[1, 0], [0, 1]])
            path.write_text(data.replace("4.45", ""))
            with self.assertRaises(ValueError):
                read_cases(path)

    def test_frontend_encoding(self):
        for path in (ROOT / "src").rglob("*"):
            if path.suffix in {".tsx", ".ts", ".json", ".css"}:
                path.read_text(encoding="utf8")
