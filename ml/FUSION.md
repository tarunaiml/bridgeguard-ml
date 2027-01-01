# BridgeGuard ML · Photo and inspection screening v1

In Photo lab, select the matching concrete bridge, upload an unannotated side or underside view, keep zoom at 1× and run the multimodal screen. Inference runs locally in the browser. Saving is optional. The saved view includes a readable score decomposition and geometry snapshot. The independent crack-versus-concrete-loss classifier still requires visible damage. Its activation map only explains the crop classifier. This experiment never triggers an alert or changes the 132 scenario routes.

## What the target means

The target is a recorded concrete girder defect at inspection time. One overview is weak evidence. The reported defect can be outside that view. An explicit Nil on the girder row can coexist with problems in other members. Neither label establishes serviceability, future failure or the precise position of damage.

- [JICA survey appendix](https://openjicareport.jica.go.jp/pdf/12150884_02.pdf). Link girder_inventory.csv by inspection page. The extractor lists the overview page and one manually chosen occupied photo panel for each of 23 structures. Panels count from the top left across the grid, including vacant slots. We exclude Kaliabhomora and Borim because offsets do not provide clear negative observations. No defect-detail pages supply model inputs.
- [NHIT public filing](https://nhit.co.in/pdf/communication-to-stock-exchange/NCDs/3%20DRHP_20220930233003.pdf). The 15 NH44 structures are listed by physical PDF page, side and chainage in nh44_photos.csv. Count photo slots in reading order. These cases were selected for recorded findings. They can expose misses but cannot test specificity. Some views are distant or partially obstructed.

There are 38 unique image digests for 37 sites. Images are selected manually with the records available. This is a retrospective evaluation. Earlier studies in this repository used some of these sites. The new head uses a frozen generic encoder and does not use any earlier fitted damage score. Mandvi's two structures stay together and have one site's total training weight. Only 11 sites enter fitting (9 positive, 2 negative). All 11 Kerala and Himachal Pradesh sites and the separate 15 Maharashtra sites are excluded from training, centering, scaling and class weighting. Other than photo pixels, the predictors are log mean span and log span count. No bridge age, site ID, notes, condition labels or engineer recommendations enter inference.

## Training and interpretation

MobileNetV2 encodes a 224 x 224 RGB image into a unit vector with 1,280 entries. Use weighted training means and divide each centered block by its root mean squared distance from the center. Fit balanced logistic regression with C = 1 for each of the photo, geometry and combined models. The reference baseline is the training positive share by site. Scores use a fixed 0.5 comparison cutoff. Each displayed contribution averages the score change over all six orders of introducing the photo and two geometry features from their training means. These changes add up to the score before rounding. They are model explanations, not physical causes. Browser resampling may differ slightly from Pillow.

The combined model flagged every held-out site, including all three controls. Its Brier loss on the 11 JICA sites was 0.1955 versus 0.1962 for records alone and 0.2066 for prevalence. On the positive-only NH44 cases it scored 0.0385 versus 0.0331 for prevalence. Lower losses are better. These results do not show improved decisions over the baseline. Do not set a new threshold on these cases or present the uncalibrated score as a risk percentage.

## Reproduction

From the project root use Python 3.12 with the project's numpy, scipy and scikit-learn versions. Run `python ml/train_fusion.py` to rebuild the two JSON files from girder_views.npz. Run `python -m unittest discover -s tests -p test_fusion.py` and `node --test tests/fusion.test.mjs`. The evaluation tests replace the held-out inputs and outcomes to check that exported coefficients cannot depend on them.

Optional extraction from the exact survey PDFs requires pypdfium2 5.14.0, Pillow 13.0.0 and onnxruntime 1.23.2. Run `python ml/extract_girder_views.py JICA.pdf NHIT.pdf`. Expected PDF digests are pinned in the extractor. The existing regions.onnx SHA-256 is 35255a3b168e5124fc99cbecd3aaab19b7cfc59818a3d8c04bee6dab9a5f0cf4. Only derived features, digests and page references are added to the project. No source photos are redistributed.
