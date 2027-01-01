"""Frozen-model negative control. Exhaustive within-state photo reassignment."""
from itertools import permutations
import json
import numpy as np
if __package__:
    from .train_fusion import ROOT, samples
else:
    from train_fusion import ROOT, samples


def pairing_report():
    rows, x = samples()
    model = json.loads((ROOT / "src/lib/fusionModel.json").read_text())
    study = json.loads((ROOT / "src/lib/fusionStudy.json").read_text())
    selected = [i for i,r in enumerate(rows) if r["group"] == "Holdout"]
    cases = [rows[i] for i in selected]
    if len(set(r["site"] for r in cases)) != 11 or len(cases) != 11:
        raise ValueError("Expected the original 11-site holdout")
    photo = x[selected] @ model["weights"] - model["imageCenter"]
    geometry = np.log([[r["length"]/r["spans"], r["spans"]] for r in cases])
    fixed = model["bias"] + (geometry-model["geoCenter"]) @ model["geo"]
    original = {r["site"]:r for r in study["cases"] if r["group"] == "Holdout"}
    blocks = []
    losses = np.zeros(1)
    for state in sorted(set(r["region"] for r in cases)):
        idx = [i for i,r in enumerate(cases) if r["region"] == state]
        group = [cases[i] for i in idx]
        y = np.array([r["label"] for r in group])
        scores = 1/(1+np.exp(-(fixed[idx,None]+photo[idx][None,:])))
        np.testing.assert_allclose(scores.diagonal(),[original[r["site"]]["combined"] for r in group],atol=1e-10,rtol=0)
        order = np.array(list(permutations(range(len(group)))))
        per_assignment = scores[np.arange(len(group)),order]
        err = ((per_assignment-y)**2).sum(axis=1)
        losses = (losses[:,None]+err[None,:]).ravel()
        blocks.append(dict(region=state,sites=[r["site"] for r in group],scores=scores.tolist()))
    losses /= len(cases)
    actual = float(losses[0])  # first permutation is the original order in every block
    if not np.isclose(actual,study["results"]["Holdout"]["combined"]["brier"],rtol=0,atol=1e-10):
        raise ValueError("Original scores changed")
    return dict(blocks=blocks,actual=actual,mean=float(losses.mean()),assignments=int(losses.size),
                asGood=int((losses <= actual + 1e-12).sum()),
                low=float(losses.min()),high=float(losses.max()))


if __name__ == "__main__":
    report = pairing_report()
    (ROOT/"src/lib/photoPairing.json").write_text(json.dumps(report,indent=2,allow_nan=False)+"\n")
    print({k:v for k,v in report.items() if k!="blocks"})
