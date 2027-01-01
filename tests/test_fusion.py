import json
import unittest
import numpy as np
from ml.train_fusion import ROOT, samples, fit, report


class FusionStudy(unittest.TestCase):
    def test_exclusion(self):
        rows,x=samples()
        train={r['site'] for r in rows if r['group']=='Development'}
        test={r['site'] for r in rows if r['group']!='Development'}
        self.assertFalse(train & test)
        self.assertEqual((len(train),len(test),len(rows)),(11,26,38))
        self.assertEqual(len({r['digest'] for r in rows}),38)
        self.assertTrue(all(r['region'] not in {'Kerala','Himachal Pradesh','Maharashtra'}
                            for r in rows if r['group']=='Development'))
        _,a=fit(rows,x)
        altered=[r if r['group']=='Development' else dict(r,label=1-r['label'],spans=99) for r in rows]
        x2=x.copy()
        x2[[r['group']!='Development' for r in rows]]=0
        _,b=fit(altered,x2)
        self.assertEqual(a,b)

    def test_export(self):
        model=json.loads((ROOT/'src/lib/fusionModel.json').read_text())
        rows,x=samples()
        scores,_=fit(rows,x)
        g=np.log([[r['length']/r['spans'],r['spans']] for r in rows])
        z=model['bias'] + x @ model['weights'] - model['imageCenter'] + (g-model['geoCenter']) @ model['geo']
        np.testing.assert_allclose(1/(1+np.exp(-z)),scores['combined'],atol=1e-7)
        _,audit=report()
        saved=json.loads((ROOT/'src/lib/fusionStudy.json').read_text())
        for a,b in zip(audit['cases'],saved['cases'],strict=True):
            self.assertEqual(a['site'],b['site'])
            for k in scores:
                self.assertAlmostEqual(a[k],b[k],places=6)

    def test_frozen_four_state_replay(self):
        from ml.replicate_fusion import audit
        result=audit()
        saved=json.loads((ROOT/'src/lib/fusionReplication.json').read_text())
        cases=result['cases']
        self.assertEqual(len({r['site'] for r in cases}),8)
        self.assertEqual(len({r['source'] for r in cases}),4)
        self.assertEqual(sum(r['outside'] for r in cases),7)
        for a,b in zip(cases,saved['cases'],strict=True):
            self.assertEqual(a['site'],b['site'])
            self.assertAlmostEqual(a['combined'],b['combined'],places=7)
        for key,m in result['results'].items():
            self.assertIsNone(m['fp'])
            self.assertEqual(m['miss'],0)
            self.assertAlmostEqual(m['brier'],sum((1-r[key])**2 for r in cases)/8)

    def test_exhaustive_pairing(self):
        from ml.photo_pairing import pairing_report
        check=pairing_report()
        saved=json.loads((ROOT/'src/lib/photoPairing.json').read_text())
        self.assertEqual(check['assignments'],24*5040)
        self.assertEqual(check['asGood'],47815)
        self.assertEqual(check,saved)
        self.assertEqual(sum(len(b['sites'])*(len(b['sites'])-1) for b in check['blocks']),54)
        self.assertTrue(all(min(row) >= .5 for b in check['blocks'] for row in b['scores']))
        # Independent verification of the permutation mean by averaging each row.
        study=json.loads((ROOT/'src/lib/fusionStudy.json').read_text())
        targets={r['site']:r for r in study['cases'] if r['group']=='Holdout'}
        errors=[]
        for b in check['blocks']:
            for s,row in zip(b['sites'],b['scores'],strict=True):
                self.assertEqual(b['region'],targets[s]['region'])
                errors.append(np.mean((np.array(row)-targets[s]['label'])**2))
        self.assertAlmostEqual(float(np.mean(errors)),check['mean'])
