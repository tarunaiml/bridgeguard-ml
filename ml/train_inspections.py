"""Rebuild bridge-disjoint retrospective probability checks from the repository root."""
import csv
import json
import math
from pathlib import Path

import numpy as np
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "ml/data"
JICA = "https://openjicareport.jica.go.jp/pdf/"
IR = "https://iricen.gov.in/iricen/"
URLS = {
    "NE": JICA + "12309035_01.pdf",
    "Western": JICA + "12288031_01.pdf",
    "Inventory": JICA + "12150892_02.pdf",
    "Delhi": "https://delhiassembly.delhi.gov.in/sites/default/files/dlas/question/us-134-20220328.pdf",
    "CRRI": "https://nhai.gov.in/nhai/sites/default/files/2020/04CRRIReport.pdf",
    "Steel": IR + "books_jquery/inspection%20and%20maintenance%20of%20steel%20girders.pdf",
    "Mahi": IR + "journals/June-2021.pdf",
}
DEV = "Development"
WR = "Western Railway"


def read(name):
    with (DATA / name).open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def records():
    rows = read("inspection_extension.csv")
    for r in read("girder_inventory.csv"):
        dev = r["year"] == "2013"
        rows.append(dict(bridge=r["bridge"], cohort=DEV if dev else WR,
                         age=int(r["year"])-int(r["built"]) if r["built"] else "",
                         length=r["length_m"], spans=r["spans"], label=r["defect"],
                         source="Inventory" if dev else "Western",
                         page=r["inspection_page"], note=r["finding"]))
    for r in read("portable_additions.csv") + read("portable_cases.csv"):
        if r["region"] not in ("Mumbai", "Vadodara"):
            continue
        rows.append(dict(bridge=r["bridge"], cohort=WR, age=int(r["year"])-int(r["built"]),
                         length=r["metres"], spans=r["spans"], label=r["label"],
                         source="Western", page=r.get("page", "92"), note=r["finding"]))
    assert len({r["bridge"].casefold() for r in rows}) == len(rows)
    for r in rows:
        r.update(age=int(r["age"]) if r["age"] else None, length=float(r["length"]),
                 spans=int(r["spans"]) if r["spans"] else None, label=int(r["label"]),
                 url=URLS[r["source"]] + "#page=" + str(r["page"]))
        assert r["length"] > 0 and r["label"] in (0, 1)
    return rows


def metrics(rows, baseline):
    y = np.array([r["label"] for r in rows])
    p = np.array([r["probability"] for r in rows])
    return dict(n=len(rows), positives=int(y.sum()), mean=float(p.mean()),
                brier=float(np.mean((p-y)**2)), constant=float(np.mean((baseline-y)**2)),
                fp=int(((p >= .5) & (y == 0)).sum()), fn=int(((p < .5) & (y == 1)).sum()))


def study(rows, train, defect):
    fit = [r for r in rows if r["cohort"] == train]
    test = [dict(r) for r in rows if r["cohort"] != train]
    assert not {r["bridge"] for r in fit} & {r["bridge"] for r in test}

    def inputs(group):
        return np.array([[r["age"] or np.nan, math.log(r["length"] / (r["spans"] if defect else 1))]
                         for r in group])

    # Fixed regularization, observed prevalence, no threshold or feature search.
    x, y = inputs(fit), np.array([r["label"] for r in fit])
    baseline = float(y.mean())
    pipe = make_pipeline(SimpleImputer(strategy="median"), StandardScaler(),
                         LogisticRegression(C=.25, random_state=42)).fit(x, y)
    bounds = np.array([np.nanmin(x, axis=0), np.nanmax(x, axis=0)])
    xt = inputs(test)
    for r, v, p in zip(test, xt, pipe.predict_proba(xt)[:, 1]):
        r.update(probability=float(p), outside=bool(((v < bounds[0]) | (v > bounds[1])).any()))
    cohorts = {c: metrics([r for r in test if r["cohort"] == c], baseline)
               for c in sorted({r["cohort"] for r in test})}
    return dict(train=fit, test=test, baseline=baseline, results=metrics(test, baseline),
                cohorts=cohorts, median=float(pipe[0].statistics_[0]), bounds=bounds.tolist(),
                mean=pipe[1].mean_.tolist(), scale=pipe[1].scale_.tolist(),
                weights=pipe[2].coef_[0].tolist(), intercept=float(pipe[2].intercept_[0]))


def build():
    rows = records()
    ne = [r for r in rows if r["source"] == "NE"]
    return dict(defect=study([r for r in rows if r["source"] != "NE"], DEV, True),
                deterioration=study(ne, "NH51", False), reverse=study(ne, "NH54", False))


if __name__ == "__main__":
    result = build()
    for k, v in result.items():
        print(k, len(v["train"]), v["results"], v["cohorts"])
    (ROOT / "src/lib/inspectionAudit.json").write_text(
        json.dumps(result, indent=2, allow_nan=False)+"\n", encoding="utf8")
