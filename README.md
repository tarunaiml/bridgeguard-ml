# BridgeGuard ML

BridgeGuard ML demonstrates vibration monitoring with a Next.js dashboard and a Flask classifier. The classifier detects train passage. Structural condition scores elsewhere in the UI are simulation heuristics. Neither output establishes bridge safety.

## Chambal Railway Bridge, India

Run `python ml/damage_study.py` to regenerate the field comparison shown on /prediction. The CSV transcribes the two inspection labels and measured modal frequencies from [Ghosh et al., 2025](https://doi.org/10.1061/JSDCCC.SCENG-1639), figures 3, 6 and 7 and tables 3 and 4. The records are summaries, not raw accelerometer streams. Each row represents one pier. The five modes are features of that pier.

The reference experiment fits a nearest-neighbor baseline on undamaged P-7 alone. P-6 is scored by the largest absolute relative frequency change across the five modes. That descriptive distance has no calibrated alarm threshold. A separate depth-one decision tree fits both labels. Its split describes this pair only. The source already published the difference, so this is a retrospective reproduction.

There are no independent test bridges. The null confusion matrix is intentional. The validation helper groups by bridge and requires both labels in each training fold. Before cross-site use, obtain independent inspection labels, repeated healthy and cracked observations, matched modes and environmental metadata for multiple Indian bridges. Absolute frequencies depend on the structure. Establish site-specific baselines before comparing across sites.

The [Ponneri recording](https://data.mendeley.com/datasets/hh52mhtndg/2) has no verified damage labels. The [IIT Patna concrete dataset](https://data.mendeley.com/datasets/9t3y6hhddk/1) does not establish Indian bridge provenance for individual images. Neither contributes training examples to this experiment.


## Independent damage evaluation

The Evidence page at /prediction lists historical Indian inspections. The additional records in src/lib/indiaInspections.json are manual summaries of the linked reports. Their labels describe a selected observation, not a whole-bridge diagnosis. They have no paired five-mode measurements and are excluded from all fitting and scoring. Sonai's analytical vibration periods are excluded as well.

Run `python ml/external_damage.py reviewed.csv` only with independently reviewed Indian field data using the schema in ml/data/chambal_piers.csv. Check source authenticity, consistent bridge identities, sensor direction, comparable modal ordering, operating conditions and the independence of inspection labels before use. Both classes are needed for sensitivity and specificity. The script fits only on Chambal, rejects overlapping bridge names and copied training vectors, and reports per-bridge counts. It cannot verify physical equivalence, detect all aliases or certify safety. Keep external cases out of model selection.

## Run locally

From the repository root, use Python 3.12 and Node.js 22 or later. In PowerShell run

```powershell
py -3.12 -m venv .venv
.venv\Scripts\python -m pip install -r ml/requirements.txt
.venv\Scripts\python backend/app.py
```

In a second terminal run `npm ci` and `npm run dev`. Open http://localhost:3000. The Next.js routes use http://127.0.0.1:5000 unless FLASK_API_URL is set.

## Reproduce the results

Keep the Ponneri 8 am XLSX workbook under `ml/data/Vibration data - Ponneri Bridge - Local Train 8 am/`. With the environment activated, run

```powershell
python ml/train.py
python ml/evaluate.py
python -m unittest discover -s tests
npx tsc --noEmit
```

Training replaces both model bundles. Evaluation reloads the saved classifier and checks its confusion matrix without writing files. Keep the two Flask entry points in sync for the standalone backend and ml/api deployments.

## What the scores measure

Eight channels provide RMS, absolute peak and variance per one-second window. Passage labels are assigned by time from 27 seconds inclusive to 38 exclusive. Only use this annotation for the corresponding recording.

* Windows 0–20 define the ambient normalization and remain in every fit.
* Within training, three folds each hold out two adjacent ambient windows from 21–26 and two adjacent passage windows from 27–32. Mean F1 selects the classifier, breaking ties by declaration order. Isolation Forest is a separate benchmark.
* The final fit uses windows 0–32. Windows 33–52 measure performance later in the same recording. These windows appeared in previous experiments and share the same train event. Independent validation requires entire unseen crossings, with separate labels for any damage assessment.

## Prediction API

POST a JSON object such as `{"features":{"A1_Acc_1_Y_rms":0.00024}}` to `/api/explain`. Use raw nonnegative features from the names at `/api/model-info`. Missing inputs use training means and appear in `imputed_features`. Logistic contributions sum with the base value to the passage log odds. The passage score is uncalibrated.

Open http://localhost:3000/prediction to replay 20 recorded windows. The fixture in src/lib/ponneriReplay.json contains extracted features and timing labels. The API receives only features.

The simulation maps RMS, peak and squared standard deviation to a single illustrative channel using the demo amplitude scale of 1/1000. The other 21 inputs use ambient means. This proxy is for interaction only. The workbook evaluation uses all 24 measured features.
