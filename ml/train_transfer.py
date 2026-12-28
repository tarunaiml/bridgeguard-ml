"""Rebuild the external transfer audit. No assessment labels enter model fitting."""
import json
import math
import numpy as np
from scipy.special import expit
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import LeaveOneGroupOut
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from train_inspections import ROOT, read
from calibrate_inspections import calibrate, matrix, extra, group, form

URLS = {
    "Nagaland": "https://www.nhidcl.com/sites/default/files/tenders/tendors/uploads/edcb1/2_2_Stage_4_Volume_II_Design%20Report%20Part%20II%20Bridge%20and%20Cross%20Drainage%20Structures.pdf",
    "IJSEA": "https://www.ijsea.com/archive/volume4/issue5/IJSEA04051015.pdf",
    "IIBE": "https://www.iibe.in/images/Magzine%20final.pdf"
}


def pooled(studies, omit=None):
    # Learn a separate fallback for missing construction dates. Never infer age from condition text.
    rows = studies["deterioration"]["train"] + studies["reverse"]["train"] + extra("reverse")
    if omit:
        rows = [r for r in rows if r["cohort"] != omit and not r["cohort"].endswith(" "+omit)]
    x = np.array([[math.log(r["length"]), int(form(r["bridge"], False) == "Slab")] for r in rows])
    y = np.array([r["label"] for r in rows])
    groups = [group(r["bridge"]) for r in rows]
    assert len(rows) == len(set(r["bridge"] for r in rows)) == (17 if not omit else 5 if omit=="NH51" else 12)
    model = make_pipeline(StandardScaler(), LogisticRegression(C=.25, random_state=42))
    oof = np.full(len(rows), np.nan)
    for tr, te in LeaveOneGroupOut().split(x, y, groups):
        oof[te] = model.fit(x[tr], y[tr]).decision_function(x[te])
    assert np.isfinite(oof).all()
    slope, bias = calibrate(oof, y)
    model.fit(x, y)
    return dict(weights=model[1].coef_[0].tolist(), intercept=float(model[1].intercept_[0]),
                mean=model[0].mean_.tolist(), scale=model[0].scale_.tolist(),
                bounds=[x.min(0).tolist(), x.max(0).tolist()], slope=slope, bias=bias,
                baseline=float(y.mean()), sites=sorted(set(groups)), n=len(rows))


def predict(model, key, row):
    x = matrix([dict(row, age=None)], key == "defect")[0]
    if key == "pooled":
        x = x[1:]
    else:
        x[0] = model["imputedLogAge"]
    z = ((x-model["mean"])/model["scale"]) @ model["weights"] + model["intercept"]
    return dict(p=float(expit(z*model["slope"]+model["bias"])),
                outside=bool(((x<model["bounds"][0]) | (x>model["bounds"][1])).any()))


def build():
    studies = json.loads((ROOT/"src/lib/inspectionCalibration.json").read_text())
    candidate = pooled(studies)
    corridors = {}
    for key, cohort in [("deterioration","NH54"), ("reverse","NH51")]:
        fold = pooled(studies, cohort)
        held = studies[key]["test"] + studies[key]["additional"]
        assert not set(fold["sites"]) & {group(r["bridge"]) for r in held}
        scores = [dict(bridge=r["bridge"], label=r["label"], previous=r["probability"],
                       missing=predict(studies[key],key,r)["p"],
                       **predict(fold,"pooled",r)) for r in held]
        corridors[cohort] = dict(scores=scores, **{k: float(np.mean([(r[k]-r["label"])**2 for r in scores]))
                                                   for k in ("previous","missing","p")})
    known = {group(r["bridge"]) for m in studies.values() for part in ("train","test","additional") for r in m[part]}
    models = dict(studies, pooled=candidate)
    results = []
    for r in read("external_screen.csv"):
        assert group(r["bridge"]) not in known
        r.update(length=float(r["length"]), spans=int(r["spans"]),
                 url=URLS[r["source"]]+"#page="+r["page"])
        scores = {k:predict(m,k,r) for k,m in models.items()}
        results.append(dict(**r, scores=scores))
    test = [r for r in results if r["source"]=="Nagaland"]
    assert len(set(r["bridge"] for r in test)) == len(test) == 6
    assert {r["condition"] for r in test} == {"good","poor"}
    y = np.array([int(r["condition"]=="poor") for r in test])
    stats = {}
    for k,m in models.items():
        p = np.array([r["scores"][k]["p"] for r in test])
        stats[k] = dict(brier=float(np.mean((p-y)**2)), baseline=float(np.mean((m["baseline"]-y)**2)),
                        mean=float(p.mean()), fp=int(sum((p>=.5)&(y==0))), fn=int(sum((p<.5)&(y==1))))
    pairs = read("retrofit_pairs.csv")
    for r in pairs:
        a,b = float(r["before"]),float(r["after"])
        r.update(before=a, after=b, change=100*(b/a-1), intervention="Strengthening",
                 url=URLS[r["source"]]+("#page=4" if r["source"]=="IJSEA" else "#page=19"))
    return dict(corridors=corridors, results=results, stats=stats, pairs=pairs, candidate=candidate, forecastValidated=False,
                evidenceOnly=True)


if __name__ == "__main__":
    data = build()
    print(data["stats"], data["results"][-1])
    (ROOT/"src/lib/transferAudit.json").write_text(json.dumps(data, indent=2, allow_nan=False)+"\n", encoding="utf8")
