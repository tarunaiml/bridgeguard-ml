"""Rebuild the field-test inputs from JICA 12150884_03 and NHAI 04CRRIReport."""
import csv
import re
import sys
from pathlib import Path
from pypdf import PdfReader

DATA = Path(__file__).parent/"data"
# Bridge, region, damage assessment page in 12150884_02, binary survey
# descriptor, first & last test pages in 12150884_03 for RC radar and hammer.
BRIDGES = [
    ("Kaliabhomora","Assam",20,"repair",109,113,80,85),
    ("Badarpurghat","Assam",45,"very serious",115,119,86,89),
    ("Zuari","Goa",58,"repair",121,126,90,93),
    ("Borim","Goa",84,"repair",128,131,94,95),
    ("Mahe","Kerala",107,"repair",133,134,0,0),
    ("Valapattanam","Kerala",120,"repair",136,139,96,98),
    ("Perumba","Kerala",132,"repair",141,141,0,0),
    ("Shetrunji","Gujarat",152,"very serious",143,148,99,105),
]


def page(doc,n):
    return " ".join(doc.pages[n-1].extract_text().split())


def inspect_jica(doc):
    for name,region,label_page,grade,a,b,c,d in BRIDGES:
        cover,hammer=[],[]
        for p in range(a,b+1):
            # Include every printed mean cover, even when spacing was unavailable.
            vals = re.findall(r"Ave\s*([\d.]+)\s+(?:[\d.]+|-)",page(doc,p))
            assert vals
            cover.extend(vals)
        if c:
            for p in range(c,d+1):
                hammer.append(re.search(r"R 0 = R \+R 1\+R 2 .*?= ([\d.]+) F",page(doc,p))[1])
        yield [name,region,label_page,grade,f"{a}-{b}"," ".join(cover),
               f"{c}-{d}" if c else ""," ".join(hammer)]


def inspect_crri(doc):
    labels=[]
    for p in range(16,72):
        labels.extend((p,grade) for grade in re.findall(r"CATEGORY\s*([123])",page(doc,p)))
    assert len(labels)==30
    # Inspection tables run from A2 to A1, left then right. Table 1 alternates sides.
    spans,webs=[],{}
    for p in range(119,133):
        s=page(doc,p)
        spans.extend(int(v) for v in re.findall(r"(\d+) [AP]\d+\s*-+\s*[PA]\d+\s*\([LR]\)",s))
        values=re.findall(r"(\d+) (?:[AP]\d+\s*-+\s*[PA]\d+\s*\([LR]\) )?Web [^°]{1,66}?Horizontal \(0°\) (?:\d+ ){5}(\d+)",s,re.I)
        assert len(values)==s.lower().count("web")
        for i,value in values:
            assert int(i) not in webs
            webs[int(i)]=(p,value)
    assert len(spans)==30 and spans==sorted(set(spans))
    ends = ["A1"]+[f"P{i}" for i in range(1,15)]+["A2"]
    for j,start in enumerate(spans):
        i,side=divmod(j,2)
        end=spans[j+1] if j<29 else 383
        idx=[k for k in webs if start<=k<end]
        label_page,grade=labels[14-i+15*side]
        yield [ends[i]+"-"+ends[i+1],"LR"[side],label_page,grade,
               " ".join(f"{webs[k][0]}/{k}" for k in idx)," ".join(webs[k][1] for k in idx)]


if __name__=="__main__":
    for filename,header,rows in [
        ("bridge_ratings","bridge region inspection rating radar_pages cover hammer_pages hammer",inspect_jica(PdfReader(sys.argv[1]))),
        ("span_ratings","span side inspection rating refs hammer",inspect_crri(PdfReader(sys.argv[2])))]:
        with (DATA/(filename+".csv")).open("w",newline="",encoding="utf8") as f:
            w=csv.writer(f,lineterminator="\n")
            w.writerow(header.split())
            w.writerows(rows)
