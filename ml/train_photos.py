"""Weakly supervised photo sheet classification. Group by bridge before fitting."""
import csv
import json
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

if __package__:
    from .train_girder import metrics
else:
    from train_girder import metrics

ROOT = Path(__file__).resolve().parents[1]
REPORT = ROOT/"src/lib/photoStudy.json"
NAMES = ["contrast","gradient","fine","coarse","dark_tail","anisotropy"]


def sheets():
    grouped = {}
    seen = set()
    with (ROOT/"ml/data/inspection_textures.csv").open() as f:
        for r in csv.DictReader(f):
            if r["digest"] in seen:
                raise ValueError("Repeated photograph")
            seen.add(r["digest"])
            grouped.setdefault(int(r["page"]), []).append(r)
    records = []
    for page, rows in grouped.items():
        if any(len({r[k] for r in rows}) != 1 for k in ["crack","bridge","region"]):
            raise ValueError("Conflicting sheet metadata")
        x = np.array([[float(r[k]) for k in NAMES] for r in rows])
        records.append(dict(page=page, n=len(rows), bridge=rows[0]["bridge"],
                            region=rows[0]["region"], crack=int(rows[0]["crack"]),
                            features=x.mean(axis=0).tolist()))
    return records


def run(rows):
    test = np.array([r["region"] in ("Himachal Pradesh", "Uttar Pradesh") for r in rows])
    bridges = np.array([r["bridge"] for r in rows])
    if set(bridges[test]) & set(bridges[~test]):
        raise ValueError("A bridge crosses the evaluation split")
    x = np.array([r["features"] for r in rows])
    y = np.array([r["crack"] for r in rows])
    # Equal total training weight per bridge, including the standardization step.
    fit_bridges = bridges[~test]
    w = np.array([1/np.sum(fit_bridges == b) for b in fit_bridges])
    w /= w.mean()
    pipe = make_pipeline(StandardScaler(), LogisticRegression(C=1, random_state=42))
    pipe.fit(x[~test], y[~test], standardscaler__sample_weight=w,
             logisticregression__sample_weight=w)
    probs = pipe.predict_proba(x)[:,1]
    beta = pipe[1].coef_[0]/pipe[0].scale_
    baseline = int(np.bincount(y[~test]).argmax())
    return dict(features=NAMES, weights=beta.tolist(),
                intercept=float(pipe[1].intercept_[0] - beta @ pipe[0].mean_),
                trainBridges=len(set(fit_bridges)), testBridges=len(set(bridges[test])),
                trainSheets=int(sum(~test)), photos=sum(r["n"] for r in rows),
                result=metrics(y[test], probs[test] >= 0.5, baseline),
                baselineClass=baseline,
                records=[dict(r, test=bool(t), score=float(p)) for r,t,p in zip(rows,test,probs)])


if __name__ == "__main__":
    result = run(sheets())
    REPORT.write_text(json.dumps(result,indent=2,allow_nan=False)+"\n", encoding="utf8")
    print({k:v for k,v in result.items() if k != "records"})
