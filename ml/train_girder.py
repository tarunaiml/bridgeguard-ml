"""Reproduce the frozen Indian bridge inventory screening study."""
import csv
import json
import math
from pathlib import Path

import numpy as np
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix, balanced_accuracy_score
from sklearn.model_selection import LeaveOneGroupOut, cross_val_predict
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "ml/data/girder_inventory.csv"
REPORT = ROOT / "src/lib/girderStudy.json"


def read_data():
    with SOURCE.open(encoding="utf8", newline="") as f:
        rows = list(csv.DictReader(f))
    for row in rows:
        for k in ("year", "built", "spans", "inventory_page", "inspection_page", "defect"):
            row[k] = int(row[k]) if row[k] else None
        row["length_m"] = float(row["length_m"])
        if (row["defect"] not in (0, 1) or row["year"] not in (2013, 2016)
                or not 0 < row["length_m"] < math.inf or row["spans"] <= 0
                or (row["built"] and row["built"] >= row["year"])):
            raise ValueError(row["bridge"])
    if len(set(r["bridge"].casefold() for r in rows)) != len(rows):
        raise ValueError("Repeated bridge")
    return rows


def features(row):
    age = row["year"] - row["built"] if row["built"] else np.nan
    return [age, math.log(row["length_m"] / row["spans"])]


def split(row):
    if row["year"] == 2016:
        return "external"
    return "geographic" if row["region"] == "Himachal Pradesh" else "train"


def metrics(y, calls, majority):
    matrix = confusion_matrix(y, calls, labels=[0, 1])
    (tn, fp), (fn, tp) = matrix
    return dict(n=len(y), correct=int(tp+tn), tn=int(tn), fp=int(fp), fn=int(fn), tp=int(tp),
                baseline=int((y == majority).sum()),
                balanced=round(float(balanced_accuracy_score(y, calls)), 4))


def run(rows):
    groups = np.array([r["region"] for r in rows])
    x = np.array([features(r) for r in rows])
    y = np.array([r["defect"] for r in rows])
    subsets = np.array([split(r) for r in rows])
    fit = subsets == "train"
    model = make_pipeline(SimpleImputer(strategy="median"), StandardScaler(),
                          LogisticRegression(C=1, class_weight="balanced", random_state=42))
    # Entire regions held out even during development. No search over the two tests.
    cv = cross_val_predict(model, x[fit], y[fit], groups=groups[fit],
                           cv=LeaveOneGroupOut())
    model.fit(x[fit], y[fit])
    scores = model.predict_proba(x)[:, 1]
    calls = (scores >= 0.5).astype(int)
    majority = int(np.bincount(y[fit]).argmax())
    scaler, lr = model[1], model[2]
    weights = lr.coef_[0] / scaler.scale_
    params = dict(weights=weights.tolist(), intercept=float(lr.intercept_[0]-weights @ scaler.mean_),
                  medianAge=float(model[0].statistics_[0]))
    reports = {}
    for name in ("geographic", "external"):
        mask = subsets == name
        reports[name] = metrics(y[mask], calls[mask], majority)
    return dict(model=params, results=reports, trainCount=int(fit.sum()),
                trainPositive=int(y[fit].sum()), developmentCV=metrics(y[fit], cv, majority),
                records=[dict(r, cohort=split(r), score=float(s), flagged=int(c))
                         for r, s, c in zip(rows, scores, calls)])


if __name__ == "__main__":
    report = run(read_data())
    REPORT.write_text(json.dumps(report, indent=2, allow_nan=False)+"\n", encoding="utf8")
    print({k: v for k, v in report.items() if k != "records"})
