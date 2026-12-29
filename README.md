# BridgeGuard ML

## Software-only scope

BridgeGuard ML covers the workspace, model assessment and inspection records. No device integration is planned. The simulator is a deterministic software demonstration. User additions are local to IndexedDB in this browser. Export logs and the register as CSV or print a bridge report to PDF before clearing storage. Map tiles come from OpenStreetMap on request.

The workspace uses the frozen 20-record logistic fit in fieldChecks.inventory.previous with assessment age and log(length / spans). Its percentage measures the model's tendency to flag a recorded girder defect. It is uncalibrated and cannot establish failure risk or safety. Comparison values are sensitivity checks. Survey map positions are transcribed from the 2013 JICA report for a subset with usable coordinates. The deck model screens for wide cracks independently. The photo model requires human confirmation of visible damage and distinguishes crack from concrete loss. Single crops are experimental.

The browser photo encoder is the [ONNX Model Zoo MobileNetV2](https://github.com/onnx/models/tree/main/validated/vision/classification/mobilenet) opset 12 with the final classifier removed. ONNX Runtime Web 1.22.0 WASM runs locally. Licenses and model notes are in public/vision. Existing training data and model coefficients remain unchanged.


BridgeGuard ML demonstrates vibration monitoring with a Next.js dashboard and a Flask classifier. The classifier detects train passage. Structural condition scores elsewhere in the UI are simulation heuristics. Neither output establishes bridge safety.

## Damage research on Indian bridges

The Evidence page at /prediction runs the exported logistic models on held-out records. /api/damage-validation returns scores, class counts and source pages. These exploratory tests cannot establish structural safety. The original Chambal and passage studies remain separate.

### Sources and reproduction

* [JICA India visual inspection appendix](https://openjicareport.jica.go.jp/pdf/12150884_02.pdf) provides 25 bridge sheets dated November 2013 and the labelled damage photographs. Page numbers use PDF pagination.
* [JICA road and railway survey](https://openjicareport.jica.go.jp/pdf/12288031_01.pdf) provides the separate 2016 field cohort. Tables 3.7.2, 3.7.4 and 3.7.5 and the corresponding individual records cover concrete girders. Steel structures were excluded. The construction year 1960 follows the summary table for the five bridges built during 1958–60.

Run `python ml/train_girder.py` and `python ml/train_photos.py` from the root after installing ml/requirements.txt. The derived datasets are included. To rebuild photo descriptors, install pypdf==6.21.4 and Pillow==13.0.0 and run `python ml/extract_textures.py path/to/12150884_02.pdf`. The original photos are not redistributed. Run `python -m unittest discover -s tests`.

### Girder screening

One record per bridge in ml/data/girder_inventory.csv. A positive label means reported material defects of girder concrete including cracks, exposed reinforcement, honeycombing or spalling. Negative means no such report, including cases with cable, deformation or other problems. It never means a healthy bridge. Labels were manually coded from general and detailed observations. Two training labels were corrected after preliminary scoring when the detailed sheets at pages 41 and 53 revealed additional defects. Pages 28 and 29 clarify Sadarghat. This is retrospective evaluation with visible source labels, not a blinded trial.

The model uses age at inspection and log mean span only. Missing construction year for Nizanuddin uses the training median age. Scaling and imputation are fitted inside each fold. Class-balanced logistic regression with C=1 and a 0.5 cutoff uses 18 bridges. Leave-one-region-out development predictions, all seven Himachal Pradesh bridges and nine later railway records are separate evaluations. The deployed coefficients exclude both holdouts. Only two later records are negative, five positives share the same feature vector and the two Vasai Creek bridges also share inputs. Count correlated cases cautiously. The model ties the always-positive baseline on both test sets.

### Inspection photographs

The second model distinguishes a sheet labelled for cracks from one labelled for concrete loss, including spalling, peeling and exposed reinforcement. It has no intact class. The page list and photo indices were selected manually from the 2013 detailed defect sheets. Mixed, unrelated and ambiguous pages were not targeted. Diagrams and thin fragments were excluded. Labels apply to sheets, not individual pixels or photos. Some photos show context, repairs or background. There is no independent image annotation.

Six grayscale measurements per image are averaged per sheet. The pipeline uses training-only scaling and equal aggregate weight per training bridge. All selected Uttar Pradesh and Himachal Pradesh images are held out together. Repeated images are checked by decoded RGB hash. Scene, material and camera differences can affect scores. No later-survey image replication has been established. This and the inventory experiment share some bridges, so their counts cannot be pooled.

## Chambal Railway Bridge, India

Run `python ml/damage_study.py` to regenerate the field comparison shown on /prediction. The CSV transcribes the two inspection labels and measured modal frequencies from [Ghosh et al., 2025](https://doi.org/10.1061/JSDCCC.SCENG-1639), figures 3, 6 and 7 and tables 3 and 4. The records are summaries, not raw accelerometer streams. Each row represents one pier. The five modes are features of that pier.

The reference experiment fits a nearest-neighbor baseline on undamaged P-7 alone. P-6 is scored by the largest absolute relative frequency change across the five modes. That descriptive distance has no calibrated alarm threshold. A separate depth-one decision tree fits both labels. Its split describes this pair only. The source already published the difference, so this is a retrospective reproduction.

There are no independent test bridges. The null confusion matrix is intentional. The validation helper groups by bridge and requires both labels in each training fold. Before cross-site use, obtain independent inspection labels, repeated healthy and cracked observations, matched modes and environmental metadata for multiple Indian bridges. Absolute frequencies depend on the structure. Establish site-specific baselines before comparing across sites.

The [Ponneri recording](https://data.mendeley.com/datasets/hh52mhtndg/2) has no verified damage labels. The [IIT Patna concrete dataset](https://data.mendeley.com/datasets/9t3y6hhddk/1) does not establish Indian bridge provenance for individual images. Neither contributes training examples to this experiment.


## Independent evaluation of the Chambal vibration model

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

## Inspection analysis and backups

- The original Ponneri multi-model comparison, training-block selection, saved classifier and scenario coverage remain unchanged. The selected model serves the vibration task across scenarios. The girder, deck, rating and photo tasks keep their own models.
- Run `python ml/calibrate_girder.py` to reproduce the separate sigmoid calibration from held-out training-site predictions. Paired carriageways contribute one site's weight. Frozen labels, coefficients and operational cutoffs stay untouched. The calibration lowered Brier error in two cohorts and increased it in the additional seven records. These are retrospective checks on previously examined cohorts. Do not treat these estimates as collapse probabilities.
- Overview projects the age association separately from crack-width trends. Log at least three dated widths in millimetres for one physical point over 60 days. Any logged repair starts a new series. Forecasts are exploratory. No verified multi-year Indian deterioration series was available for independent testing.
- Run `python ml/expose_regions.py` with ONNX installed to reproduce the spatial-output graph. The photo overlay uses the original classifier weights on the final 7 × 7 activation grid. It highlights positive evidence for the predicted type in a confirmed damaged crop. The available labels do not establish pixel-level accuracy.
- Cloud supports manual encrypted snapshots to a synced folder or a private S3-compatible object. Choose a new object key for each backup. Use short-lived HTTPS PUT and GET links for that key, with CORS allowing the app origin and Content-Type application/octet-stream. Keep links private. The file format uses BGM1, 16 salt bytes, 12 IV bytes and AES-256-GCM authenticated ciphertext. The browser derives the key using PBKDF2-SHA256 with 600,000 iterations. The app stores no passphrase and cannot recover a lost password. A verified restore replaces this browser's workspace after confirmation. There is no central account or background sync.
Run node tests/workspace.cjs <site-url> <confirmed-damage-photo-path> with Playwright installed for a browser smoke test. Set CHROME_PATH to use a local Chrome binary. The test intercepts cloud traffic and uses a fresh browser profile.

## Dynamic train passage selector

Open /prediction#selector. The 132 contexts describe 11 bridge forms, 3 traffic levels and 4 environments. Only SCN_001 and SCN_009 are associated with one Indian recording. They are timing proxies, and using them as class labels would leak the answer. All other scenarios lack matched field data. The demo explicitly identifies transfers from Ponneri. Changing a context with no new evidence does not force a different winner.

Reproduce with `python ml/build_passage_selector.py` and `node --test tests/routing.test.mjs` (Node 24). The original fixed classifier and explanation API remain available. The four candidates use the original training settings and 24 features. Training uses seconds 0–32. The 12 out-of-fold predictions come from holding out paired blocks of ambient and passage signals, retaining baseline seconds 0–20 in each fit. No simulated labels are used. A candidate's local score averages its passage recall and ambient recall, with inverse (1 + RMS distance) weights in asinh-transformed baseline z scores. Ties favor agreement with the other model outputs, then the original order.

The single-event test replays 20 subsequent seconds from [Benny Raphael, IIT Madras, Ponneri Bridge, version 2](https://data.mendeley.com/datasets/hh52mhtndg/2). The selector chose Decision Tree on 5 windows and Logistic Regression on 15. It matched 20 timing labels, tying the original classifier. The recording is already known to the project. These are retrospective checks of train passage only, without independent bridges, damage validation or proven winners across all 132 contexts.

POST /api/scenario-prediction with scenario_id and features (24 nonnegative measurements using the original channel names). When matching references are absent, unobserved scenarios default to the original classifier. Set transfer to true to opt into experimental local selection on these combinations. The dashboard defaults to transfer for the named Ponneri replay only. Uploaded query CSV files reset that option. UI calculations run locally using the same inference function as the endpoint.

Optional references are an array of objects with scenario_id, recording, label (0 or 1) and features. Use field measurements with the original sensor layout. Only matching rows rank candidates. Each class needs at least two independent recording IDs. Recording weights are normalized per class. Matching rows tune selection and cannot count as test results. The caller must verify recording provenance, input compatibility and separation from queries. The derived feature window migration now uses SCN_009 for heavy traffic. Existing SQLite files are unchanged and are not used for fitting or routing.

## Independent vibration evidence

See /prediction#independent for the evidence table, source links and 132-row coverage export. The additional measurements are study summaries. They cannot be substituted for one-second Ponneri-compatible inputs. The 400 Hz Mumbai flyover observations in Indian Roads Congress Paper 740 (2025), Table 3 are from road traffic. The Kalka–Shimla railway studies report modes and disagree about bridge 541's second transverse mode. The site displays both published values. Monitoring descriptions for Gadwal 375, Anji Khad and Bogibeel are leads only. No independent Indian train crossing qualified in this search.

The search included DataCite, Mendeley Data, Zenodo, Figshare, Indian Railways, Indian Roads Congress reports and field studies. Versions 1 and 2 of Benny Raphael’s IIT Madras [Ponneri dataset](https://data.mendeley.com/datasets/hh52mhtndg/2) (CC BY 4.0) are one crossing. Run `python ml/build_exclusions.py` to regenerate the 53 derived vectors used solely for overlap detection. The check uses all 24 measurements at six significant digits. Renamed duplicates can be caught, but resampling or modification can evade this check.

The separate test CSV replays the frozen selector in transfer mode where applicable, without access to uploaded labels, selection references or other test rows. It compares the original logistic classifier per bridge and scenario. Class-specific rates require observations of the corresponding class. Balanced accuracy requires both labels. Verify the provenance, units, channel configuration, site identity, timing labels and scenario metadata independently. Results are local and never increase verified coverage. No existing training data or fitted coefficients changed.

## Portable screening

The separate /portable page and /api/portable endpoint leave the original dynamic passage selector intact. Rebuild with `python ml/train_portable.py` from the repository root and test with `node --test tests/*.mjs` on Node 24. The fitted classifiers are experimental. Both tasks compare logistic regression, a decision tree, random forest and a linear SVM by pooled out-of-fold balanced accuracy. Development labels determine the winner. Prior test results informed the redesign, so repeated comparisons are exploratory. There is no per-scenario winner claim.

### Geometry

The target is a reported girder defect. Features are age at inspection, log mean span and log span count. Fit on 17 Indian bridges, holding out one region at a time. The Delhi record has no construction year. Within each fold, fill its missing age using only the training median. Additional candidates include age-constrained trees and regularized logistic regression. The latter won with 50% balanced accuracy, no better than a constant prediction in development.

The original eight traffic-linked bridges, nine survey records and seven regional checks remain outside training. Matches rose from 13 to 17 out of 24. False alarms rose from one to seven. Five additional sites from [JICA section 3.7](https://openjicareport.jica.go.jp/pdf/12288031_01.pdf#page=85) are separate in ml/data/portable_additions.csv. Page numbers are PDF pages. Use the detailed inspection findings, counting section loss and girder web cracks, excluding minor surface rust. LC 2/X is counted once for both directions (summary also calls it 2/A). Omit Delise due to conflicting years, Tilak due to section-specific spans and Vaitarna due to replacements and unclear girder findings.

The model matched 1/5 on the additions against a constant positive baseline of 3/5. Total 18/29 against 16/29, with nine false alarms and two misses. Removing the regional checks leaves 13/22 against 15/22. The northeastern reports concern major damage and several records share corridors. These results do not establish reliable generalization or safety.

[Traffic counts from JICA Table 4.2.3](https://openjicareport.jica.go.jp/pdf/12150884_01.pdf#page=63) represent one weekday per site in February 2014. Both vehicles and passenger-car units are transcribed in ml/data/portable_traffic.csv. The earlier [bridge surveys](https://openjicareport.jica.go.jp/pdf/12150892_02.pdf) provide geometry and findings. The app groups daily vehicles below 10,000 as light, 10,000 through 24,999 as moderate and the remainder as heavy for exploratory analysis only. Five approximate catalog matches use scour or coastal context with a source per row. No synchronized exposure is claimed. Perumba uses a later river study as a proxy for exposure. No scenario has enough independent verification. Traffic and exposure never enter prediction.

### One-axis vibration

[Benny Raphael, IIT Madras, Ponneri Bridge, version 2, CC BY 4.0](https://data.mendeley.com/datasets/hh52mhtndg/2). Remove the mean per complete one-second window at 600 Hz. Use the unlogged RMS relative to the median of 20 quiet seconds and log absolute peak relative to RMS. The ratios cancel a constant channel gain. Fit on six axes at seconds 1–32 with paired validation blocks held out simultaneously across channels. Each two-second training block contributes three overlapping windows at offsets 0, 0.5 and 1 second. No overlapping samples straddle validation blocks. This gives 288 training windows from the original event. The remaining two axes of instrument 3 supply their own quiet reference. Score each on seconds 33–52 against the original train timing proxy. Results improved from 18/20 and 15/20 to 19/20 on each, against 15/20 always ambient. Each axis had one false alarm. These channels share one event. There is no independent crossing or evidence of sensor equivalence beyond this recording. Unpaired frequency, temperature and damping summaries remain descriptive.

POST /api/portable with task geometry and features age, metres and spans, or task vibration and features rms, peak and ambient. For a raw one-second array pass samples and features.ambient in vibration mode. The browser accepts a CSV with one acceleration column, 20 quiet seconds and one query second in the same units. GET returns the 132-row proxy coverage export.

### Geometry review and Studio audit

The class-balanced logistic second opinion keeps the original C of 0.25 and adds [CRRI Thamirabarani](https://nhai.gov.in/nhai/sites/default/files/2020/04CRRIReport.pdf) as one site. Pages 12, 16 and 47 document 26.4 m spans and web cracks on both carriageways. The length proxy is 15 spans times 26.4 m. Unknown ages use the training fold median. Leave-one-region-out balanced accuracy was only 34.6%. The vibration model and scenario selector are unchanged. A [Ponneri study](https://www.frontiersin.org/journals/built-environment/articles/10.3389/fbuil.2019.00148/full) describes 31 crossings, with data available on request. None were counted as additional events.

Three more case checks are sourced in ml/data/portable_cases.csv. Rudramata uses 10 nominal 16.8 m spans, although JSCE estimates 120 m overall. Its earthquake setting differs from routine inspection. Palarivattom uses the original 632 m project account with 19 spans. Other sources describe a longer flyover. Tilak is limited to the 55 m Western Railway section with three documented spans. These are retrospective stress tests. The original matched one and the balanced model missed all three. Across 32 checks each matched 19 compared with a constant positive baseline of 18. The balanced model traded seven fewer false alarms for seven more misses.

For geometry, use the API disposition field. A review means the models disagree. The prediction field keeps the original binary output for compatibility. The secondOpinion field contains the balanced model response. Of 32 cases, 14 require review. Of 18 agreements, three were false alarms and three missed defects. No deferred cases count as correct.

Studio is a separate frozen screening model. Its raw score at 0.5 matches 21/31 across seven geographic, nine external, seven regional, five added and three case checks, including five false alarms and five misses. A constant positive prediction matches 18/31. The sets overlap the portable study and should never be pooled with it. These labels describe girder findings with varying specificity. They cannot measure structural failure probability or validate simulator health scores.

## Inspection probability audit

Open /inspection-risk. Rebuild with `python ml/train_inspections.py` and run `node --test tests/*.mjs`. GET /api/inspection-risk returns coefficients, partitions, sources and outcomes. POST accepts study (defect, deterioration, reverse), age (years or null), length (metres) and spans (required for defect). The returned probability concerns the recorded finding at inspection. Future risk remains null. These studies never change operational flags.

**Defect.** Fit on 25 Indian inventory records from 2013, one Thamirabarani bridge site and the Delhi Nand Nagri steel girder inspection. Test 16 Western Railway records and four other rail case reports. No test row enters fitting, scaling or imputation. Some sites appeared in earlier project research. The technical case reports deliberately describe damage and cannot estimate population prevalence. A negative means no qualifying girder finding in that inspection. It does not establish a sound bridge. The Nand Nagri count follows p. 7 (21 spans), although the arrangement on p. 8 sums to 22. Unknown and contradictory ages use the development median. Bilaspur uses manufacture as an age proxy. Kiul uses superstructure age at distress classification. Count adjacent lines as one observation for Bilaspur and Kiul. Mahi uses the 1994 diagonal crack and clear span sum. Never treat the later repairs as separate test bridges.

**Deterioration.** Transcribed [NH54](https://openjicareport.jica.go.jp/pdf/12309035_01.pdf#page=203) and [NH51](https://openjicareport.jica.go.jp/pdf/12309035_01.pdf#page=278) tables describe current condition. Positive means the survey explicitly reports widespread aging or deterioration of the load-bearing superstructure. Negative means no major damage to those members was described. This coding includes Rongnabak and Mason as deteriorated despite no serious damage. Pavement and railings alone do not qualify. Exclude the temporary crossing and unnamed km 140+690 crossing without dates. Use report year 2018 as an age proxy. Hold out the entire other highway and repeat with roles reversed. These are two tests of transfer within one report. The same 16 bridges appear across directions. Neither estimates the rate of change.

**Protocol.** Fixed logistic regression (C=0.25) using age and log mean span for defects, age and log total length for deterioration. No class reweighting or tuning against audit labels. Compare squared probability error (Brier) with the training proportion assigned to every test record. Defect error was 0.260 vs 0.194. NH54 error was 0.239 vs 0.347. NH51 error was 0.264 vs 0.305. The samples are small, correlated and subject to selection bias. The two corridor tests show poor agreement between predicted and observed rates. No model is established as calibrated.

**Forecast checks.** The logbook tests the existing crack trend using earlier same-point observations after the latest repair. The first three dates must span at least 60 days. At each eligible later visit compare absolute error in mm with the previous reading carried forward, using only predictions within the original horizon. This local replay is separate from external validation.

## Grouped inspection calibration

The inspection dashboard now uses the calibrated research models. Rebuild with `python ml/calibrate_inspections.py` (NumPy, SciPy and scikit-learn). GET /api/inspection-risk?version=calibrated returns the updated studies. For POST add structure to the previous inputs. Use Steel, Prestressed or Reinforced for defect and Slab or Girder for deterioration and reverse. Omitting structure retains the prior version for existing integrations. The original selector, alerts and Studio dial remain unchanged.

The defect model adds log span count and material indicators to log mean span and log(1 + age). The corridor models use slab versus girder, log length and log(1 + age). Structure comes from the inventory design table and linked case descriptions. Steel has only one training example. Mixed prestressed forms use the prestressed category. The Palarivattom extra case uses its original RC girders. The corridor labels are broad descriptions of current deterioration. Missing log age uses the fold median.

For each training site, omit that site before fitting imputation, scaling and logistic regression. Keep paired Mandvi and Rongkhon structures together. Fit a nonnegative slope and offset to the out-of-fold logits by minimizing logistic loss with a quadratic penalty toward the identity transformation. Refit the classifier on all development rows and apply the frozen calibration to the held-out bridges. The previous release already reported these test sets, so this comparison is retrospective. The highway tests reverse training and testing on the same 16 bridges. They cannot be pooled as independent replications.

| Test | Previous Brier | New inputs alone | Calibrated | Constant |
| --- | ---: | ---: | ---: | ---: |
| Girder defect | 0.260 | 0.318 | 0.228 | 0.194 |
| NH54 | 0.239 | 0.210 | 0.179 | 0.347 |
| NH51 | 0.264 | 0.203 | 0.189 | 0.305 |

Calibration improved probability error across these tests but did not establish accurate individual probabilities. At 0.5, defect classification dropped from 12 to 11 correct out of 20. The railway case reports contain only positives. Three additional positive checks stay separate. Rudramata and Palarivattom appeared in earlier research. The unnamed NH51 crossing at km 140+690 lacks construction year and is evaluated with training median age only in the NH54-trained direction.

The 15 observations in ml/data/inspection_history.csv are grouped into six histories with links. Some are summaries, repair events or retrospective accounts. Vasai 73 and 75 share one narrative. Delisle appears as Delise in JICA. The reports lack consistent intervals and matched measurements on the same member over time. History rows are excluded from both fitting and evaluation as independent samples. No future deterioration rate or safety recommendation follows from these scores.

## Material evidence and state-disjoint evaluation

Open /materials or GET /api/materials. Run `python ml/train_materials.py` from the project root with NumPy, SciPy and scikit-learn. The generated JSON includes out-of-fold predictions and separate full-sample parameters for reproducibility. Only held-out scores appear in the comparison.

Eight JICA bridges from four states supply the two retrospective labels. Training uses logistic regression with C=0.25, median imputation and scaling fitted separately without each test state. Age in years, natural log of mean span in metres, median radar cover in mm, median rebound strength estimate in MPa and documented previous work enter the combined fit. Two bridges have no usable hammer values. Zero for previous work means undocumented in JICA tables 4.1.2–4.1.4. It does not establish absence. Piers and girders contribute different measurements. The same bridge counts once. Each Brier score averages squared errors over the eight bridges.

First-survey girder findings and very serious ratings are distinct outcomes. A sensitivity run changes only Valapattanam’s label based on the later report and repeats every fold. These comparisons use one survey programme and some measurements postdate visual assessment. The study is exploratory and cannot validate calibration or time-to-deterioration. Neither the production selector nor the existing probability models use these experimental fits.

The separate West Bengal case uses the existing inspection models with age 50, overall length 425.44 m, 11 spans and prestressed girders. It was selected from a report on a damaged bridge. Neither deterioration fit covers that age. Component records include source links in the JSON. Core strengths, rebound ranges, qualitative corrosion, measured cracks and subsequent repairs stay separate to prevent treating different methods, sites or future work as comparable baseline predictors.

## Unseen bridges and matched retrofit measurements

Open /transfer or GET /api/transfer. Reproduce with `python ml/train_transfer.py` using the frozen inspectionCalibration.json. Training uses NH51 and NH54 plus NH51 km 140+690. The missing-age fallback fits standardized log length and slab indicator with logistic regression (C=0.25), then estimates regularized sigmoid calibration from leave-one-site-out logits. Separate highway checks repeat the fit and calibration without the whole test road. Two Rongkhon crossings share a site. These are exploratory development checks.

The external NHIDCL Nagaland report (printed pp. 43 and 45–47) provides six previously unused good or poor girder superstructure ratings. Fair ratings, trusses and culverts are excluded. Single span lengths proxy total length. No ages are assumed from narrative descriptions. The frozen models use their training median log ages. Ratings approximate current distress only. The pooled fit orders these girders solely by length. It does worse on the two highway holdouts, so it is research-only.

Karal is a separate positive check using the RCC portion and whole-structure dimensions (IJSEA, vol 4 issue 5, pp. 310–312). At Ratlam the bridge numbering is ambiguous and may overlap existing railway records (IIBE, Tables 4 and 5). Nine paired responses span a strengthening intervention. Reported endpoints are used directly. Changes are 100 times (after divided by before minus one). Ambiguous crack/shear units are excluded. Neither the intervention pairs nor the Kerala follow-up summaries support a forecast of untreated deterioration.

## Dated inspection evidence and one-year deterioration study

Open /follow-up or GET /api/follow-up. Run `python ml/rail_rounds.py` to rebuild the evidence register. The public Ministry of Railways RDSO BS-108 (May 2010) search copy contains peak longitudinal bearing forces on printed pages 9–12, scheduling tables on 117–123 and bridge-specific reviews on 128–140. Original URL https://rdso.indianrailways.gov.in/uploads/BS-108.pdf may return an error. The archive listing is a locator only. The extracted observations are a subset. Join railway, bridge number, span and round to the listed observation month. Direction suffixes and shortened numbers vary across tables. Treat these as bridge-level matches. The report does not consistently identify the same bearing or comparable loading. Reference loads vary. Ambiguous dates and missing round values are omitted. The review of SER 84 DN compares two quarters, leaving no later outcome after those inputs. An exception to a stress limit on SER 206 DN is not a dated change label. No review was assumed to prove an untreated interval.

The separate proposed study uses one prespecified marked crack per canonical Indian bridge site. Before importing records, independently verify source documents, merge aliases, confirm identical locations and methods, exclude any repaired site through follow-up and lock separate train, calibrate and external cohorts by site. Source fields are references for human review. The script cannot authenticate documents or resolve aliases. Use IN, yes for both verification flags, YYYY-MM-DD dates, and stable or worse as the engineer's comparison with the second visit at 365 ± 30 days. This is a proposed evaluation window. It is not an engineering standard.

Run `python ml/train_followup.py path/to/verified.csv` using the supplied header. With no file the empty template produces a blocked result. Training uses second width, annualized width change and log elapsed days with standardized regularized logistic regression. A separate logistic fit calibrates scores on the calibration cohort. External evaluation reports Brier error against training prevalence, average estimate, observed frequency, false alarms and misses at 0.5. Each cohort needs both outcomes. Passing this mechanical check cannot establish adequate sample size, calibration or safety. No forecast is automatically promoted. No field data met these requirements. Unit-test fixtures test program behavior only.

## Indian crack evidence and pre-repair screening

Open /crack-history for six source-linked case summaries and a local CSV checker. The evidence in src/lib/crackEvidence.json is separate from the training template. Neither the Assam wall changes nor Visakhapatnam load responses supply absolute crack histories. Tundla stability lacks two linked widths. Varsova provides a width range. Palarivattom reports counts. Nand Nagri combines different panels. None has a complete verified repair-free sequence with a subsequent dated engineering assessment.

The current template adds crack_id, measurement_method, repair_log_start and repair_log_end. Use canonical bridge identifiers and the same marked crack and method for both visits. The repair record must cover the first visit through the assessment with no intervening repair. Do not infer this from silence. The browser checks supplied fields without uploading them and does not verify documents. Review source identity, treatment, matching and comparable measurement conditions manually. Use the updated template when migrating older rows. Run python ml/train_followup.py for the empty study or pass an independently reviewed CSV as the argument. No real-world model is fitted when outcomes are unavailable.

## Lumding–Silchar source review

Open /lumding to inspect the source register, filter bridges and download separate draft requests. No requests were sent. Use the project title and bridge numbers alongside CNP 2256 because the sponsor entries conflict. The RITES prospectus identifies the Geoconsult India collaboration. The NFR 2025–26 itemised works list is a mirrored copy. Item 755 is a joint sanction for works involving two bridges. Section spending is aggregated and the final year is partial. These are research leads only.

The public summaries do not establish two comparable dated widths for the same marked crack, complete maintenance coverage through a later inspection, or a subsequent outcome. The register contains no training examples. Do not interpret the two change magnitudes as consecutive observations. Preserve original records separately and reconcile bridge aliases before assigning cohorts. Each bridge enters only one group. The proposed one-year model needs both stable and worsening outcomes in each group. The three named bridges alone cannot satisfy this design. Run python ml/train_followup.py with NumPy and scikit-learn to verify the empty cohort. Never infer treatment status from reported spending.
