import json
import unittest
from unittest.mock import patch
import numpy as np
from ml import field_checks as f


class FieldChecks(unittest.TestCase):
    def test_girder(self):
        saved = json.loads((f.LIB/"fieldChecks.json").read_text())
        old = json.loads((f.LIB/"upgradeStudy.json").read_text())["girder"]
        studies = f.inventory()
        for name, data in studies.items():
            self.assertEqual(data["results"], saved["inventory"][name]["results"])
            self.assertEqual(data["results"]["new"]["n"],7)
            self.assertEqual(data["results"]["new"]["baseline"],1)
        for k in ["geographic","external"]:
            self.assertEqual(studies["previous"]["results"][k],old["results"][k]["current"])
        for row in old["records"]:
            info = next(r for r in f.girder()[0] if r["bridge"]==row["bridge"])
            a,b = studies["previous"]["weights"]
            z = studies["previous"]["intercept"] + a*(info["year"]-info["built"]) + b*np.log(info["length_m"]/info["spans"])
            self.assertAlmostEqual(row["score"],1/(1+np.exp(-z)))
        with patch.object(f,"CHECKS",[("Other",1990,200,5,0),("Test",2001,61,2,1)]):
            for k,v in f.inventory().items():
                self.assertEqual(v["weights"],studies[k]["weights"])

    def test_delhi(self):
        report = f.visual()
        self.assertEqual(len(report["cases"]),8)
        self.assertEqual(sum(r["label"]=="no visible distress" for r in report["cases"]),4)
        with np.load(f.DATA/"delhi_eval.npz") as data:
            self.assertEqual(len(set(data["hashes"])),8)
        expected = json.loads((f.LIB/"fieldChecks.json").read_text())["visual"]
        for a,b in zip(report["cases"],expected["cases"]):
            self.assertEqual(a["forced"],b["forced"])
            self.assertEqual(a["accepted"],b["accepted"])
