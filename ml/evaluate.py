"""Replay the saved classifier on the original recording without retraining."""
import json
from pathlib import Path

import joblib
import pandas as pd
from sklearn.metrics import classification_report, confusion_matrix

from features import extract_features_from_dataframe, normalize_features

HERE = Path(__file__).resolve().parent


def evaluate_model():
    meta = json.loads((HERE / "models/model_metadata.json").read_text())
    model = joblib.load(HERE / "models/selected_model.pkl")
    workbook = HERE / "data/Vibration data - Ponneri Bridge - Local Train 8 am/8 am local train.XLSX"
    features, labels, windows = extract_features_from_dataframe(pd.read_excel(workbook))
    test = windows > 32
    baseline = meta["baseline"]
    X = normalize_features(features.loc[test], meta["feature_names"],
                           pd.Series(baseline["mean"]), pd.Series(baseline["std"]))
    predictions = model.predict(X.to_numpy())
    matrix = confusion_matrix(labels[test], predictions, labels=[0, 1]).tolist()
    print(classification_report(labels[test], predictions, labels=[0, 1],
                                target_names=["ambient", "passage"], zero_division=0))
    print("Misclassified windows:", windows[test][predictions != labels[test]].tolist())
    if matrix != meta["all_results"][meta["selected_model"]]["Confusion_Matrix"]:
        raise ValueError("Saved model results differ from the recorded confusion matrix")
    return matrix


if __name__ == "__main__":
    evaluate_model()
