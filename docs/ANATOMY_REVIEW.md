# Coronary and Cardiovascular Anatomy: Review, Fixes and SWOT

## 1. What was wrong: "vessels dropping out of the body"

Root causes, found by loading the models and measuring them rather than by eye:

| # | Cause | Effect |
|---|-------|--------|
| 1 | The body shell was `Assets/body4Mesh_1338.glb`, a generic low-poly figure with arms abducted about 45°. It is **not** part of the Visible Human reference frame. | Arm arteries were authored straight down at x = ±3.1, so they ran outside the abducted arms. Leg and neck vessels didn't match its proportions either. |
| 2 | The body, heart and lungs were each **re-normalised independently** (`normalizeAndPlaceGLB` with its own height and centre for each). | The NIH organs lost their shared registration, so the heart, lungs and body drifted relative to each other and to the procedural vessels. |
| 3 | All vessels were hand-placed in an ad-hoc coordinate space. | Nothing tied them to real anatomy. |
| 4 | `VH_M_Heart.glb` contains **no coronary arteries**, only chambers, valves and papillary muscles. Loading it hid the procedural heart. | The coronary arteries **disappeared** once the real heart loaded. The name filter `includes('coronary')` never matched anything. |

**Measured** with an automated containment test (`tools/harness.js --metric`, a ray-parity inside/outside test of every vessel vertex sample against the displayed body shell):

| Version | Vessel sample points outside the body |
|---|---|
| Before | **2,593 / 3,119 (83.1 %)** |
| After (NIH models loaded) | **0 / 4,610 (0.0 %)** |
| After (offline procedural fallback) | **0 / 3,419 (0.0 %)** |
| Female body (NIH models / offline) | **0 / 4,657** / **0 / 3,419** |

## 2. What changed

* **One shared anatomical frame.** Every structure is now authored in the NIH HuBMAP **Visible Human Male (VH_M)** reference frame (metres; +x = patient left, +y = cranial, +z = anterior). One uniform scale (`VH_SCALE = 9.56`) maps it to the scene. The real CT-derived GLBs (skin, heart, lungs, cardiac vasculature) share that frame and are placed with the **same** transform, so they are co-registered by construction.
* **Body shell:** `body4Mesh_1338.glb` is replaced by `VH_M_Skin.glb`, which is in the same frame as the organs.
* **Real coronary tree:** the app now loads `VH_M_Blood_Vasculature_Heart.glb`, which provides LMCA, LAD, diagonals, OM, RCA, acute marginal, PDA, great/middle/small/anterior cardiac veins, coronary sinus, pulmonary trunk, PAs and pulmonary veins. The meshes sit in the beating heart group. Hovering over a branch shows its name, e.g. "Left anterior descending artery (LAD)". A **Coronaries** camera preset was added.
* **Vessel paths derived from data:**
  * The aorta (split into Ishimaru zones), arch branches, venae cavae, celiac, SMA, IMA, renals and iliac veins follow centrelines extracted from `VH_M_Blood_Vasculature.glb` (`tools/centerline.mjs`, a principal-curve fit).
  * The HRA vasculature has no limb arteries. Those (subclavian → axillary → brachial → radial/ulnar; CIA → EIA → CFA → SFA/PFA → popliteal → AT/PT) and the limb veins and GSV are routed through limb cross-sections sliced from `VH_M_Skin.glb` (`tools/slice.mjs`).
* **Offline fallback body** re-lofted from the real skin cross-sections, so vessels stay inside it too.
* **Everything else re-registered:** skeleton, kidneys, diaphragm, fallback lungs, surgical overlays (Bentall, FET + TEVAR, F/BEVAR, EVAR, VA-ECMO), zone labels, camera presets and the CT-slice readout thresholds.
* **Data-quality note:** the HRA mesh names its renal arteries left/right opposite to its own frame. The app labels them by their true side.

### Colour consistency audit
Every interactive mesh was enumerated in the browser and its colour checked against the colour key (Cardiac red, Overlap amber, Vascular cyan, Venous indigo).

* **Fixed:** the cardiac veins were violet, which read as "Vascular (Venous)". They are now wine (cardiac family). Coronary arteries are bright scarlet, so they stand out on the darker myocardium without borrowing the amber Overlap colour.
* **The yellow segments just below the "Z10–11 Iliac" label** are the **common femoral arteries** (`femoral_access`), not the iliacs. The data model deliberately classes CFA large-bore access (TAVR, VA-ECMO, Impella) as a shared overlap zone. Percutaneous access is done by cardiac/IC/intensivists, and open cutdown or bailout is usually done by vascular surgery. The iliacs (Zones 10–11) are correctly cyan, i.e. vascular-only. The confusion came from two things, both now fixed:
  1. the amber segment had no label: there is now an amber **"CFA Access (shared)"** marker;
  2. its record said "Zone 11 / CFA", which overlapped with the iliac record's "Zone 11, Vascular only": it now reads **"CFA (distal to Zone 11)"**.
  * **Decision, based on the literature: keep it shared (amber), and extend it to the proximal SFA.** No guideline assigns large-bore femoral access to a single specialty.
    * TAVR literature describes access by the heart team, with endovascular experts or vascular surgeons "firmly involved" in planning and complication management ([Vascular Complications in TAVR, 2021](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8584339/); [interdisciplinary structural heart programme, 2025](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11963681/)).
    * The app's cited SFCTCV 2025 survey found femoral TAVR bailout split almost evenly between vascular and cardiac surgeons.
    * ELSO guidance places the VA-ECMO distal perfusion cannula in the **proximal superficial femoral artery** ([ELSO ultrasound guidance for VA-ECMO](https://elso.org/Portals/0/Files/elso_Ultrasoundguidance_vaecmo_guidelines_May2015.pdf)). The proximal SFA is therefore now drawn amber too, matching the record's own "CFA/SFA" title. The distal SFA, popliteal and run-off stay vascular-only (cyan).

## 3. SWOT

### Strengths
* Uses **real NIH Visible Human CT-derived anatomy** (HuBMAP HRA, CC BY 4.0), now properly co-registered.
* **Clinically rich content model**: Ishimaru zones, specialty ownership, overlap decision splits, guideline citations, triage cases and guided tour.
* A single self-contained `index.html` with no build step. It runs from any static host and degrades to an offline procedural model.
* Strong interaction set: CT axial cut-away, pathology and repair overlays, blood-flow particles, heartbeat, themes and presenter mode.
* **Now verifiable:** a reproducible containment metric and screenshot harness (`tools/`) make anatomical regressions measurable.

### Weaknesses
* **three.js r128 (2021)** loaded as UMD globals. There's no `OrbitControls`, BVH acceleration, or modern colour management, and the `examples/js` builds were removed upstream.
* **Tailwind Play CDN** in production (JIT in the browser: slower first paint, and not recommended for production).
* About **19 MB of uncompressed GLBs** hot-linked from `raw.githubusercontent.com` (skin 5.9 MB, lungs 6.4 MB, heart 4.1 MB, cardiac vasculature 2.8 MB). No Draco/meshopt compression, no caching strategy, no progress bar.
* Limb vessels and the zone segmentation of the aorta are still **procedural tubes**, approximations along real centrelines rather than lumen meshes.
* No coronary **dominance**, segment numbering (SYNTAX/AHA 17-segment) or myocardial territory mapping yet.
* About 2,500 lines in one file: hard to test or review, and logic, data and markup are mixed.
* Accessibility: canvas-only interaction, with no keyboard path through structures and limited ARIA.

### Opportunities
* **Open-source anatomy and data to integrate:**
  * **HuBMAP HRA CCF library** (in use): add `VH_M_Blood_Vasculature.glb` (abdominal and hepatic vessels) and the female `VH_F_*` models for a sex toggle.
  * **Vascular Model Repository (SimVascular, vascularmodel.com)**: patient-specific aorta, coronary and peripheral models with centrelines (CC BY-NC). Ideal for real lumen meshes and stenosis cases.
  * **TotalSegmentator** (Apache-2.0): CT segmentation of 100+ structures, including the aorta, iliacs, subclavian, brachiocephalic and the heart chambers. Can produce real limb/iliac lumen meshes to replace procedural tubes.
  * **ASOCA / ImageCAS** coronary CTA datasets (Grand Challenge / Kaggle): labelled coronary trees for a high-fidelity, segment-labelled coronary model.
  * **VMTK** (BSD): centreline extraction, radius and branch splitting, a more robust version of `tools/centerline.mjs`.
  * **BodyParts3D / Anatomography** (CC BY-SA): full systemic vasculature and skeleton in one frame.
* **Rendering stack:** upgrade to three.js r16x+ ES modules with `OrbitControls`, `three-mesh-bvh` (fast picking on 185k-triangle skin), `KTX2`/`meshopt` compressed GLBs (roughly 5–10× smaller), and SSAO/outline passes so thin coronaries stay visible.
* **Coronary-specific features:** right/left/co-dominance toggle, AHA segment labels, LAD/LCx/RCA perfusion territories on an AHA 17-segment bull's-eye, CABG graft overlays (LIMA–LAD, SVG–OM/RCA), PCI stent overlays, and a CT-FFR-style colour map.
* **Education:** a quiz mode with click-to-identify scoring, and side-by-side "who to call" scenarios with branching.
* **Deployment:** GitHub Pages with service-worker caching of the GLBs, plus a CI job running `tools/harness.js --metric` to fail any build where vessels leave the body.

### Threats
* **Hot-link fragility:** raw GitHub URLs can be rate-limited or blocked by hospital firewalls. Host copies, keeping the pinned commit for provenance.
* **Clinical accuracy and liability:** the guideline content and territory assignments vary by institution and over time. A visible disclaimer and dated sources are needed, plus regular review.
* **Licensing:** HRA is CC BY 4.0 (attribution present). Mixing in NC/SA datasets (SimVascular, BodyParts3D) changes the reuse terms.
* **Performance on low-end and mobile GPUs:** 19 MB of assets and transparent Fresnel shaders over large meshes can drop the frame rate.
* **Dependency drift:** pinned CDNs for r128 and the Tailwind Play CDN may eventually be removed.

## 4. Prioritised improvement backlog

| Priority | Item | Effort |
|---|---|---|
| P0 | Done: co-register all anatomy in the VH_M frame; restore coronaries; containment test | ✔ |
| P1 | Done: self-hosted GLBs in `models/` with meshopt compression (19.2 → 2.0 MB), fallback to the HRA originals, loading progress bar | ✔ |
| P1 | Done: CI anatomy check (`.github/workflows/anatomy-check.yml`): containment online and offline, coronary picking, page errors | ✔ |
| P1 | Done: coronary dominance toggle (right / co / left), SCCT segment labels, CABG ×3 and PCI overlays | ✔ |
| P2 | Done: three.js r170 ES modules + three-mesh-bvh picking; prebuilt Tailwind CSS (Play CDN removed) | ✔ |
| P2 | Done: female (VH_F) reference body: her own NIH models and coronary tree, with the male-authored vessel network warped onto her (thin-plate spline, `js/warp-female.js`) | ✔ |
| P3 | Done: split into `css/`, `js/data.js`, `js/anatomy-paths.js`, `js/app.js`; keyboard navigation, live announcements, ARIA state, focus styles, reduced motion | ✔ |
| P3 | Done: clinical disclaimer dialog + persistent footer with content-reviewed date | ✔ |
| P2 | Done: limb + iliac arteries and veins from Z-Anatomy / BodyParts3D (CC BY-SA), registered to the NIH bodies (see §7) | ✔ |
| P3 | Optional: replace the custom orbit controller with `OrbitControls` (current controller works and is keyboard-accessible) | S |

## 5. Coronary toolkit notes
* **Branch centrelines.** These come from the real HRA meshes (`tools/coronary-paths.mjs`). Points are ordered by distance along the mesh surface from each branch's parent vessel, which keeps curved branches such as the C-shaped RCA in order.
* **LCx identification.** The HRA mesh named `diagonal_branch_of_left_anterior_descending_artery` runs in the left AV groove beside the coronary sinus and great cardiac vein, and it gives off the obtuse marginal. That is the course of the **left circumflex**, so the app labels it as the LCx and keeps the HRA name in the tooltip. A clinician should confirm this.
* **Dominance.** The HRA heart is right-dominant (the PDA arises from the RCA). Co-dominant and left-dominant patterns are shown by adding an LCx continuation along the left AV groove to the crux. In left dominance, the RCA is ghosted and a short non-dominant RCA is drawn instead. Prevalence quoted is about 70–80% right, 7–20% co-dominant and 5–10% left.
* **Segments.** Numbering follows SCCT 2014 (modified AHA): 1–4 and 16 for the RCA, 5 LM, 6–10 LAD, 11–15 and 18 LCx. Labels change with dominance.
* **CABG ×3.** In-situ LIMA to the mid LAD (arterial conduit, rose); aorto-coronary saphenous vein grafts to OM1 and to the PDA (vein conduits, drawn in the venous indigo).
* **PCI.** Drug-eluting stent across the proximal–mid LAD (segments 6–7), with the culprit lesion marked.

## 6. Female reference body
* **Switching.** The **Body** button in the header switches between the NIH Visible Human Male and Female. The choice goes in the URL (`?sex=female`) and is remembered by the browser.
* **What is native to her model.** The female skin, heart, lungs and cardiac vasculature are her own NIH models, placed in her native frame. Her coronary tree, segment labels and the CABG/PCI targets use centrelines extracted from her meshes (`CORONARY_PATHS_F`).
* **What is warped.** Everything authored on the male body (aorta zones, branches, limb vessels, veins, skeleton, overlays) goes through a thin-plate-spline warp from the male frame to hers, fitted by `tools/fit-warp.mjs`. It uses 511 landmarks: 78 matched skin cross-sections at equal fractions of stature, 16 same-named HRA vessel centrelines, and 9 heart chambers and valves. Mean residual on the landmarks is under 0.3 mm.
* **Validation.** CI runs the containment test on her body too. With the NIH models, 0 of 4,657 vessel points are outside her skin; offline, 0 of 3,419. Coronary picking is 9/9.
* **Dominance.** The HRA labels her PDA and posterolateral branch as circumflex branches, i.e. left-dominant naming. In the mesh, the PDA is not visibly continuous with the circumflex, so the app says "per HRA label". The dominance variants are drawn only on the male model.

## 7. Limb and iliac vessels from Z-Anatomy / BodyParts3D
**Source.** TotalSegmentator stops at the iliac arteries, and the BodyParts3D mirror has no arteries below the external iliacs. So the limb vessels come from [Z-Anatomy](https://github.com/LluisV/Z-Anatomy) (CC BY-SA 4.0), which extends BodyParts3D (© DBCLS, CC BY-SA 2.1 JP). Its `CardioVascular41.fbx` has named arteries and veins on both sides, from the iliacs to the plantar arch and from the subclavian to the forearm.

**Pipeline** (`tools/zanat-limbs.mjs`):
1. **Registration.** A thin-plate-spline warp from Z-Anatomy to the NIH male body is fitted on 525 landmarks: 104 matched skin cross-sections (Z-Anatomy's "Regions of human body" surface vs `VH_M_Skin`), plus trunk anchors at the aortic bifurcation, iliac-vein confluence, external-iliac-vein ends and aortic root.
2. **Centrelines.** For each vessel, a centreline and radius are extracted, ordered by distance along the mesh from the vertex closest to its parent vessel, then warped into the NIH frame.
3. **Stitching.** The vessels join the real NIH trunk: the CIAs at the bifurcation, the upper-limb arteries at the left subclavian and the innominate, the femoral veins at the external iliac veins, and the subclavian veins at the brachiocephalic veins. The CFA plus proximal SFA (the shared access zone) is split from the femoral at 5 cm beyond the deep femoral origin.
4. **Radii.** Z-Anatomy draws vessels thicker than life, so radii are capped at typical adult values.
5. **Constraint.** Paths are resampled to 8 mm. Any point outside the NIH skin, or closer to it than radius + 2.5 mm (4 mm for superficial veins), is moved toward its limb's cross-section centre. This checks sections at, above and below the point, which catches overhangs such as the armpit. Forearm vessels stop at the wrist, because the NIH hand is a thin flat shell.
6. **Female set.** It is produced the same way: the male set is warped by `js/warp-female.js`, re-constrained to `VH_F_Skin`, and stored unwarped as `LIMB_F`.

**Offline body.** It is now generated from dense cross-sections of each real skin (`tools/fallback-body.mjs` → `js/fallback-body.js`) instead of hand-tuned stations.

**Result.** 0 vessel points outside the body in all four CI suites: male and female, NIH models and offline.

**Limitations.**
* The vessels are a different person's anatomy, fitted to the NIH body. Branching levels and courses are realistic but not the NIH donor's own.
* Hand vessels are omitted.
* The ShareAlike licence applies to `js/limb-vessels.js` (see `ATTRIBUTION.md`).

## 8. Reproducing the measurements

```bash
cd tools
npm install && npm run css
# Optional: put the HRA GLBs in tools/.assets/ (otherwise fetched from GitHub)
node harness.js ../index.html /tmp/check --metric --shots=full,coronary,limbs --wait=12000
node harness.js ../index.html /tmp/check --offline --metric --shots=full --wait=6000
node centerline.mjs path/to/VH_M_Blood_Vasculature.glb "aort|carotid|renal" 7
node slice.mjs path/to/VH_M_Skin.glb 0.4 0.0 -0.4
# Regenerate derived data (needs the source models locally):
node fit-warp.mjs <dir with VH_M_*.glb> <dir with VH_F_*.glb> ../js/warp-female.js
node zanat-limbs.mjs CardioVascular41.fbx "Regions of human body100.fbx" VH_M_Skin.glb ../js/limb-vessels.js VH_F_Skin.glb
node fallback-body.mjs VH_M_Skin.glb VH_F_Skin.glb ../js/fallback-body.js
npm test   # CSS freshness + male/female, online/offline containment, picking, a11y
```
`index.html?debug` exposes `window.__cv` (scene, meshes, camera state) for these scripts.

| Before | After |
|---|---|
| ![before](img/before-full.jpg) | ![after](img/after-full.jpg) |
| ![before limbs](img/before-limbs.jpg) | ![after limbs](img/after-limbs.jpg) |

Coronary close-up (real NIH coronary tree): ![coronary](img/after-coronary.jpg)
