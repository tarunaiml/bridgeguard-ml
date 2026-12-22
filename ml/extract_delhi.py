"""Extract evaluation-only vectors from the Delhi Assembly Nand Nagri report."""
import hashlib
import sys

import numpy as np
from pypdf import PdfReader
from extract_transfer import encoder, ROOT

# PDF page, zero-based image, numbered report photo. Exclude mixed labels.
CASES = [(11,0,"1"), (11,1,"2"), (12,0,"3"), (12,1,"4"),
         (32,4,"31"), (32,5,"31a"), (34,1,"35"), (34,2,"36")]


def main(pdf, weights):
    net = encoder(weights)
    doc = PdfReader(pdf)
    images, hashes = [], []
    for page, i, _ in CASES:
        im = list(doc.pages[page-1].images)[i].image.convert("RGB")
        hashes.append(hashlib.sha256(im.tobytes()).hexdigest())
        x = np.array(im.resize((224,224)), dtype=float)/255
        images.append(((x-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1))
    assert len(set(hashes)) == len(CASES)
    z = net.run(None, {net.get_inputs()[0].name: np.array(images, dtype="float32")})[0]
    np.savez_compressed(ROOT/"ml/data/delhi_eval.npz", vectors=z/np.linalg.norm(z,axis=1,keepdims=True),
                        captions=[c[2] for c in CASES], hashes=hashes)


if __name__ == "__main__":
    main(*sys.argv[1:])
