import json
import unittest
import numpy as np
from ml import train_ratings as t


class ConditionTest(unittest.TestCase):
    def test_unseen(self):
        rows=t.read("bridge")
        r=t.bridges(rows)
        saved=json.loads(t.REPORT.read_text())["bridges"]
        self.assertEqual(r["results"],saved["results"])
        self.assertEqual(len(rows),8)
        self.assertEqual(sum(bool(row["range"]) for row in r["records"]),2)
        m=r["model"]
        for row in r["records"]:
            if row["score"] is None:
                continue
            x=[row["coverMean"],row["reboundMean"] or m["medianHammer"]]
            z=m["intercept"]+np.dot(x,m["weights"])
            self.assertAlmostEqual(row["score"],1/(1+np.exp(-z)))
        for row in rows:
            if row["region"] in ("Kerala","Gujarat"):
                row["cover"]="100"
                row["hammer"]="31"
                row["rating"]="repair" if row["rating"]=="very serious" else "very serious"
        self.assertEqual(m,t.bridges(rows)["model"])
        with self.assertRaises(ValueError):
            t.bridges(rows+[rows[0]])

    def test_paired_sections(self):
        rows=t.read("span")
        study=t.spans(rows)
        saved=json.loads(t.REPORT.read_text())["spans"]
        self.assertEqual(study["results"],saved["results"])
        self.assertEqual(study["measurements"],181)
        self.assertEqual(len(rows),30)
        for row in rows[:2]:
            row["rating"]="2"
        changed=t.spans(rows)
        for i in (0,1):
            self.assertEqual(study["records"][i]["scores"],changed["records"][i]["scores"])
        with self.assertRaises(ValueError):
            t.spans(rows[1:])
