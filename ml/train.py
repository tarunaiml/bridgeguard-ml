"""
BridgeGuard ML - Multi-Model Training and Evaluation Pipeline
Trains and compares candidate ML models with leakage-safe validation and model serialization.
"""

import os
import json
import time
from pathlib import Path
from sklearn.base import clone
import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, confusion_matrix
from sklearn.linear_model import LogisticRegression
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier, IsolationForest
from sklearn.svm import SVC

from features import extract_features_from_dataframe, compute_healthy_baseline, normalize_features, CORE_CHANNELS

ROOT = Path(__file__).resolve().parents[1]


def select_model(candidates, X, y, windows):
    """Hold out paired two-second ambient and passage blocks within training.
    Baseline windows 0..20 stay in every fit. Ties follow declaration order.
    """
    scores = {}
    if np.any(windows > 32) or not set(range(21, 33)).issubset(windows):
        raise ValueError("Selection requires all windows 21 through 32")
    for name, info in candidates.items():
        folds = []
        for start in (21, 23, 25):
            valid = np.isin(windows, [start, start + 1, start + 6, start + 7])
            model = clone(info["model"]).fit(X[~valid], y[~valid])
            folds.append(float(f1_score(y[valid], model.predict(X[valid]), zero_division=0)))
        scores[name] = {"fold_f1": folds, "mean_f1": float(np.mean(folds))}
    return max(scores, key=lambda name: scores[name]["mean_f1"]), scores


def run_training_pipeline(dataset_path=None):
    if dataset_path is None:
        dataset_path = ROOT / "ml/data/Vibration data - Ponneri Bridge - Local Train 8 am/8 am local train.XLSX"
        
    print(f"[1/5] Loading verified dataset: {dataset_path}")
    if not os.path.exists(dataset_path):
        raise FileNotFoundError(f"Dataset file not found at {dataset_path}")
        
    df = pd.read_excel(dataset_path)

    
    print(f"[2/5] Extracting windowed vibration features (600 Hz sampling rate)...")
    features_df, labels, windows = extract_features_from_dataframe(df, window_seconds=1.0, sampling_rate_hz=600.0)
    
    # Define exact 24 core feature names to preserve dashboard & SHAP integration
    core_feature_cols = []
    for col in CORE_CHANNELS:
        core_feature_cols.extend([f'{col}_rms', f'{col}_peak', f'{col}_var'])
        
    print(f"[3/5] Calculating healthy reference baseline from ambient windows (w <= 20)...")
    ambient_mask = windows <= 20
    baseline_mean, baseline_std = compute_healthy_baseline(features_df, ambient_mask, core_feature_cols)
    
    # Normalized health-relative features: Z = (X - mean) / std
    X_relative = normalize_features(features_df, core_feature_cols, baseline_mean, baseline_std)
    
    # Strict time-based non-overlapping split to prevent data leakage
    # Train set: windows 0 to 32 (contains ambient baseline + initiation of dynamic passage)
    # Held-out Test set: windows 33 to 52 (contains peak dynamic passage + dissipation back to ambient)
    train_mask = windows <= 32
    test_mask = windows > 32
    
    X_train = X_relative.loc[train_mask].values
    y_train = labels[train_mask]
    X_test = X_relative.loc[test_mask].values
    y_test = labels[test_mask]
    
    print(f"      Train samples: {len(X_train)} (Anomaly: {sum(y_train)}, Ambient: {len(y_train) - sum(y_train)})")
    print(f"      Test samples:  {len(X_test)} (Anomaly: {sum(y_test)}, Ambient: {len(y_test) - sum(y_test)})")
    
    print(f"[4/5] Multi-Model Training and Evaluation on Held-out Real Test Set...")
    candidate_models = {
        "Logistic Regression": {
            "model": LogisticRegression(random_state=42),
            "family": "Linear Model",
            "hyperparameters": {"penalty": "l2", "C": 1.0, "solver": "lbfgs", "random_state": 42}
        },
        "Decision Tree": {
            "model": DecisionTreeClassifier(max_depth=5, min_samples_split=2, random_state=42),
            "family": "Tree-based",
            "hyperparameters": {"max_depth": 5, "min_samples_split": 2, "random_state": 42}
        },
        "Random Forest": {
            "model": RandomForestClassifier(n_estimators=100, max_depth=5, random_state=42),
            "family": "Ensemble (Bagging)",
            "hyperparameters": {"n_estimators": 100, "max_depth": 5, "random_state": 42}
        },
        "Support Vector Machine": {
            "model": SVC(kernel='linear', random_state=42),
            "family": "Kernel Method",
            "hyperparameters": {"kernel": "linear", "random_state": 42}
        }
    }
    
    results = {}
    if len(np.unique(y_test)) != 2:
        raise ValueError("Evaluation needs both passage and ambient test windows")
    best_name, validation = select_model(candidate_models, X_train, y_train, windows[train_mask])
    best_model_obj = candidate_models[best_name]["model"]

    for name, info in candidate_models.items():
        clf = info["model"]
        
        t0 = time.perf_counter()
        clf.fit(X_train, y_train)
        train_time_ms = (time.perf_counter() - t0) * 1000.0
        
        t0 = time.perf_counter()
        preds = clf.predict(X_test)
        infer_time_ms = (time.perf_counter() - t0) * 1000.0
        
        acc = float(accuracy_score(y_test, preds))
        prec = float(precision_score(y_test, preds, zero_division=0))
        rec = float(recall_score(y_test, preds, zero_division=0))
        f1 = float(f1_score(y_test, preds, zero_division=0))
        cm = confusion_matrix(y_test, preds).tolist()
        
        results[name] = {
            "accuracy": acc,
            "precision": prec,
            "recall": rec,
            "f1_score": f1,
            "confusion_matrix": cm,
            "training_time_ms": round(train_time_ms, 2),
            "inference_time_ms": round(infer_time_ms, 3),
            "family": info["family"],
            "hyperparameters": info["hyperparameters"]
        }
        
        print(f"      {name:24s} | F1: {f1:.4f} | Acc: {acc:.4f} | Prec: {prec:.4f} | Rec: {rec:.4f} | Train: {train_time_ms:.1f}ms")
        
    # Unsupervised benchmark (Isolation Forest)
    iso_forest = IsolationForest(contamination=0.2, random_state=42)
    t0 = time.perf_counter()
    iso_forest.fit(X_train[y_train == 0])
    fit_ms = (time.perf_counter() - t0) * 1000
    t0 = time.perf_counter()
    iso_preds = np.where(iso_forest.predict(X_test) == -1, 1, 0)
    predict_ms = (time.perf_counter() - t0) * 1000
    results["Isolation Forest (Unsupervised Benchmark)"] = {
        "accuracy": float(accuracy_score(y_test, iso_preds)),
        "precision": float(precision_score(y_test, iso_preds, zero_division=0)),
        "recall": float(recall_score(y_test, iso_preds, zero_division=0)),
        "f1_score": float(f1_score(y_test, iso_preds, zero_division=0)),
        "confusion_matrix": confusion_matrix(y_test, iso_preds).tolist(),
        "training_time_ms": round(fit_ms, 2),
        "inference_time_ms": round(predict_ms, 3),
        "family": "Unsupervised Anomaly Detection",
        "hyperparameters": {"contamination": 0.2, "random_state": 42}
    }
    
    best_f1 = results[best_name]["f1_score"]
    selection_rationale = (
        f"{best_name} had the highest mean training-block validation F1 "
        f"({validation[best_name]['mean_f1']:.3f}, ties resolved by candidate order). "
        f"Test F1 was {best_f1:.3f} on {len(y_test)} windows from the same passage. "
        "Labels come from timing. Structural damage and other crossings were not evaluated."
    )

    print(f"\n[5/5] Model Selection: {best_name} (F1: {best_f1:.4f})")
    print(f"      Rationale: {selection_rationale}")
    
    metadata = {
        "dataset": "Ponneri Bridge - Local Train",
        "task": "Operational State Detection (Dynamic Passage Anomaly)",
        "selected_model": best_name,
        "validation": validation,
        "label_source": "Ponneri passage at 27 <= time < 38 seconds",
        "test_passage_windows": int(y_test.sum()),
        "selection_rationale": selection_rationale,
        "feature_names": core_feature_cols,
        "feature_count": len(core_feature_cols),
        "split_method": "Strict time-based non-overlapping split (Train w<=32, Held-out Test w>32)",
        "train_samples": int(len(X_train)),
        "test_samples": int(len(X_test)),
        "baseline": {
            "mean": baseline_mean.to_dict(),
            "std": baseline_std.to_dict()
        },
        "metrics": {
            "Accuracy": results[best_name]["accuracy"],
            "Precision": results[best_name]["precision"],
            "Recall": results[best_name]["recall"],
            "F1": results[best_name]["f1_score"]
        },
        "all_results": {
            name: {
                "Accuracy": r["accuracy"],
                "Precision": r["precision"],
                "Recall": r["recall"],
                "F1": r["f1_score"],
                "Confusion_Matrix": r["confusion_matrix"],
                "Training_Time_ms": r["training_time_ms"],
                "Inference_Time_ms": r["inference_time_ms"]
            } for name, r in results.items()
        },
        "candidate_models_detailed": results
    }
    
    # Save to both ml/models and backend/models
    for out_dir in [ROOT / "ml/models", ROOT / "backend/models"]:
        os.makedirs(out_dir, exist_ok=True)
        model_path = os.path.join(out_dir, "selected_model.pkl")
        meta_path = os.path.join(out_dir, "model_metadata.json")
        joblib.dump(best_model_obj, model_path)
        with open(meta_path, "w") as f:
            json.dump(metadata, f, indent=2, allow_nan=False)
        print(f"      Saved model to {model_path} ({os.path.getsize(model_path)} bytes)")
        
    return metadata, best_model_obj, features_df

if __name__ == "__main__":
    run_training_pipeline()
