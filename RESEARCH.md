# BridgeGuard ML validation protocol

Open /research for a software-only experiment. The selector and the inspection studies solve different problems. The former routes passage classifiers on vibration features. A correct passage call does not validate a structural diagnosis. The latter studies predict recorded findings at inspection. None estimates collapse or time to failure.

## Reproduce the audit

Use Python 3.12 with the numerical package versions recorded in src/lib/researchAudit.json and run the following from the repository root.

    python ml/research_audit.py
    node --test tests/*.test.mjs
    npm ci
    npm run build

Use Node 24 for direct TypeScript tests. The script imports the original feature mapping and calibration optimizer. It checks full refits against the frozen probabilities, checks site disjointness and reruns imputation, scaling, logistic fitting and calibration for every omitted feature group. It writes only researchAudit.json. Minor floating point differences between libraries are possible.

Inspect the exported JSON for the input digest, versions, seed, all test predictions, chosen threshold and screened metrics. Export CSV for the visible rows. Differences are model Brier minus training prevalence Brier. For the uncertainty interval, draw the original number of sites uniformly with replacement, retaining all rows per draw. Compute the paired mean loss difference across those rows for 5,000 draws. Report percentiles 2.5 and 97.5. This analysis conditions on the fitted model and available sites. It does not quantify individual uncertainty, account for correlated roads or establish calibrated safety probabilities.

## Before inspecting new outcomes

1. Freeze the release revision, outcome definition, inclusion rules, sites, threshold and comparison metric in a dated record. Reserve untouched regions and keep related bridges together. The original highway checks reuse 16 bridges in opposite directions. Do not pool them.
2. Reconcile aliases across all project files and RTI sources. A second reviewer should check labels and source pages. Exclude identifiers of applicants and personal or restricted records from all exports and commits.
3. Use the /research template for current findings. The local evaluator rejects repeated identifiers and known inspection calibration sites. It cannot certify name matches or independence across sources. The primary comparison includes all accepted rows against the frozen prevalence baseline. Report misses and false alarms at 0.5. Any slider tuning is exploratory and requires another holdout.
4. Use /crack-history for dated untreated measurements. Run python ml/train_followup.py path/to/private.csv locally after evidence review. Require matching crack, component, method, documented repair coverage, later engineer outcome and separate train, calibration and external sites with both classes. Three sites cannot meet even this minimum. Do not treat missing records as stable or automatically promote a fit.

## Screening and compatibility

The individual calculator and POST /api/inspection-risk?mode=screen with structural form withhold estimates for imputed age, extrapolation or fewer than two examples of the form. This conservative display rule is unvalidated. Report coverage alongside conditional performance. Default API scoring remains available for replay. Calibrated responses include additive log-odds contributions and intercept. Applying the logistic function to their sum recovers the displayed estimate. These are associations only.
