"""State-disjoint retrospective NDT comparisons. Run from the repository root."""
import json
import math
import numpy as np
from scipy.special import expit
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import LeaveOneGroupOut
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from train_inspections import ROOT, JICA, URLS, read
from calibrate_inspections import reports

FIELDS = ("age", "logMeanSpan", "cover", "strength", "repairDocumented")
SETS = {"work": [4], "geometry": [0, 1], "history": [0, 1, 4], "tests": [0, 1, 2, 3], "combined": list(range(5))}


def inputs():
    ratings = {r["bridge"]: r for r in read("bridge_ratings.csv")}
    inventory = {r["bridge"]: r for r in read("girder_inventory.csv")}
    rows = []
    for row in read("inspection_materials.csv"):
        name = row["bridge"]
        a, b = ratings[name], inventory[name]
        estimates = [float(x) for x in row.pop("mpa").split()]
        cover = [float(x) for x in a["cover"].split()]
        row.update(region=a["region"], age=int(b["year"])-int(b["built"]),
                   logMeanSpan=math.log(float(b["length_m"])/int(b["spans"])),
                   length=float(b["length_m"]), spans=int(b["spans"]),
                   cover=float(np.median(cover)), readings=estimates,
                   strength=float(np.median(estimates)) if estimates else None,
                   repairDocumented=int(row.pop("previous")), defect=int(b["defect"]),
                   serious=int(a["rating"]=="very serious"),
                   survey=JICA+"12150892_01.pdf#page="+row["page"],
                   hammer=JICA+"12150892_03.pdf#page="+a["hammer_pages"].split("-")[0] if estimates else "",
                   radar=JICA+"12150892_03.pdf#page="+a["radar_pages"].split("-")[0],
                   visual=JICA+"12150892_02.pdf#page="+b["inspection_page"],
                   rating=JICA+"12150892_02.pdf#page="+a["inspection"])
        rows.append(row)
    assert len({r["bridge"] for r in rows}) == len(rows) == 8
    return rows


def evaluate(rows, target):
    x = np.array([[r[k] for k in FIELDS] for r in rows],dtype=float)
    groups = np.array([r["region"] for r in rows])
    y = np.array([r[target] for r in rows])
    predictions = {k: np.full(len(rows), np.nan) for k in ["constant", *SETS]}
    for tr, te in LeaveOneGroupOut().split(x, y, groups):
        assert set(groups[tr]).isdisjoint(groups[te]) and len(set(y[tr])) == 2
        predictions["constant"][te] = y[tr].mean()
        for name,cols in SETS.items():
            model = make_pipeline(SimpleImputer(strategy="median"), StandardScaler(),
                                  LogisticRegression(C=.25, random_state=42))
            model.fit(x[tr][:,cols], y[tr])
            predictions[name][te] = model.predict_proba(x[te][:,cols])[:,1]
    for k,p in predictions.items():
        assert np.isfinite(p).all()
    # Refit after evaluation for research-only input comparisons.
    final = make_pipeline(SimpleImputer(strategy="median"), StandardScaler(),
                          LogisticRegression(C=.25, random_state=42)).fit(x,y)
    params = dict(weights=final[2].coef_[0].tolist(), bias=float(final[2].intercept_[0]),
                  mean=final[1].mean_.tolist(), scale=final[1].scale_.tolist(),
                  low=np.nanmin(x,0).tolist(), high=np.nanmax(x,0).tolist(),
                  fitted=final.predict_proba(x)[:,1].tolist())
    return dict(params=params,scores={k:float(np.mean((p-y)**2)) for k,p in predictions.items()},
                rate=float(y.mean()), mean=float(predictions["combined"].mean()),
                predictions=[{k:float(p[i]) for k,p in predictions.items()} for i in range(len(rows))])


def build():
    rows = inputs()
    sensitivity = [dict(r,defect=1) if r["bridge"]=="Valapattanam" else r for r in rows]
    # Technical case report, not part of any primary training or calibration set.
    # Opening 1972 to assessment 2022 and overall length. Do not treat range endpoints as tests.
    challenge = {}
    for key,m in reports().items():
        defect = key == "defect"
        x = np.array([math.log1p(50),math.log(425.44/11),math.log(11),0,1] if defect
                     else [math.log1p(50),math.log(425.44),0])
        logit = ((x-m["mean"])/m["scale"]) @ m["weights"] + m["intercept"]
        challenge[key] = dict(probability=float(expit(logit*m["slope"]+m["bias"])),
                              outside=bool(((x<m["bounds"][0])|(x>m["bounds"][1])).any()))
    field = read("component_measurements.csv")
    sources = {**URLS,"Bengal":"https://www.academia.edu/128772192/STRUCTURAL_RETROFITTING_OF_A_DILAPIDATED_BRIDGE_ON_NATIONAL_HIGHWAY_14_OVER_RIVER_KANGSABATI_IN_THE_DISTRICT_OF_PASCHIM_MEDINIPUR_WEST_BENGAL"}
    for record in field:
        record["url"]=sources[record["source"]]+("#page="+record["page"] if record["source"]!="Bengal" else "")
    return dict(field=field, rows=rows, defect=evaluate(rows,"defect"), serious=evaluate(rows,"serious"),
                sensitivity=evaluate(sensitivity,"defect"), challenge=challenge)


if __name__=="__main__":
    data=build()
    for k in ("defect","serious","sensitivity"):
        print(k,data[k]["scores"],data[k]["mean"],data[k]["rate"])
    print(data["challenge"])
    (ROOT/"src/lib/materialStudy.json").write_text(json.dumps(data,indent=2,allow_nan=False)+"\n",encoding="utf8")
