"""Offline extraction from the original 2013 JICA field sheets. No images are published."""
import csv
import hashlib
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from pypdf import PdfReader
from scipy.ndimage import gaussian_filter, sobel

ROOT = Path(__file__).resolve().parents[1]
crack=[9,28,29,41,93,101,102,104,114,117,127,128,139,184,196,199,216]
loss=[30,53,105,118,131,141,150,151,159,161,172,173,186,236,237,238,239,248,258,259,260]
# Zero-based pypdf image positions verified on contact sheets. Exclude drawings and strips.
photos = {
    9:"01",28:"012345",29:"012345",30:"0",41:"01",53:"1",93:"12",
    101:"01",102:"01",104:"0",105:"012345",114:"01",117:"0",118:"0123",
    127:"012345",128:"01",131:"012",139:"0",141:"01",150:"12",151:"123",
    159:"123",161:"12",172:"012",173:"01",184:"01",186:"0",196:"0123",
    199:"012345",216:"135",236:"1",237:"1",238:"0",239:"1",248:"1",
    258:"1",259:"1",260:"12"
}
NAMES = ["contrast","gradient","fine","coarse","dark_tail","anisotropy"]


def descriptor(image):
    a = np.array(image.convert("L").resize((128,128), Image.Resampling.BILINEAR),
                 dtype=float) / 255
    dx, dy = sobel(a, axis=1)/8, sobel(a, axis=0)/8
    energy = (dx*dx+dy*dy).mean()
    orientation = np.hypot((dx*dx-dy*dy).mean(), 2*(dx*dy).mean())/(energy+1e-9)
    return [a.std(), np.sqrt(energy), (a-gaussian_filter(a,1)).std(),
            (a-gaussian_filter(a,5)).std(), np.mean(a < a.mean()-1.5*a.std()), orientation]


def extract(path):
    pdf = PdfReader(path)
    if len(pdf.pages) != 271 or set(photos) != set(crack+loss):
        raise ValueError("Expected JICA appendix 12150884_02")
    with (ROOT/"ml/data/girder_inventory.csv").open() as f:
        bridges = [r for r in csv.DictReader(f) if r["year"] == "2013"]
    with (ROOT/"ml/data/inspection_textures.csv").open("w", newline="",encoding="utf8") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["bridge","region","page","image","digest","crack",*NAMES])
        for page, positions in photos.items():
            bridge = max((r for r in bridges if int(r["inventory_page"]) < page),
                         key=lambda r:int(r["inventory_page"]))
            images = list(pdf.pages[page-1].images)
            for idx in positions:
                photo = images[int(idx)].image.convert("RGB")
                if min(photo.size) < 60:
                    raise ValueError((page,idx))
                writer.writerow([bridge["bridge"], bridge["region"],page,idx,
                                 hashlib.sha256(photo.tobytes()).hexdigest(),int(page in crack),
                                 *[round(float(v),9) for v in descriptor(photo)]])


if __name__ == "__main__":
    extract(sys.argv[1])
