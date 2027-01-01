"""Independent post-release photo check. No refitting of the deployed head."""
import hashlib
import json
import sys
from pathlib import Path
import numpy as np
if __package__:
    from .train_fusion import ROOT, DATA, samples, fit, read
else:
    from train_fusion import ROOT, DATA, samples, fit, read

FILES = {
    'VEPL': ('nxt-VEPL', 'VEPL_-', '4aaec633c11034f4b527fd8fb0a1158d7f1a3692cac408eb4c0114289adc6ab0'),
    'VKEPL': ('nxt-VKEPL', 'VKEPL_', 'c33945a78f1d00eab8cc93f9dc9bd17f046984c084d4aa1db5b6c49194c748e7'),
    'DJHPL': ('nxt-DJHPL', 'DJHPL_-', 'f7ef69c72c19efd111a5fb513b1a2cf0e4cb90a13560470dff2cd7f51e48b6ac'),
    'SVBTC': ('svbtc', 'SVBTC_-', 'b93035986dd145edc7b3171ecfded3002feae54766d657f15e6f24fe50461bf0'),
}
LINK='https://nxt-infra.com/wp-content/uploads/2026/04/'
CACHE=DATA/'nxt_views.npz'

def extract(directory):
    import pypdfium2 as pdf
    from PIL import Image
    import onnxruntime as ort
    encoder=ort.InferenceSession(str(ROOT/'public/vision/regions.onnx'), providers=['CPUExecutionProvider'])
    docs={}
    for k,(file,_,sha) in FILES.items():
        path=directory/(file+'.pdf')
        if hashlib.sha256(path.read_bytes()).hexdigest()!=sha:
            raise ValueError('Different inspection report '+k)
        docs[k]=pdf.PdfDocument(path)
    keys,images,hashes=[],[],[]
    for row in read('nxt_inspections.csv'):
        sheet=docs[row['source']][int(row['page'])-1]
        if row['station'] not in sheet.get_textpage().get_text_bounded():
            raise ValueError('Check chainage')
        panels=[]
        for obj in sheet.get_objects(filter=[pdf.raw.FPDF_PAGEOBJ_IMAGE]):
            l,b,r,t=obj.get_bounds()
            if r-l>132 and t-b>85:
                panels.append((round(-t/12),l,obj))
        # Same overview position at every crossing.
        photo=sorted(panels,key=lambda p:p[:2])[0][2].get_bitmap().to_pil().convert('RGB')
        x=np.asarray(photo.resize((224,224),Image.Resampling.BILINEAR))
        hashes.append(hashlib.sha256(x.tobytes()).hexdigest())
        x=((x/255-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype('float32')
        z=encoder.run(['472'],{encoder.get_inputs()[0].name:x})[0].ravel()
        images.append(z/np.linalg.norm(z))
        keys.append(row['source']+'-'+row['page'])
    np.savez_compressed(CACHE,keys=keys,hashes=hashes,x=images)

def audit():
    raw=(ROOT/'src/lib/fusionModel.json').read_bytes().replace(b'\r\n',b'\n')
    if hashlib.sha256(raw).hexdigest()!='e6fe3e03d9c6cc16954563d45a72044814ce20e5c9f32727d5fac1aadff1dd75':
        raise ValueError('Use the frozen v1 head')
    model=json.loads(raw)
    previous,x=samples()
    with np.load(CACHE,allow_pickle=False) as cache:
        z=cache['x'].astype(float)
        keys=cache['keys'].tolist()
        hashes=cache['hashes'].tolist()
    if len(set(hashes))!=len(z) or set(hashes).intersection(r['digest'] for r in previous):
        raise ValueError('Repeated view')
    rows=[]
    for key,r in zip(keys,read('nxt_inspections.csv'),strict=True):
        if key!=r['source']+'-'+r['page'] or r['label']!='1':
            raise ValueError('Manifest changed')
        rows.append(dict(site=r['source']+' '+r['station'],region=r['region'],group='Replication',
            length=float(r['length']),spans=int(r['spans']),label=1,page=int(r['page']),panel=1,
            inspection=int(r['page']),finding=r['finding'],side=r['side'],material=r['material'],
            source=LINK+FILES[r['source']][1]+'Technical-DD-Report.pdf#page='))
    if len(set(r['site'] for r in rows))!=len(rows) or set(r['site'] for r in rows)&set(r['site'] for r in previous):
        raise ValueError('Check site overlap')
    # Recreate the original ablations on development data only. Verify parity
    # with the frozen head and use its saved coefficients for the final scores.
    scores,_=fit(previous+rows,np.vstack((x,z)))
    geo=np.log([[r['length']/r['spans'],r['spans']] for r in rows])
    logits=model['bias']+z@model['weights']-model['imageCenter']+(geo-model['geoCenter'])@model['geo']
    frozen=1/(1+np.exp(-logits))
    np.testing.assert_allclose(frozen,scores['combined'][len(x):],atol=1e-7)
    summary={}
    for k,v in scores.items():
        values=frozen if k=='combined' else v[len(x):]
        summary[k]=dict(n=len(rows),positive=len(rows),miss=int(sum(values<.5)),fp=None,
                        brier=float(np.mean((1-values)**2)))
        for row,value in zip(rows,values,strict=True):
            row[k]=float(value)
    for r in rows:
        r['outside']=any(v<a-1e-8 or v>b+1e-8 for v,a,b in
            zip([r['length']/r['spans'],r['spans']],*model['bounds']))
    return dict(results=summary,cases=rows)

if __name__=='__main__':
    if len(sys.argv)>1:
        extract(Path(sys.argv[1]))
    result=audit()
    (ROOT/'src/lib/fusionReplication.json').write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
    print(result['results'])
    print([(r['site'],round(r['combined'],3),r['outside']) for r in result['cases']])
