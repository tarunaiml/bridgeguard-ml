"""Rebuild the Indian Railways BS-108 audit and screen for verified follow-up."""
import csv
import json
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPORT = "https://rdso.indianrailways.gov.in/uploads/BS-108.pdf"
ARCHIVE = "https://www.yumpu.com/en/document/view/18733672/monitoring-report-of-bridges-operation-of-boxn-wagons-rdso"


def build():
    with (ROOT/"ml/data/rdso_rounds.csv").open(encoding="utf-8") as f:
        source = list(csv.DictReader(f))
    bridges = []
    for row in source:
        visits = []
        for date, rnd, ref, obs in zip(*(row.pop(k).split() for k in
                ("dates", "rounds", "theoretical_t", "measured_t")), strict=True):
            datetime.strptime(date, "%Y-%m")
            if visits and (visits[-1]["date"] >= date or visits[-1]["round"] >= int(rnd)):
                raise ValueError("Unordered observations")
            visits.append(dict(date=date, round=int(rnd), theoretical=float(ref), measured=float(obs)))
        assert len(visits) >= 2
        bridges.append(dict(**row, visits=visits, repairStatus="Unknown",
                            laterAssessment=None, deterioration=None,
                            changedReference=len({v["theoretical"] for v in visits})>1))
    assert len({b["bridge"] for b in bridges}) == len(bridges)
    return dict(bridges=bridges, report=REPORT, archive=ARCHIVE,
                measurements=sum(len(b["visits"]) for b in bridges),
                eligible=sum(b["repairStatus"]=="Confirmed untreated" and b["laterAssessment"] is not None
                             and b["deterioration"] in (0,1) for b in bridges),
                forecastValidated=False, risk=None)


if __name__ == "__main__":
    audit = build()
    print(len(audit["bridges"]), audit["measurements"], audit["eligible"])
    (ROOT/"src/lib/railRounds.json").write_text(json.dumps(audit, indent=2)+"\n", encoding="utf8")
