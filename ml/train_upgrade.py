"""Retrospective model comparison. Train independently for the two endpoints."""
import csv
import json

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import LeaveOneGroupOut
from sklearn.preprocessing import StandardScaler

if __package__:
    from .train_girder import ROOT, read_data, split, features, metrics
else:
    from train_girder import ROOT, read_data, split, features, metrics

DATA = ROOT/"ml/data"
LIB = ROOT/"src/lib"


def photo():
    with (DATA/"photo_groups.csv").open() as f:
        rows = list(csv.DictReader(f))
    regions = {r["bridge"]:r["region"] for r in read_data()}
    regions.update({"NH34 flyovers":"West Bengal","Vasai Creek":"Mumbai","Thamirabarani":"Tamil Nadu"})
    for r in rows:
        r["region"] = regions[r["bridge"]]
        r["page"] = int(r["page"])
        r["target"] = int(r.pop("crack"))
        r["cohort"] = "photo" if r["region"] in ("Uttar Pradesh","Himachal Pradesh") else "train"
    with np.load(DATA/"photo_features.npz") as z:
        deep = z["deep"].astype(float)
        raw = z["texture"]
    if len(rows) != len(deep):
        raise ValueError("Feature alignment")
    return rows, {"transfer":deep, "texture":raw, "combined":np.c_[raw,deep]}


def girder():
    rows = read_data()
    # Inventory pages in girder_inventory.csv. Mixed forms can have multiple flags.
    with (DATA/"design.csv").open() as f:
        design = {r["bridge"]:r for r in csv.DictReader(f)}
    for r in rows:
        r.update(cohort=split(r), target=r["defect"], page=r["inspection_page"])
    # CRRI p12, 16, 47. One site, age missing, both webs cracked.
    for side, page in [("LHS",16),("RHS",47)]:
        rows.append(dict(bridge="Thamirabarani "+side,region="Tamil Nadu",page=page,
                         built=None,length_m=396,spans=15,cohort="train",target=1))
    basic = np.array([features(r) for r in rows])
    form = np.array([[int(design[r["bridge"]][k]) for k in ["prestressed","box","gerber"]]
                     for r in rows])
    count = np.log([r["spans"] for r in rows])
    return rows, {"form":np.c_[basic,form],"geometry":np.c_[basic,form,count],
                  "structure":np.c_[basic[:,1],form,count],"ageSpan":basic}


def fit(x, y, sites, kind, c, train, test, photos):
    a, b = x[train].copy(), x[test].copy()
    width = {"transfer":0,"combined":6}.get(kind,x.shape[1])
    w = np.array([1/np.sum(sites[train]==s) for s in sites[train]])
    w /= w.mean()
    if width:
        median = np.nanmedian(a[:, :width],axis=0)
        for v in (a,b):
            v[:,:width] = np.where(np.isnan(v[:,:width]),median,v[:,:width])
        scaler = StandardScaler().fit(a[:,:width],sample_weight=w)
        for v in (a,b):
            v[:,:width] = scaler.transform(v[:,:width])
            if kind == "combined":
                v[:,:width] /= np.sqrt(6)
    if kind.startswith("kernel"):
        from sklearn.metrics.pairwise import rbf_kernel
        b = rbf_kernel(b,a)
        a = rbf_kernel(a,a)
    if kind.startswith("tree"):
        from sklearn.ensemble import ExtraTreesClassifier
        model = ExtraTreesClassifier(n_estimators=128,min_samples_leaf=int(c),
                                     random_state=42,class_weight="balanced")
        model.fit(a,y[train],sample_weight=w)
        votes = np.array([t.predict_proba(b)[:,1] for t in model.estimators_]).T
        from types import SimpleNamespace
        return votes.mean(axis=1), SimpleNamespace(coef_=[np.ones(128)/128],intercept_=[0]), votes
    model = LogisticRegression(C=c, class_weight=None if photos else "balanced",max_iter=1000)
    model.fit(a,y[train],sample_weight=w)
    return model.predict_proba(b)[:,1], model, b


def evaluate(photos):
    rows, choices = photo() if photos else girder()
    if not photos:
        choices.update({prefix+k:v for k,v in list(choices.items()) for prefix in ("kernel","tree")})
    y = np.array([r["target"] for r in rows])
    regions = np.array([r["region"] for r in rows])
    sites = np.array([r["bridge"].split(" LHS")[0].split(" RHS")[0] for r in rows])
    cohort = np.array([r["cohort"] for r in rows])
    train = np.flatnonzero(cohort=="train")
    test = np.flatnonzero(cohort!="train")
    if set(sites[test]) & set(sites[train]) or set(regions[test]) & set(regions[train]):
        raise ValueError("Overlapping splits")
    majority = int(np.bincount(y[train]).argmax())
    candidates = []
    for kind,x in choices.items():
        for c in ([1,2,3] if kind.startswith("tree") else [1,10,100] if kind in ("transfer","combined") else [.1,1,10]):
            oof = np.zeros(len(train))
            for a,b in LeaveOneGroupOut().split(train,groups=regions[train]):
                oof[b] = fit(x,y,sites,kind,c,train[a],train[b],photos)[0]
            for threshold in [.5,.55,.6,.65]:
                m = metrics(y[train],oof>=threshold,majority)
                candidates.append(((m["balanced"],-m["fp"],m["correct"]),kind,c,threshold,m))
    _,kind,c,threshold,cv = max(candidates,key=lambda r:r[0])
    scores,model,inputs = fit(choices[kind],y,sites,kind,c,train,test,photos)
    result = {}
    old = json.loads((LIB/("photoStudy.json" if photos else "girderStudy.json")).read_text(encoding="utf8"))
    for group in sorted(set(cohort[test])):
        mask = cohort[test]==group
        previous = old["result"] if photos else old["results"][group]
        result[group] = dict(previous=previous,current=metrics(y[test][mask],scores[mask]>=threshold,majority))
    records = [dict(bridge=rows[i]["bridge"],page=rows[i]["page"],target=int(y[i]),
                    cohort=cohort[i],score=float(s),inputs=v.tolist()) for i,s,v in zip(test,scores,inputs)]
    return dict(link="identity" if kind.startswith("tree") else "logistic",kind=kind,c=c,threshold=threshold,development=cv,majority=majority,
                weights=model.coef_[0].tolist(),intercept=float(model.intercept_[0]),
                results=result,records=records)


if __name__ == "__main__":
    report = {"photo":evaluate(True),"girder":evaluate(False)}
    for k,r in report.items():
        print(k,r["kind"],r["threshold"],r["results"])
    (LIB/"upgradeStudy.json").write_text(json.dumps(report,separators=(",",":"),allow_nan=False),encoding="utf8")
