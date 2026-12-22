"""Independent checks on Indian field reports. Run after train_upgrade.py."""
import json
import math
import numpy as np

if __package__:
    from .train_upgrade import photo, girder, DATA, LIB, fit, metrics
else:
    from train_upgrade import photo, girder, DATA, LIB, fit, metrics


def visual():
    rows, choices = photo()
    train = np.array([r["cohort"] == "train" for r in rows])
    sites = np.array([r["bridge"] for r in rows])[train]
    x = choices["transfer"][train]
    x /= np.linalg.norm(x, axis=1, keepdims=True)
    # A one-class similarity check. The fifth percentile is fixed using only
    # damaged training groups and excluding all views of the query bridge.
    similarity = x @ x.T
    similarity[sites[:,None] == sites] = -1
    cutoff = float(np.quantile(similarity.max(axis=1),.05))
    with np.load(DATA/"delhi_eval.npz") as d:
        z, ids = d["vectors"], d["captions"]
    model = json.loads((LIB/"upgradeStudy.json").read_text())["photo"]
    assert model["kind"] == "transfer"
    calls = (z @ model["weights"] + model["intercept"]) >= math.log(model["threshold"]/(1-model["threshold"]))
    cases = []
    for name, score, call in zip(ids,(z @ x.T).max(axis=1),calls):
        label = "loss" if name=="1" else "crack" if name in ("2","3","4") else "no visible distress"
        cases.append(dict(photo=name, label=label, forced="crack" if call else "loss",
                          similarity=float(score), accepted=bool(score>=cutoff)))
    return dict(cutoff=cutoff, cases=cases)


# JICA 12309035_01 Tables 7.3-21 and 8.3-11. Age proxy uses report year.
# Keep ambiguous descriptions out of binary evaluation. Include them in the audit.
# IRC Paper 673, old NH48 road bridge, separate from the railway bridges.
CHECKS = [
    ("Tuirial",1989,71,3,0), ("Mat",1992,98,3,0), ("Kawlchaw",2000,285,4,0),
    ("Ganol",2002,98.9,4,0), ("Rongkhon North",2003,37,1,0),
    ("Rongkhon South",2003,17.1,1,0), ("Varsova NH48",1970,554.72,8,1),
    ("Rongnabak",1990,25.8,1,None), ("Mason",1993,25.3,1,None),
]


def inventory():
    rows, choices = girder()
    base = choices["ageSpan"]
    train = np.array([i for i,r in enumerate(rows) if r["cohort"]=="train"])
    # Vadodara pages 97-100. Count paired carriageways once per site.
    extra = [[4,math.log(85/2)], [8,math.log(35.08)]]
    y = np.array([r["target"] for r in rows]+[1,1])
    sites = np.array([r["bridge"].split(" LHS")[0].split(" RHS")[0] for r in rows]+["LC5","LC2"])
    x = np.vstack([base,extra])
    n = len(rows)
    reports = {}
    for version,idx in [("previous",train),("expanded",np.r_[train,n,n+1])]:
        # Freeze the production C and cutoff rather than selecting on new reports.
        median = float(np.nanmedian(x[idx,0]))
        filled = np.where(np.isnan(x[idx]),median,x[idx])
        w = np.array([1/np.sum(sites[idx]==s) for s in sites[idx]])
        mean = np.average(filled,axis=0,weights=w)
        scale = np.sqrt(np.average((filled-mean)**2,axis=0,weights=w))
        _,lr,_ = fit(x,y,sites,"ageSpan",1,idx,np.arange(n),False)
        beta = lr.coef_[0]/scale
        intercept = float(lr.intercept_[0]-beta@mean)

        def predict(age,span):
            return 1/(1+math.exp(-intercept-beta[0]*age-beta[1]*math.log(span)))

        cases = []
        for name,built,length,spans,target in CHECKS:
            year = 2016 if name=="Varsova NH48" else 2018
            cases.append(dict(bridge=name, target=target, age=year-built, meanSpan=length/spans,
                              score=predict(year-built,length/spans),
                              earlier=predict(year-built-3,length/spans)))
        groups = {}
        for group in ["geographic","external","new"]:
            pairs = [(c["target"],c["score"]) for c in cases if c["target"] is not None] if group=="new" else [
                (r["target"],predict(r["year"]-r["built"],r["length_m"]/r["spans"]))
                for r in rows if r["cohort"]==group]
            a,b = np.array(pairs).T
            groups[group] = metrics(a.astype(int),b>=.5,int(np.bincount(y[idx]).argmax()))
        reports[version] = dict(count=len(idx), weights=beta.tolist(), intercept=intercept,
                                median=median, results=groups, cases=cases)
    return reports


if __name__ == "__main__":
    result = dict(visual=visual(), inventory=inventory())
    (LIB/"fieldChecks.json").write_text(json.dumps(result,indent=2,allow_nan=False)+"\n")
