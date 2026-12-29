"""Reproduce frozen inspection scores and ablations without replacing deployed fits."""
import hashlib
import json
from pathlib import Path

import numpy as np
import scipy
import sklearn
from scipy.special import expit
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import LeaveOneGroupOut
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from calibrate_inspections import calibrate, matrix

LIB = Path(__file__).resolve().parents[1] / "src/lib"
SEED, REPEATS = 132, 5000


def refit(x, y, groups, xt):
    scores = np.full(len(y), np.nan)
    model = make_pipeline(SimpleImputer(strategy="median"), StandardScaler(),
                          LogisticRegression(C=.25, random_state=42))
    for fit, valid in LeaveOneGroupOut().split(x, y, groups):
        scores[valid] = model.fit(x[fit], y[fit]).decision_function(x[valid])
    slope, bias = calibrate(scores, y)
    return expit(slope * model.fit(x, y).decision_function(xt) + bias)


def bootstrap(sites, delta):
    # Sample sites together with all their bridges, keeping both scores paired.
    _, ids = np.unique(sites, return_inverse=True)
    sums = np.bincount(ids, weights=delta)
    counts = np.bincount(ids)
    n = len(counts)
    draws = np.random.default_rng(SEED).integers(n, size=(REPEATS, n))
    means = sums[draws].sum(axis=1) / counts[draws].sum(axis=1)
    return np.quantile(means, [.025, .975]).tolist()


def evaluate(key, model):
    train, test = model["train"], model["test"]
    groups, sites = ([r["site"] for r in part] for part in (train, test))
    if set(groups).intersection(sites):
        raise ValueError("Overlap between training and test sites")
    defect = key == "defect"
    x, xt = (matrix(part, defect) for part in (train, test))
    y, yt = (np.array([r["label"] for r in part]) for part in (train, test))
    p = np.array([r["probability"] for r in test])
    np.testing.assert_allclose(refit(x, y, groups, xt), p, atol=1e-5)
    np.testing.assert_allclose(y.mean(), model["baseline"])
    loss = (yt-p)**2
    delta = loss - (yt-y.mean())**2
    omitted = {"Age": [0], "Span geometry" if defect else "Length": [1, 2] if defect else [1],
               "Material" if defect else "Structural form": [3, 4] if defect else [2]}
    ablations = []
    for name, cols in omitted.items():
        pred = refit(np.delete(x, cols, axis=1), y, groups, np.delete(xt, cols, axis=1))
        ablations.append(dict(excluded=name, brier=float(np.mean((pred-yt)**2))))
    return dict(trainingSites=len(set(groups)), testSites=len(set(sites)),
                brier=float(loss.mean()), difference=float(delta.mean()),
                interval=bootstrap(sites, delta), ablations=ablations)


if __name__ == "__main__":
    raw = (LIB / "inspectionCalibration.json").read_text(encoding="utf8")
    studies = {k: evaluate(k, v) for k, v in json.loads(raw).items()}
    audit = dict(seed=SEED, repeats=REPEATS, studies=studies,
                 inputSha256=hashlib.sha256(raw.encode()).hexdigest(),
                 versions=dict(numpy=np.__version__, scipy=scipy.__version__, sklearn=sklearn.__version__))
    (LIB / "researchAudit.json").write_text(json.dumps(audit, indent=2, allow_nan=False)+"\n", encoding="utf8")
