import json
import unittest
from ml import repair_evidence as e


class TestRepairs(unittest.TestCase):
    def test_published(self):
        d=e.compile_evidence(e.read())
        self.assertEqual(d,json.loads(e.REPORT.read_text()))
        self.assertIsNone(d["forecast"])
        self.assertEqual(d["forecastEligiblePairs"],0)
        self.assertEqual(len(set(r["site"] for r in d["records"])),3)
        paired=[r for r in d["records"] if r["kind"]=="paired readings"]
        self.assertEqual(len(paired),3)
        for r in paired:
            self.assertAlmostEqual(r["change_pct"],100*(r["after"]-r["before"])/r["before"],places=3)
        for r in d["records"]:
            if r["kind"]=="aggregate":
                self.assertIsNone(r["before"])
                self.assertIsNone(r["after"])
            if r["kind"]=="monitoring window":
                self.assertIsNone(r["change_pct"])

    def test_bad_inputs(self):
        rows=e.read()
        for bad in [rows+[rows[0]],[dict(rows[0],before="0")],[dict(rows[0],after="nan")],
                    [dict(rows[3],after="25")],[dict(rows[1],reference="")]]:
            with self.assertRaises(ValueError):
                e.compile_evidence(bad)
