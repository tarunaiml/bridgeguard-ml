"""Chambal field case. Fit only to published measurements, never simulated windows."""
import csv
import json
from pathlib import Path

import numpy as np
from sklearn.neighbors import NearestNeighbors
from sklearn.tree import DecisionTreeClassifier
from sklearn.model_selection import LeaveOneGroupOut
from sklearn.metrics import confusion_matrix

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "ml/data/chambal_piers.csv"
REPORT = ROOT / "src/lib/chambalStudy.json"
FEATURES = ["longitudinal_hz", *[f"transverse_{i}_hz" for i in range(1, 5)]]


def read_cases(path=SOURCE):
    with path.open(newline="", encoding="utf-8") as stream:
        reader = csv.DictReader(stream)
        required = {"country", "bridge", "pier", "origin", "condition", "doi", *FEATURES}
        if not required.issubset(reader.fieldnames or []):
            raise ValueError("Expected Indian field cases with inspection labels and five measured modes")
        rows = list(reader)
        if any(not (row[k] or "").strip() for row in rows for k in required):
            raise ValueError("Incomplete inspection or modal measurement")
    seen = set()
    for row in rows:
        key = (row["bridge"], row["pier"])
        if key in seen or not all(key):
            raise ValueError("Require one record per distinct bridge pier")
        seen.add(key)
        if (row["country"] != "India" or row["origin"] != "field"
                or not row["doi"] or row["condition"] not in ("undamaged", "cracked")):
            raise ValueError("Expected sourced Indian field inspection labels")
    X = np.array([[float(r[f]) for f in FEATURES] for r in rows])
    y = np.array([int(r["condition"] == "cracked") for r in rows])
    if len(set(y)) != 2 or not np.isfinite(X).all() or (X <= 0).any():
        raise ValueError("Need both inspection classes and positive finite modal frequencies")
    return rows, X, y


def classifier():
    # Reproducible, descriptive one-split model. Absolute Hz is site-specific.
    return DecisionTreeClassifier(max_depth=1, random_state=42)


def validate(X, y, groups):
    if len(set(groups)) < 2:
        return None
    predictions = np.empty_like(y)
    for train, test in LeaveOneGroupOut().split(X, y, groups):
        if len(set(y[train])) != 2:
            return None
        predictions[test] = classifier().fit(X[train], y[train]).predict(X[test])
    return confusion_matrix(y, predictions, labels=[0, 1]).tolist()


def study():
    rows, X, y = read_cases()
    if len(rows) != 2 or {r["pier"] for r in rows} != {"P-6", "P-7"}:
        raise ValueError("This case report is specific to the published Chambal pair")
    healthy, damaged = X[y == 0], X[y == 1]
    # Reference fit excludes P-6. Scale each mode by its own reference frequency.
    reference = NearestNeighbors(n_neighbors=1, metric="chebyshev").fit(healthy / healthy[0])
    distance = reference.kneighbors(damaged / healthy[0])[0].item()
    matrix = validate(X, y, [r["bridge"] for r in rows])
    tree = classifier().fit(X, y).tree_
    return {
        "source": "https://doi.org/" + rows[0]["doi"],
        "cases": [{"pier": r["pier"], "condition": r["condition"],
                   "longitudinal": x[0], "transverse": x[1:].tolist()}
                  for r, x in sorted(zip(rows, X), key=lambda item: item[0]["condition"], reverse=True)],
        "reference_distance_pct": round(100 * distance, 3),
        "change_pct": np.round(100 * (damaged[0] / healthy[0] - 1), 3).tolist(),
        "exploratory_fit": {"feature": FEATURES[tree.feature[0]],
                            "split_hz": round(float(tree.threshold[0]), 5),
                            "training_piers": len(rows)},
        "held_out_bridge_confusion_matrix": matrix,
        "deployment": "research only",
    }


if __name__ == "__main__":
    result = study()
    REPORT.write_text(json.dumps(result, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=2))
