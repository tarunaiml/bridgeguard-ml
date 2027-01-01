import test from "node:test";
import assert from "node:assert/strict";
import model from "../src/lib/fusionModel.json" with {type:"json"};
import study from "../src/lib/fusionStudy.json" with {type:"json"};
import {screenGirder, screeningNote} from "../src/lib/fusion.ts";

const x = model.weights.map((_,i)=> (i % 17) / 17);

test("fusion explains the complete score and is invariant to vector scale",()=>{
  const a=screenGirder(model,x,230,10);
  const b=screenGirder(model,x.map(v=>3*v),230,10);
  assert.ok(Math.abs(a.score-b.score)<1e-12);
  assert.ok(Math.abs(a.reference+a.effects.reduce((p,q)=>p+q)-a.score)<1e-12);
  assert.equal(a.outside,false);
  assert.match(screeningNote(a,230,10), /Manual review/);
  assert.ok(screenGirder(model,x,45,1).outside);
  assert.notEqual(screenGirder(model,x,180,10).score,a.score);
  assert.notEqual(screenGirder(model,x.toReversed(),230,10).score,a.score);
});

test("reject blank, corrupt, missing or nonphysical input",()=>{
  for(const invalid of [[],x.map(()=>0),[NaN,...x.slice(1)]])
    assert.throws(()=>screenGirder(model,invalid,100,4));
  for(const pair of [[0,1],[Infinity,1],[12,0],[200,1.5]])
    assert.throws(()=>screenGirder(model,x,...pair));
});

test("each holdout site counts once and absent controls have no false alarm estimate",()=>{
  assert.equal(new Set(study.cases.map(r=>r.site)).size,26);
  for(const group of Object.keys(study.results)){
    const rows=study.cases.filter(r=>r.group===group);
    for(const [key,m] of Object.entries(study.results[group])){
      assert.equal(m.n,rows.length);
      assert.equal(m.fp,rows.some(r=>!r.label)?rows.filter(r=>!r.label&&r[key]>=.5).length:null);
      assert.equal(m.miss,rows.filter(r=>r.label&&r[key]<.5).length);
      assert.ok(Math.abs(m.brier-rows.reduce((n,r)=>n+(r.label-r[key])**2,0)/rows.length)<1e-12);
    }
  }
});
