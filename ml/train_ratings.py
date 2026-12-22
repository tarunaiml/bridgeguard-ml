"""Retrospective condition classification only. No future-outcome labels."""
import csv
import json
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score, confusion_matrix
from sklearn.model_selection import LeaveOneGroupOut
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]
REPORT = ROOT/"src/lib/conditionStudy.json"


def read(name):
    with (ROOT/"ml/data"/(name+"_ratings.csv")).open(encoding="utf8") as f:
        return list(csv.DictReader(f))


def values(r, key):
    a = np.array([float(v) for v in r[key].split()])
    if not len(a) or not np.isfinite(a).all() or min(a)<=0:
        raise ValueError("Invalid field reading")
    return a


def fit(x,y):
    return make_pipeline(StandardScaler(),LogisticRegression(C=1,class_weight="balanced",
                                                            random_state=42)).fit(x,y)


def metrics(y,pred,baseline,labels):
    return dict(n=len(y),correct=int(sum(y==pred)),baseline=int(sum(y==baseline)),
                balanced=float(balanced_accuracy_score(y,pred)),
                confusion=confusion_matrix(y,pred,labels=labels).tolist())


def bridges(rows):
    if len({r["bridge"].strip().casefold() for r in rows})!=len(rows):
        raise ValueError("Repeated bridge")
    if any(r["rating"] not in ("very serious","repair") or
           r["region"] not in ("Assam","Goa","Gujarat","Kerala") for r in rows):
        raise ValueError("Unknown assessment")
    x = np.array([[values(r,"cover").mean(),values(r,"hammer").mean() if r["hammer"] else np.nan]
                  for r in rows])
    y = np.array([int(r["rating"]=="very serious") for r in rows])
    train = np.array([r["region"] in ("Assam","Goa") for r in rows])
    median = float(np.nanmedian(x[train,1]))
    filled = np.where(np.isnan(x),median,x)
    model = fit(filled[train],y[train])
    beta = model[1].coef_[0]/model[0].scale_
    params = dict(weights=beta.tolist(),intercept=float(model[1].intercept_[0]-beta@model[0].mean_),
                  medianHammer=median)
    scores = model.predict_proba(filled[~train])[:,1]
    baseline = int(np.bincount(y[train]).argmax())
    results=metrics(y[~train],scores>=.5,baseline,[0,1])
    it=iter(scores)
    cases=[dict(**r,coverMean=float(v[0]),reboundMean=float(v[1]) if r["hammer"] else None,
                score=None if used else float(next(it))) for r,v,used in zip(rows,x,train)]
    for case in cases:
        case["range"]=None
        if case["score"] is not None and case["reboundMean"] is None:
            # Stress test only. The observed range is not a confidence interval.
            ends=[min(x[train,1]),max(x[train,1])]
            case["range"]=sorted(model.predict_proba([[case["coverMean"],v] for v in ends])[:,1].tolist())
    # Separate sensitivity analysis, one state out at a time. Impute in each fold.
    oof = np.zeros(len(y))
    groups = [r["region"] for r in rows]
    for a,b in LeaveOneGroupOut().split(x,y,groups):
        xx = np.where(np.isnan(x),np.nanmedian(x[a,1]),x)
        oof[b]=fit(xx[a],y[a]).predict_proba(xx[b])[:,1]
    return dict(model=params,results=results,records=cases,
                regionCV=metrics(y,oof>=.5,baseline,[0,1]),regionScores=oof.tolist())


def spans(rows):
    refs = [v for r in rows for v in r["refs"].split()]
    if len(set(refs))!=len(refs) or any(len(r["refs"].split())!=len(r["hammer"].split()) for r in rows):
        raise ValueError("Check field references")
    groups = np.array([r["span"] for r in rows])
    for g in set(groups):
        if sorted(r["side"] for r in rows if r["span"]==g)!=["L","R"]:
            raise ValueError("Paired sections required")
    x = np.array([[a.mean(),a.std()] for a in (values(r,"hammer") for r in rows)])
    y = np.array([int(r["rating"]) for r in rows])
    if set(y)!={1,2,3}:
        raise ValueError("Expected CRRI grades 1 through 3")
    scores=np.zeros((len(rows),3))
    # Each grade occurs ten times. Use a fixed middle grade for the constant comparator.
    baseline=np.full(len(rows),2,dtype=int)
    for a,b in LeaveOneGroupOut().split(x,y,groups):
        scores[b]=fit(x[a],y[a]).predict_proba(x[b])
    calls=scores.argmax(axis=1)+1
    cases=[dict(**r,mean=float(v[0]),spread=float(v[1]),predicted=int(c),scores=s.tolist())
           for r,v,c,s in zip(rows,x,calls,scores)]
    return dict(records=cases,results=metrics(y,calls,baseline,[1,2,3]),measurements=len(refs))


if __name__=="__main__":
    result=dict(bridges=bridges(read("bridge")),spans=spans(read("span")))
    REPORT.write_text(json.dumps(result,indent=2,allow_nan=False)+"\n",encoding="utf8")
    print(result["bridges"]["results"],result["bridges"]["regionCV"],result["spans"]["results"])
    print([(r["bridge"],r["score"]) for r in result["bridges"]["records"]])
