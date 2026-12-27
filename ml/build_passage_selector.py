"""Build frozen passage candidates and out-of-fold competence records for Next.js."""
from pathlib import Path
import json

import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.svm import SVC
from sklearn.tree import DecisionTreeClassifier

from features import extract_features_from_dataframe, normalize_features, compute_healthy_baseline

ROOT = Path(__file__).resolve().parents[1]
ML = ROOT / "ml"
LIB = ROOT / "src/lib"


def tree(t):
    # Compare float32 inputs just as sklearn's tree predictor does.
    return [[int(l), int(r), int(f), float(c), float(v[0, 1]/v.sum())]
            for l, r, f, c, v in zip(t.children_left, t.children_right,
                                     t.feature, t.threshold, t.value)]


def export(model):
    if hasattr(model, "coef_"):
        return dict(weights=model.coef_[0].tolist(), bias=float(model.intercept_[0]), trees=[])
    return dict(weights=[], bias=0, trees=[tree(m.tree_) for m in getattr(model, "estimators_", [model])])


def build():
    meta = json.loads((ML/"models/model_metadata.json").read_text())
    cols = meta["feature_names"]
    df = pd.read_excel(next((ML/"data").glob("*Ponneri*/*.XLSX")))
    frame, y, windows = extract_features_from_dataframe(df)
    np.testing.assert_array_equal(windows, np.arange(53))
    mean, std = compute_healthy_baseline(frame, windows <= 20, cols)
    x = normalize_features(frame, cols, mean, std).to_numpy()
    candidates = {
        "Logistic Regression": LogisticRegression(random_state=42),
        "Decision Tree": DecisionTreeClassifier(max_depth=5, min_samples_split=2, random_state=42),
        "Random Forest": RandomForestClassifier(n_estimators=100, max_depth=5, random_state=42),
        "Support Vector Machine": SVC(kernel="linear", random_state=42),
    }
    assert list(candidates) == list(meta["validation"])
    train = windows <= 32
    models = [c.fit(x[train], y[train]) for c in candidates.values()]
    validation = []
    for start in (21, 23, 25):
        valid = np.isin(windows, [start, start+1, start+6, start+7])
        fit = train & ~valid
        calls = np.array([clone(m).fit(x[fit], y[fit]).predict(x[valid]) for m in models]).T
        for i, pred in zip(windows[valid], calls):
            validation.append(dict(second=int(i), vector=x[i].tolist(), label=int(y[i]), calls=pred.tolist()))
    bundle = dict(names=list(candidates), features=cols, mean=mean.tolist(), std=std.tolist(),
                  validation=validation, models=list(map(export, models)))
    scenarios = json.loads((ML/"scenarios_coverage.json").read_text())["scenarios"]
    assert len({s["scenario_id"] for s in scenarios}) == 132
    # Never embed the replay labels or predictions in the selector.
    (LIB/"passageCandidates.json").write_text(json.dumps(bundle, separators=(",", ":"))+"\n")
    (LIB/"passageScenarios.json").write_text(json.dumps(scenarios, indent=2)+"\n")
    replay = json.loads((LIB/"ponneriReplay.json").read_text())
    for i, row in enumerate(replay, start=33):
        assert row["second"] == i and row["label"] == y[i]
        np.testing.assert_allclose([row["features"][c] for c in cols],frame.loc[i,cols],rtol=1e-6)
    expected = np.array([m.predict(x[~train]) for m in models]).T.tolist()
    (ROOT/"tests/passage_calls.json").write_text(json.dumps(expected)+"\n")
    print([(v["second"],v["label"],v["calls"]) for v in validation])
    print("Holdout matches", (np.array(expected)==y[~train,None]).sum(axis=0))


if __name__ == "__main__":
    build()
