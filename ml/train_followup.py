"""Research protocol for one independently reviewed crack history per Indian bridge."""
import argparse
import csv
import json
import math
import re
from datetime import date
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

FIELDS = "site_id,component_id,country,split,first_date,second_date,width1_mm,width2_mm,same_location_method,untreated_through_assessment,assessment_date,engineer_change,measurement_source,repair_log_source,assessment_source,crack_id,measurement_method,repair_log_start,repair_log_end".split(",")


def extract(row):
    if None in row or any((row.get(k) or "").strip().casefold() in {"", "unknown", "none", "n/a", "na", "-"} for k in FIELDS):
        raise ValueError("Missing evidence or field")
    if row["country"] != "IN" or row["split"] not in ("train", "calibrate", "external"):
        raise ValueError("Expected IN and a predefined split")
    if row["same_location_method"] != "yes" or row["untreated_through_assessment"] != "yes":
        raise ValueError("Unverified location, method or repair history")
    if row["engineer_change"] not in ("worse", "stable"):
        raise ValueError("No verified engineer change label")
    a, b, c = (date.fromisoformat(row[k]) for k in ("first_date", "second_date", "assessment_date"))
    start, end = (date.fromisoformat(row[k]) for k in ("repair_log_start", "repair_log_end"))
    if start > a or end < c:
        raise ValueError("Repair records must cover the first measurement through assessment")
    for key in ("first_date","second_date","assessment_date","repair_log_start","repair_log_end"):
        if date.fromisoformat(row[key]).isoformat() != row[key]:
            raise ValueError("Use YYYY-MM-DD for all dates")
    for key in ("width1_mm", "width2_mm"):
        if not re.fullmatch(r"[0-9]+(?:\.[0-9]+)?", row[key]):
            raise ValueError("Use decimal widths in millimetres")
    days = (b-a).days
    if days <= 0 or not 335 <= (c-b).days <= 395:
        raise ValueError("Expected two prior dates and an assessment at 365 ± 30 days")
    w1, w2 = float(row["width1_mm"]), float(row["width2_mm"])
    growth = (w2-w1)*365/days
    if min(w1,w2)<0 or not np.isfinite([w1,w2,growth]).all():
        raise ValueError("Invalid width or rate")
    return [w2, growth, math.log(days)], int(row["engineer_change"]=="worse")


def evaluate(rows):
    groups = {name: [] for name in ("train","calibrate","external")}
    used = set()
    for row in rows:
        x,y = extract(row)
        site = " ".join(row["site_id"].split()).casefold()
        if site in used:
            raise ValueError("Only one preregistered component per canonical bridge site")
        used.add(site)
        groups[row["split"]].append((x,y,site))
    result = dict(counts={k:len(v) for k,v in groups.items()}, forecastValidated=False, metrics=None)
    if any({r[1] for r in g} != {0,1} for g in groups.values()):
        return dict(**result, status="Blocked: each split needs verified stable and worsening sites")
    def arrays(part):
        return np.array([r[0] for r in part]), np.array([r[1] for r in part])
    x,y = arrays(groups["train"])
    xc,yc = arrays(groups["calibrate"])
    xt,yt = arrays(groups["external"])
    model = make_pipeline(StandardScaler(), LogisticRegression(C=.25)).fit(x,y)
    def logits(z):
        return model.decision_function(z).reshape(-1,1)
    calibration = LogisticRegression().fit(logits(xc),yc)
    if calibration.coef_[0,0] <= 0:
        return dict(**result,status="Blocked: calibration did not preserve ranking")
    p = calibration.predict_proba(logits(xt))[:,1]
    result.update(status="Research only. Audit source independence and sample size before use.",
                  metrics=dict(brier=float(np.mean((p-yt)**2)),
                               prevalenceBaseline=float(np.mean((y.mean()-yt)**2)),
                               predicted=float(p.mean()), observed=float(yt.mean()),
                               falseAlarms=int(((p>=.5)&(yt==0)).sum()),
                               misses=int(((p<.5)&(yt==1)).sum())),
                  external=[dict(site=r[2], probability=float(v), outcome=r[1])
                            for r,v in zip(groups["external"],p,strict=True)])
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("records", nargs="?", type=Path,
                        default=Path(__file__).parent/"data/untreated_followup.csv")
    with parser.parse_args().records.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames != FIELDS:
            raise ValueError("Use the supplied follow-up schema")
        print(json.dumps(evaluate(list(reader)), indent=2, allow_nan=False))
