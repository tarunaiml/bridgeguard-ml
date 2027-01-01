"""Extract one surveyed side/underside photograph per structure. Never rasterize captions."""
from pathlib import Path
import csv, hashlib, sys
import numpy as np
import onnxruntime as ort
import pypdfium2 as pdf
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/"ml/data"
# (inspection page, overview page, panel in row-major grid starting at 1).
# Exclude the two offset-only sites from negative controls.
PANELS=[(8,4,4),(28,22,4),(41,33,4),(53,47,4),(64,60,3),(72,68,4),
        (90,86,4),(100,96,4),(113,109,3),(126,122,4),(138,134,3),
        (149,145,4),(158,154,4),(169,165,4),(183,179,4),(195,191,4),
        (206,204,4),(215,211,4),(223,220,4),(235,231,4),(246,242,4),
        (256,254,4),(267,265,4)]
HASHES=['2580102b4759f999da94ffe63c693f15d5442a1eab12dee06bb5a60dc102c26e',
        '71744fd47fcde5a3fe8f51a64b3f2ae6dd2162b47f96d18799287589284cc1d9']

def panels():
    for target,page,slot in PANELS:
        yield 0,target,page,slot
    with (DATA/'nh44_photos.csv').open() as f:
        for r in csv.DictReader(f):
            page=int(r['page'])
            yield 1,page,page,int(r['panel'])

def extract(paths,preview=None):
    for path,digest in zip(paths,HASHES,strict=True):
        if hashlib.sha256(path.read_bytes()).hexdigest()!=digest:
            raise ValueError("Source PDF differs from surveyed edition")
    docs=[pdf.PdfDocument(p) for p in paths]
    encoder=ort.InferenceSession(str(ROOT/'public/vision/regions.onnx'),providers=['CPUExecutionProvider'])
    features,hashes,keys=[],[],[]
    for src,target,page,slot in panels():
        sheet=docs[src][page-1]
        photos=[]
        for o in sheet.get_objects(filter=[pdf.raw.FPDF_PAGEOBJ_IMAGE]):
            l,b,r,t=o.get_bounds()
            if r-l<140 or t-b<90:
                continue
            if not src:
                pos=2*round((465-(b+t)/2)/150)+1+int(l>270)
                if pos!=slot:
                    continue
            photos.append((round(-t/12),l,o))
        if src:
            photos=sorted(photos,key=lambda x:x[:2])[slot-1:slot]
        if len(photos)!=1:
            raise ValueError((page,slot,len(photos)))
        photo=photos[0][2].get_bitmap().to_pil().convert('RGB')
        if preview:
            photo.save(preview/f'{src}-{target}.png')
        x=np.asarray(photo.resize((224,224),Image.Resampling.BILINEAR))
        digest=hashlib.sha256(x.tobytes()).hexdigest()
        x=((x/255-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype('float32')
        z=encoder.run(['472'],{encoder.get_inputs()[0].name:x})[0].ravel()
        features.append(z/np.linalg.norm(z))
        hashes.append(digest)
        keys.append([src,target,page,slot])
    if len(set(hashes))!=len(keys):
        raise ValueError('Repeated photograph')
    np.savez_compressed(DATA/'girder_views.npz',x=features,hashes=hashes,keys=keys)

if __name__=='__main__':
    extract([Path(p) for p in sys.argv[1:3]], Path(sys.argv[3]) if len(sys.argv)>3 else None)
