"""Build a public repair evidence file. No inferred timestamps or safety labels."""
import csv
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT/"ml/data/repair_evidence.csv"
REPORT = ROOT/"public/repair-evidence.json"


def read():
    with SOURCE.open(encoding="utf8") as f:
        return list(csv.DictReader(f))


def compile_evidence(rows):
    records = []
    seen = set()
    for raw in rows:
        row = dict(raw)
        key = row["site"],row["scope"],row["metric"]
        if key in seen or not all(key) or not row["source"].startswith("https://"):
            raise ValueError("Check identity and source")
        seen.add(key)
        for k in ("reference","before","after","reported_change_pct"):
            row[k] = float(row[k]) if row[k] else None
            if row[k] is not None and not math.isfinite(row[k]):
                raise ValueError("Invalid number")
        a,b = row["before"],row["after"]
        row["change_pct"] = None
        if row["unit"]=="percent change":
            if any(row[k] is not None for k in ("reference","before","after")) or row["reported_change_pct"] is None:
                raise ValueError("Expected only the reported aggregate")
            row.update(kind="aggregate",change_pct=row["reported_change_pct"])
        else:
            if a is None or b is None or min(a,b)<=0 or row["reported_change_pct"] is not None:
                raise ValueError("Incomplete or ambiguous comparison")
            if row["unit"]=="days":
                row["kind"]="monitoring window"
            elif row["unit"] in ("Hz","mm") and row["reference"] and row["reference"]>0:
                row.update(kind="paired readings",change_pct=round((b/a-1)*100,3))
            else:
                raise ValueError("Check unit and reference")
        records.append(row)
    return dict(records=records,forecastEligiblePairs=0,forecast=None,
                scope="Descriptive repair evidence only. These publications do not provide paired dated engineer grades for the measured units.",
                reference="Nakdi span 1 is a separate uncracked comparator. Percentage changes use span 2 before strengthening as denominator.")


if __name__=="__main__":
    REPORT.write_text(json.dumps(compile_evidence(read()),indent=2,allow_nan=False)+"\n",encoding="utf8")
