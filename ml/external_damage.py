"""External-only evaluation of the fixed Chambal pilot on reviewed field records."""
import argparse
import json
from pathlib import Path

import numpy as np
from sklearn.metrics import confusion_matrix

if __package__:
    from .damage_study import SOURCE, FEATURES, classifier, read_cases
else:
    from damage_study import SOURCE, FEATURES, classifier, read_cases


def key(name):
    return "".join(c for c in name.casefold() if c.isalnum())


def evaluate(external: Path, training: Path = SOURCE):
    fit, x_fit, y_fit = read_cases(training)
    test, x_test, y_test = read_cases(external)
    seen = {key(r["bridge"]) for r in fit}
    if seen & {key(r["bridge"]) for r in test}:
        raise ValueError("A test bridge also occurs in training")
    if any(tuple(x) in set(map(tuple, x_fit)) for x in x_test):
        raise ValueError("Exact training measurements found in test data. Review provenance.")
    for rows in (fit, test):
        ids = {(key(r["bridge"]), key(r["pier"])) for r in rows}
        if len(ids) != len(rows) or any(not b or not p for b, p in ids):
            raise ValueError("Missing or repeated pier identifier")
    # No tuning, refitting or normalization using the external cohort.
    model = classifier().fit(x_fit, y_fit)
    predictions = model.predict(x_test)
    groups = np.array([key(r["bridge"]) for r in test])

    def counts(mask):
        return confusion_matrix(y_test[mask], predictions[mask], labels=[0, 1]).tolist()

    matrix = counts(np.ones(len(test), dtype=bool))
    (tn, fp), (fn, tp) = matrix
    return {
        "purpose": "External research comparison only. Absolute modal frequencies depend on site.",
        "features": FEATURES,
        "training_piers": len(fit),
        "external_piers": len(test),
        "matrix_order": "Rows actual, columns predicted. Undamaged then cracked.",
        "confusion_matrix": matrix,
        "crack_recall": tp / (tp + fn),
        "specificity": tn / (tn + fp),
        "by_bridge": {b: counts(groups == b) for b in sorted(set(groups))},
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("external", type=Path, help="Reviewed independent CSV with both classes")
    args = parser.parse_args()
    print(json.dumps(evaluate(args.external), indent=2))
