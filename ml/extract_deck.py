"""Offline extraction. Inputs in order: Delhi Assembly US-134 and NHAI 04CRRIReport."""
import csv
import re
import sys
from collections import defaultdict
from pathlib import Path
from statistics import mean

from pypdf import PdfReader

OUT = Path(__file__).parent/"data/deck_tests.csv"


def pages(path, nums):
    doc = PdfReader(path)
    return {p:" ".join(doc.pages[p-1].extract_text().split()) for p in nums}


def delhi(path):
    doc = pages(path,[38,39,51,52,53,61,62,63,64])
    labels = {}
    for p in [38,39]:
        for i,a,b,n,obs in re.findall(r'(\d+) ([AP]-?\d+)-([PA]-?\d+) \(Panel (\d+)\) (.*?) (?:Dull Hollow|Solid) Sound',doc[p]):
            key = (a.replace("-",""),b.replace("-",""),n)
            assert key not in labels
            labels[key] = (p,i,obs.lower())
    assert len(labels)==60

    def readings(start,end,pattern):
        g = defaultdict(list)
        for p in range(start,end+1):
            for i,a,b,n,v in re.findall(r'(\d+) ([AP]-?\d+),\s*([PA]-?\d+), PNL-?(\d+) '+pattern,doc[p]):
                key = (a.replace("-",""),b.replace("-",""),n)
                g[key].append((float(v),f"{p}/{i}"))
        return g
    upv = readings(51,53,r'Indirect 300 [\d.]+ ([\d.]+)')
    rebound = readings(61,64,r'Vertical Up (?:\d+ ){6}(\d+)')
    for k,(p,i,obs) in labels.items():
        if not upv[k] or not rebound[k]:
            continue
        if "major crack" in obs:
            label = "major"
        elif obs=="no distress":
            label = "none"
        elif obs.startswith("minor"):
            label = "minor"
        else:
            continue
        yield record("Delhi",f"{k[0]}-{k[1]} panel {k[2]}",label,f"{p}/{i}",upv[k],rebound[k])


def record(site,unit,label,ref,u,h):
    def refs(items):
        return " ".join(i for _,i in items)
    return [site,unit,label,ref,round(mean(v for v,_ in u),5),
            round(mean(v for v,_ in h),5),refs(u),refs(h)]


# Explicit major/wide vs minor/hairline or no distress. Span-level joins.
# Table 3 raw indirect UPV and table 1 vertical rebound row numbers.
# Skip ambiguous severity, conflicting pier IDs and malformed transit times.
TEST = [
    ("P5-P6 L","hairline",35,[117],[129,135]),
    ("P5-P6 R","hairline",65,[132],[138,139]),
    ("P6-P7 L","hairline",33,[137,143,151],[146,147,148,149,156,157]),
    ("P6-P7 R","hairline",63,[169],[165,166]),
    ("P8-P9 L","hairline",29,[195],[187,188]),
    ("P8-P9 R","hairline",59,[199],[192,201]),
    ("P10-P11 L","wide",26,[224],[246,247]),
    ("P10-P11 R","hairline",55,[240,243],[258,259,266,267]),
    ("P11-P12 L","wide",24,[253,257],[269]),
    ("P12-P13 L","wide",21,[273,277],[295]),
    ("P12-P13 R","hairline",52,[285],[310,317,318]),
    ("P13-P14 L","hairline",19,[294],[325,326]),
    ("P13-P14 R","hairline",49,[301,304],[333,334,341,342]),
    ("P14-A2 L","hairline",16,[318],[351,352]),
    ("P14-A2 R","hairline",47,[321,324],[371,372,379,380]),
]


def tamil(path):
    doc = pages(path,range(119,164))
    def values(start,end,pattern):
        g = {}
        for p in range(start,end+1):
            for i,v in re.findall(pattern,doc[p],re.I):
                assert int(i) not in g
                g[int(i)]=(float(v),f"{p}/{i}")
        return g
    u = values(135,163,r'(\d+) Deck slab.{0,32}?200 \d+ [\d.]+ ([\d.]+) Indirect')
    h = values(119,132,r'(\d+) Deck slab.{0,42}?Vertical \(90°\) (?:\d+ ){5}(\d+)')
    for unit,label,p,a,b in TEST:
        yield record("Tamil Nadu",unit,label,str(p),[u[i] for i in a],[h[i] for i in b])


if __name__=="__main__":
    rows = [*delhi(sys.argv[1]),*tamil(sys.argv[2])]
    with OUT.open("w",newline="",encoding="utf8") as f:
        w = csv.writer(f,lineterminator="\n")
        w.writerow(["site","unit","finding","inspection","velocity","rebound","velocity_refs","rebound_refs"])
        w.writerows(rows)
