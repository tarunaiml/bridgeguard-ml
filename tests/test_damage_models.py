import json
import unittest
import numpy as np
from ml import train_girder as g, train_photos as p


class TestDamageStudies(unittest.TestCase):
    def test_inventory_holdouts(self):
        rows = g.read_data()
        report = g.run(rows)
        saved = json.loads(g.REPORT.read_text())
        self.assertEqual(report["results"], saved["results"])
        self.assertEqual([sum(g.split(r)==group for r in rows)
                          for group in ("train","geographic","external")], [18,7,9])
        self.assertEqual(len({r["bridge"] for r in rows}), 34)
        for row in rows:
            if g.split(row) != "train":
                row["defect"] ^= 1
        self.assertEqual(report["model"], g.run(rows)["model"])
        for row in report["records"]:
            x = np.array(g.features(row))
            x[np.isnan(x)] = report["model"]["medianAge"]
            z = x @ report["model"]["weights"] + report["model"]["intercept"]
            self.assertAlmostEqual(row["score"], 1/(1+np.exp(-z)))

    def test_photos(self):
        records = p.sheets()
        report = p.run(records)
        self.assertEqual(report["result"], json.loads(p.REPORT.read_text())["result"])
        self.assertEqual((report["photos"], report["trainBridges"], report["testBridges"]), (92,12,6))
        train, test = [{r["bridge"] for r in report["records"] if r["test"] == flag}
                       for flag in (False, True)]
        self.assertFalse(train & test)
        for r in records:
            if r["bridge"] in test:
                r["crack"] ^= 1
                r["features"] = [0]*6
        self.assertEqual(report["weights"], p.run(records)["weights"])
        with self.assertRaises(ValueError):
            p.run(records + [dict(records[0], region="Himachal Pradesh")])
