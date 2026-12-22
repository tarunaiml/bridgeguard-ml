import json
import unittest
from unittest.mock import patch

import numpy as np

from ml import train_upgrade as u


class UpgradeTest(unittest.TestCase):
    def test_replay(self):
        saved = json.loads((u.LIB/"upgradeStudy.json").read_text())
        for name in ("photo", "girder"):
            expected = saved[name]
            photos = name == "photo"
            fitted = u.evaluate(photos)
            self.assertEqual(fitted["results"], expected["results"])
            for row in expected["records"]:
                z = np.dot(row["inputs"], expected["weights"])+expected["intercept"]
                score = z if expected["link"] == "identity" else 1/(1+np.exp(-z))
                self.assertAlmostEqual(score,row["score"])
            rows, choices = getattr(u,name)()
            if photos:
                self.assertEqual(sum(len(r["images"].split()) for r in rows),106)
            for i,r in enumerate(rows):
                if r["cohort"] != "train":
                    r["target"] ^= 1
                    for x in choices.values():
                        x[i] = 0
            with patch.object(u,name,return_value=(rows,choices)):
                changed = u.evaluate(photos)
            for k in ["weights","intercept","threshold","kind","c"]:
                self.assertEqual(changed[k],fitted[k])
