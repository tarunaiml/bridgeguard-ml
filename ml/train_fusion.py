"""Age-free, site-separated girder screening. Rebuild with python ml/train_fusion.py."""
import csv
import json
from collections import Counter
from pathlib import Path
import numpy as np
from sklearn.linear_model import LogisticRegression

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/'ml/data'
JICA='https://openjicareport.jica.go.jp/pdf/12150884_02.pdf#page='
NHIT='https://nhit.co.in/pdf/communication-to-stock-exchange/NCDs/3%20DRHP_20220930233003.pdf#page='

def read(name):
    with (DATA/name).open(encoding='utf-8-sig') as f:
        return list(csv.DictReader(f))

def samples():
    inv={int(r['inspection_page']):r for r in read('girder_inventory.csv') if r['year']=='2013'}
    ext={int(r['page']):r for r in read('nh44_photos.csv')}
    with np.load(DATA/'girder_views.npz',allow_pickle=False) as data:
        x=data['x'].astype(float)
        keys=data['keys'].tolist()
        hashes=data['hashes'].tolist()
    if len(set(hashes))!=len(keys) or x.shape!=(len(keys),1280) or not np.allclose(np.linalg.norm(x,axis=1),1):
        raise ValueError('Invalid or duplicate photographs')
    if {(s,t) for s,t,_,_ in keys} != ({(0,p) for p in inv if p not in (16,80)} | {(1,p) for p in ext}):
        raise ValueError('Photo manifest does not match survey pages')
    rows=[]
    for (src,target,page,slot),digest in zip(keys,hashes):
        if src:
            r=ext[target]
            name='NH44 '+r['site']
            region='Maharashtra'
            group='External'
        else:
            r=inv[target]
            region=r['region']
            name=r['bridge'].split(' older')[0].split(' newer')[0]
            group='Holdout' if region in ('Kerala','Himachal Pradesh') else 'Development'
            if not int(r['inventory_page']) < page < target:
                raise ValueError('Wrong bridge overview')
        rows.append(dict(site=name,region=region,group=group,spans=int(r['spans']),
            length=float(r['length' if src else 'length_m']),label=int(r['label' if src else 'defect']),
            page=page,panel=slot,inspection=target,digest=digest))
    if len(set((r['site'],r['group']) for r in rows))!=len(set(r['site'] for r in rows)):
        raise ValueError('Site crosses evaluation split')
    return rows,x

def fit(rows,x):
    tr=np.array([r['group']=='Development' for r in rows])
    counts=Counter(r['site'] for r in rows if r['group']=='Development')
    w=np.array([1/counts[r['site']] for r in rows if r['group']=='Development'])
    y=np.array([r['label'] for r in rows])
    # Only the two inventory measurements and a frozen image vector enter the predictors.
    g=np.log([[r['length']/r['spans'],r['spans']] for r in rows])
    blocks=[]
    for values in [x,g]:
        avg=np.average(values[tr],axis=0,weights=w)
        centered=values-avg
        scale=np.sqrt(np.average((centered[tr]**2).sum(axis=1),weights=w))
        blocks.append((centered/scale,avg,scale))
    prior=float(np.average(y[tr],weights=w))
    # Equal site weight per class. Fixed regularization, no test-based selection.
    weights=w/np.where(y[tr],2*prior,2*(1-prior))
    scores={'prior':np.full(len(rows),prior)}
    for key,which in [('photo',[0]),('record',[1]),('combined',[0,1])]:
        z=np.hstack([blocks[i][0] for i in which])
        model=LogisticRegression(C=1,random_state=42,max_iter=1500,tol=1e-9)
        model.fit(z[tr],y[tr],sample_weight=weights)
        scores[key]=model.predict_proba(z)[:,1]
    coef=model.coef_[0]
    photo=coef[:-2]/blocks[0][2]
    record=coef[-2:]/blocks[1][2]
    deployed=dict(weights=photo.tolist(),imageCenter=float(photo@blocks[0][1]),
                  geo=record.tolist(),geoCenter=blocks[1][1].tolist(),bias=float(model.intercept_[0]),
                  bounds=np.exp([g[tr].min(axis=0),g[tr].max(axis=0)]).tolist())
    return scores,deployed

def report():
    rows,x=samples()
    scores,model=fit(rows,x)
    cases=[]
    for i,r in enumerate(rows):
        if r['group']=='Development':
            continue
        cases.append({k:v for k,v in r.items() if k!='digest'}|{k:float(v[i]) for k,v in scores.items()})
    if len({r['site'] for r in cases})!=len(cases):
        raise ValueError('Repeated test site')
    results={}
    for group in ['Holdout','External']:
        results[group]={}
        for key in scores:
            part=[r for r in cases if r['group']==group]
            y=np.array([r['label'] for r in part])
            p=np.array([r[key] for r in part])
            results[group][key]=dict(n=len(part),positive=int(y.sum()),miss=int(((p<.5)&(y==1)).sum()),
                 fp=int(((p>=.5)&(y==0)).sum()) if (y==0).any() else None,brier=float(np.mean((p-y)**2)))
    evidence=dict(sites=len({r['site'] for r in rows if r['group']=='Development'}),
                  photos=len(rows),results=results,cases=cases,jica=JICA,nhit=NHIT)
    return model,evidence

if __name__=='__main__':
    model,evidence=report()
    for name,data in [('fusionModel',model),('fusionStudy',evidence)]:
        (ROOT/f'src/lib/{name}.json').write_text(json.dumps(data,indent=2,allow_nan=False)+'\n',encoding='utf8')
    print(evidence['sites'],evidence['results'])
