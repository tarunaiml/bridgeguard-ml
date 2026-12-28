"""Research-only updates to the locked d36f314 inspection study."""
import json
import math
from collections import Counter

import numpy as np
from scipy.optimize import minimize
from scipy.special import expit
from sklearn.base import clone
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import LeaveOneGroupOut
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from train_inspections import ROOT, URLS, build, metrics, read

SCHEME = {r["bridge"]: int(r["prestressed"]) for r in read("design.csv")}
SLABS = {"Dapu", "Jongme", "Deran", "Jintal", "Debok", "Zobawk",
         "NH51 km 141+928", "NH51 km 140+690"}
STEEL = {"Nand Nagri", "Delise ROB", "Bilaspur 46", "Kiul 136", "Katihar Mangal Bazar",
         "Mahi 65", "Ferere ROB", "Balasis ROB", "Mahalaxmi ROB", "Tilak ROB (Western section)"}
SCHEME.update({"Thamirabarani": 0, "LC 5/A": 1, "LC 2/X": 1, "Rudramata": 1, "Palarivattom": 0})


def group(name):
    for family in ("Mandvi", "Rongkhon", "Vasai Creek"):
        if name.startswith(family):
            return family
    return name


def form(name, defect):
    if not defect:
        return "Slab" if name in SLABS else "Girder"
    if name in STEEL:
        return "Steel"
    return "Prestressed" if SCHEME[name] else "Reinforced"


def extra(key):
    if key == "deterioration":
        return []  # reserve the extra NH51 row only when testing NH51
    if key == "reverse":
        return [dict(bridge="NH51 km 140+690", cohort="Additional NH51", age=None,
                     length=6., spans=1, label=1, page="279", source="NE",
                     url=URLS["NE"]+"#page=279", note="Deteriorated slab crossing. Age missing.")]
    return [dict(bridge=r["bridge"], cohort="Additional cases", age=int(r["year"])-int(r["built"]),
                 length=float(r["metres"]), spans=int(r["spans"]), label=int(r["label"]),
                 page="", source="Cases", url=r["source"], note=r["finding"])
            for r in read("portable_cases.csv") if r["bridge"] in ("Rudramata", "Palarivattom")]


def matrix(rows, defect):
    x = []
    for r in rows:
        age = np.nan if r["age"] is None else math.log1p(r["age"])
        kind = r["structure"]
        if defect:
            x.append([age, math.log(r["length"]/r["spans"]), math.log(r["spans"]),
                      float(kind == "Steel"), float(kind == "Prestressed")])
        else:
            x.append([age, math.log(r["length"]), float(kind == "Slab")])
    return np.array(x)


def calibrate(score, y):
    # Penalize departures from identity. Constrain slope to preserve ranking.
    def objective(theta):
        a, b = theta
        z = a*score+b
        return np.sum(np.logaddexp(0, z)-y*z) + .5*((a-1)**2+b*b)
    opt = minimize(objective, [1., 0.], bounds=[(0, None), (None, None)])
    if not opt.success:
        raise ValueError(opt.message)
    return opt.x.tolist()


def train(key, previous):
    defect = key == "defect"
    fit, test = previous["train"], previous["test"]
    additional = extra(key)
    for r in fit+test+additional:
        r["structure"] = form(r["bridge"], defect)
        r["site"] = group(r["bridge"])
    groups = np.array([r["site"] for r in fit])
    if not set(groups).isdisjoint(r["site"] for r in test+additional):
        raise ValueError("Bridge site shared across training and evaluation")
    x = matrix(fit, defect)
    y = np.array([r["label"] for r in fit])
    pipe = make_pipeline(SimpleImputer(strategy="median"), StandardScaler(),
                         LogisticRegression(C=.25, random_state=42))
    scores = np.full(len(y), np.nan)
    for a,b in LeaveOneGroupOut().split(x, y, groups):
        assert not set(groups[a]) & set(groups[b])
        scores[b] = clone(pipe).fit(x[a],y[a]).decision_function(x[b])
    assert np.isfinite(scores).all()
    slope, bias = calibrate(scores, y)
    for r,z in zip(fit,scores):
        r["outOfFoldLogit"] = float(z)
    pipe.fit(x,y)
    bounds = np.array([np.nanmin(x,axis=0),np.nanmax(x,axis=0)])
    xt = matrix(test+additional, defect)
    for r,v,z in zip(test+additional,xt,pipe.decision_function(xt)):
        r["previous"] = r.get("probability")
        r.update(raw=float(expit(z)), probability=float(expit(slope*z+bias)),
                 outside=bool(((v < bounds[0]) | (v > bounds[1])).any()))
    base = previous["baseline"]
    return dict(train=fit,test=test,additional=additional,sites=len(set(groups)),
                results=metrics(test,base), original=previous["results"],
                raw=metrics([dict(r,probability=r["raw"]) for r in test],base),
                baseline=base, mean=pipe[1].mean_.tolist(),scale=pipe[1].scale_.tolist(),
                weights=pipe[2].coef_[0].tolist(),intercept=float(pipe[2].intercept_[0]),
                counts=dict(Counter(r["structure"] for r in fit)), bounds=bounds.tolist(),
                imputedLogAge=float(pipe[0].statistics_[0]),slope=slope,bias=bias)


def reports():
    return {key: train(key, previous) for key,previous in build().items()}


if __name__ == "__main__":
    studies = reports()
    history = read("inspection_history.csv")
    assert all(len(r) == 5 and r["url"].startswith("https://") for r in history)
    (ROOT/"src/lib/inspectionHistory.json").write_text(
        json.dumps(history, indent=2)+"\n",encoding="utf8")
    for k,m in studies.items():
        print(k, m["counts"], m["slope"], m["bias"], m["results"], "raw",m["raw"]["brier"])
        print([(r["bridge"],r["probability"]) for r in m["additional"]])
    (ROOT/"src/lib/inspectionCalibration.json").write_text(
        json.dumps(studies, indent=2, allow_nan=False)+"\n",encoding="utf8")
