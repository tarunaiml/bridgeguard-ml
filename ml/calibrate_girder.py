"""Reproduce the add-on calibrator without changing any frozen fits."""
import json
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import LeaveOneGroupOut
from train_upgrade import girder, fit, LIB

def calibrate():
    rows, features = girder()
    x = features["ageSpan"]
    y = np.array([r["target"] for r in rows])
    sites = np.array([r["bridge"].split(" LHS")[0].split(" RHS")[0] for r in rows])
    train = np.array([i for i,r in enumerate(rows) if r["cohort"]=="train"])
    frozen = json.loads((LIB/"fieldChecks.json").read_text())["inventory"]["previous"]
    assert len(train)==frozen["count"]
    groups = sites[train]
    weights = np.array([1 / sum(groups==s) for s in groups])
    logits = np.zeros((len(train),1))
    for a,b in LeaveOneGroupOut().split(x[train], y[train], groups):
        assert not set(groups[a]) & set(groups[b])
        p,_,_ = fit(x,y,sites,"ageSpan",1,train[a],train[b],False)
        logits[b,0] = np.log(p/(1-p))
    model = LogisticRegression(C=1).fit(logits,y[train],sample_weight=weights)
    def evaluate(p,labels):
        adjusted = model.predict_proba(np.log(p/(1-p))[:,None])[:,1]
        return dict(n=len(p),raw=float(np.mean((p-labels)**2)),
                    calibrated=float(np.mean((adjusted-labels)**2)))
    results = {}
    for cohort in ["geographic","external"]:
        idx = np.array([i for i,r in enumerate(rows) if r["cohort"]==cohort])
        p,_,_ = fit(x,y,sites,"ageSpan",1,train,idx,False)
        np.testing.assert_allclose(p,1/(1+np.exp(-x[idx]@frozen["weights"]-frozen["intercept"])))
        results[cohort] = evaluate(p,y[idx])
    cases = [c for c in frozen["cases"] if c["target"] is not None]
    results["additional"] = evaluate(np.array([c["score"] for c in cases]),np.array([c["target"] for c in cases]))
    return dict(sites=len(set(groups)),slope=float(model.coef_[0,0]),offset=float(model.intercept_[0]),results=results)

if __name__=="__main__":
    report=calibrate()
    print(report)
    (LIB/"girderCalibration.json").write_text(json.dumps(report,indent=2)+"\n")
