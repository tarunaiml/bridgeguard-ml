"""Independent from the eight-channel selector. Reproduce with python ml/train_portable.py."""
import csv
import json
import math
import numpy as np
import pandas as pd
from sklearn.model_selection import LeaveOneGroupOut
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import balanced_accuracy_score, confusion_matrix
from sklearn.pipeline import make_pipeline
from sklearn.linear_model import LogisticRegression
from sklearn.tree import DecisionTreeClassifier
from sklearn.svm import SVC
from sklearn.ensemble import RandomForestClassifier
from sklearn.base import clone
from build_passage_selector import ML, LIB, export
from features import CORE_CHANNELS
from train_girder import read_data
from field_checks import CHECKS


def metrics(y, calls):
    tn, fp, fn, tp = confusion_matrix(y, calls, labels=[0, 1]).ravel().tolist()
    return dict(n=len(y), correct=tn+tp, tn=tn, fp=fp, fn=fn, tp=tp,
                balanced=balanced_accuracy_score(y, calls) if len(set(y))==2 else None)


def fit(x, y, splits):
    models = {
        "Logistic regression": LogisticRegression(class_weight="balanced",random_state=42),
        "Decision tree": DecisionTreeClassifier(max_depth=3,min_samples_leaf=2,class_weight="balanced",random_state=42),
        "Random forest": RandomForestClassifier(n_estimators=64,max_depth=4,min_samples_leaf=2,class_weight="balanced",random_state=42),
        "Linear SVM": SVC(kernel="linear",class_weight="balanced",random_state=42),
    }
    scores = {}
    for name, model in models.items():
        pipeline = make_pipeline(StandardScaler(), model)
        labels, calls = [], []
        for a, b in splits:
            assert not set(a)&set(b) and len(set(y[a]))==2
            labels.extend(y[b])
            calls.extend(clone(pipeline).fit(x[a], y[a]).predict(x[b]))
        scores[name] = float(balanced_accuracy_score(labels,calls))
    best = max(scores,key=scores.get)
    pipeline = make_pipeline(StandardScaler(),models[best]).fit(x,y)
    scaler, model = pipeline.steps[0][1], pipeline.steps[1][1]
    return pipeline,dict(name=best,cv=scores,mean=scaler.mean_.tolist(),scale=scaler.scale_.tolist(),
                         low=x.min(0).tolist(),high=x.max(0).tolist(),model=export(model),
                         majority=int(y.mean()>.5),train=len(y))


def evaluate(model, artifact, x, rows):
    predictions=model.predict(x).tolist()
    for row,pred in zip(rows,predictions):
        row["prediction"]=pred
    y=[r["label"] for r in rows]
    return dict(rows=rows,metrics=metrics(y,predictions),
                baseline=metrics(y,[artifact["majority"]]*len(rows)))


def geometry():
    traffic={r["bridge"]:r for r in csv.DictReader((ML/"data/portable_traffic.csv").open())}
    catalog=json.loads((LIB/"passageScenarios.json").read_text())
    development, audit, survey, regional = [], [], [], []
    for r in read_data():
        if not r["built"]:
            continue
        row=dict(bridge=r["bridge"],region=r["region"],age=r["year"]-r["built"],
                 metres=r["length_m"],spans=r["spans"],label=r["defect"],year=r["year"],
                 page=r["inspection_page"],finding=r["finding"])
        if row["bridge"] in traffic:
            t=traffic[row["bridge"]]
            count=int(t["vehicles"])
            level="Light" if count<10000 else "Moderate" if count<25000 else "Heavy"
            matches=[s["scenario_id"] for s in catalog if s["traffic_level"]==level
                     and s["bridge_type"]==t["form"] and s["environmental_condition"]==t["exposure"]]
            row.update(t,level=level,scenario=matches[0] if matches else "")
            audit.append(row)
        elif row["year"]==2016:
            survey.append(row)
        else:
            development.append(row)
    for name,built,length,spans,label in CHECKS:
        if label is not None:
            year=2016 if name=="Varsova NH48" else 2018
            regional.append(dict(bridge=name,age=year-built,metres=length,spans=spans,year=year,label=label))
    def inputs(rows):
        return np.array([[r["age"],math.log(r["metres"]/r["spans"]),math.log(r["spans"])] for r in rows])
    x=inputs(development)
    y=np.array([r["label"] for r in development])
    groups=[r["region"] for r in development]
    splits=list(LeaveOneGroupOut().split(x,y,groups))
    model,artifact=fit(x,y,splits)
    artifact["sites"]=[r["bridge"] for r in development]
    assert len(audit)==8 and len(set(artifact["sites"]) & {r["bridge"] for r in audit+survey+regional})==0
    for key,rows in [("traffic",audit),("survey",survey),("regional",regional)]:
        artifact[key]=evaluate(model,artifact,inputs(rows),rows)
    return artifact


def vibration():
    df=pd.read_excel(next((ML/"data").glob("*Ponneri*/*.XLSX")))
    df.columns=df.columns.str.strip()
    # Drop the initial partial second and trailing incomplete samples.
    groups=[(int(t),block) for t,block in df.groupby(np.floor(df["Time (s)"])) if len(block)==600]
    assert [t for t,_ in groups]==list(range(1,53))
    def features(axis):
        windows=np.stack([block[axis].values for _,block in groups])
        ac=windows-windows.mean(1,keepdims=True)
        rms=np.sqrt(np.mean(ac**2,axis=1))
        peak=np.max(np.abs(ac),axis=1)
        baseline=float(np.median(rms[:20]))
        return [dict(axis=axis,second=t,rms=float(a),peak=float(b),ambient=baseline,label=int(27<=t<38))
                for (t,_),a,b in zip(groups,rms,peak)]
    def inputs(rows):
        return np.array([[math.log(r["rms"]/r["ambient"]),math.log(r["peak"]/r["rms"])] for r in rows])
    rows=[r for axis in CORE_CHANNELS[:6] for r in features(axis) if r["second"]<=32]
    y=np.array([r["label"] for r in rows])
    times=np.array([r["second"] for r in rows])
    splits=[]
    for t in (21,23,25):
        test=np.isin(times,[t,t+1,t+6,t+7])
        splits.append((np.where(~test)[0],np.where(test)[0]))
    model,artifact=fit(inputs(rows),y,splits)
    artifact["axes"]=CORE_CHANNELS[:6]
    for key,axis in zip(("yAxis","xAxis"),CORE_CHANNELS[6:]):
        test=[r for r in features(axis) if r["second"]>32]
        artifact[key]=evaluate(model,artifact,inputs(test),test)
    return artifact


if __name__=="__main__":
    results=dict(geometry=geometry(),vibration=vibration())
    for k,info in results.items():
        print(k,info["name"],info["cv"])
        for key,data in info.items():
            if isinstance(data,dict) and "metrics" in data:
                print(key,data["metrics"],data["baseline"])
    (LIB/"portableStudy.json").write_text(json.dumps(results,allow_nan=False,indent=2)+"\n")
