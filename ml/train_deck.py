"""Predict the inspector's crack descriptor. No failure or safety outcomes."""
import csv
import json
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix, balanced_accuracy_score, roc_auc_score
from sklearn.model_selection import LeaveOneGroupOut
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT/"ml/data/deck_tests.csv"
REPORT = ROOT/"src/lib/deckStudy.json"


def read():
    with SOURCE.open(encoding="utf8") as f:
        return list(csv.DictReader(f))


def fit(x,y):
    return make_pipeline(StandardScaler(),LogisticRegression(C=1,class_weight="balanced",
                                                             random_state=42)).fit(x,y)


def metrics(y, scores, baseline):
    tn,fp,fn,tp = confusion_matrix(y,scores>=.5,labels=[0,1]).ravel().tolist()
    return dict(n=len(y),tp=tp,fp=fp,tn=tn,fn=fn,correct=tp+tn,
                baseline=int((y==baseline).sum()),
                balanced=float(balanced_accuracy_score(y,scores>=.5)),
                auc=float(roc_auc_score(y,scores)))


def study(records):
    rows = [dict(r) for r in records]
    allowed = {"Delhi":{"none","minor","major"},"Tamil Nadu":{"wide","hairline"}}
    seen = set()
    for r in rows:
        if not r["inspection"].strip() or r["finding"] not in allowed.get(r["site"],set()):
            raise ValueError("Unsupported finding or site")
        for key in ["velocity_refs","rebound_refs"]:
            if not r[key].strip():
                raise ValueError("Missing instrument reference")
            for link in r[key].split():
                ref = (r["site"],key,link)
                if ref in seen:
                    raise ValueError("Repeated measurement")
                seen.add(ref)
        r["velocity"], r["rebound"] = float(r["velocity"]),float(r["rebound"])
        r["target"] = int(r["finding"] in ("wide","major"))
    if len({(r["site"],r["unit"]) for r in rows})!=len(rows):
        raise ValueError("Repeated panel or span")
    x = np.array([[r["velocity"],r["rebound"]] for r in rows])
    if not np.isfinite(x).all() or (x<=0).any():
        raise ValueError("Invalid measurement")
    y = np.array([r["target"] for r in rows])
    train = np.array([r["site"]=="Delhi" for r in rows])
    groups = np.array([r["unit"].split()[0] for r in rows])[train]
    model = fit(x[train],y[train])
    weights = model[1].coef_[0]/model[0].scale_
    intercept = float(model[1].intercept_[0]-weights@model[0].mean_)
    scores = model.predict_proba(x)[:,1]
    # Only publish out-of-fold scores for Delhi. Tamil Nadu always uses the full Delhi fit.
    cv = np.empty(train.sum())
    for a,b in LeaveOneGroupOut().split(x[train],y[train],groups):
        cv[b] = fit(x[train][a],y[train][a]).predict_proba(x[train][b])[:,1]
    scores[train] = cv
    for r,s in zip(rows,scores):
        r["score"]=float(s)
    majority = int(np.bincount(y[train]).argmax())
    return dict(model=dict(weights=weights.tolist(),intercept=intercept,threshold=.5),
                trainingSpans=len(set(groups)),development=metrics(y[train],cv,majority),
                external=metrics(y[~train],scores[~train],majority),records=rows)


if __name__=="__main__":
    result = study(read())
    REPORT.write_text(json.dumps(result,indent=2,allow_nan=False)+"\n",encoding="utf8")
    print({k:v for k,v in result.items() if k!="records"})
