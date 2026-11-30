# Self-hosted anatomy models

These files are **modified copies** of 3D reference organs from the
[HuBMAP Human Reference Atlas (HRA) CCF 3D Reference Object Library](https://github.com/hubmapconsortium/ccf-3d-reference-object-library),
pinned to commit `f1a3a63f110e27ff0736047d52d04dba5d3087f9`. The originals are derived from the NIH/NLM Visible Human Male and Female data sets
and licensed under **[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)**.

| File | Original (male: `VH_Male/v1.2/…`) | Original size | This copy | Triangles |
|---|---|---|---|---|
| `VH_M_Skin.glb` | `VH_M_Skin.glb` | 5.9 MB | 0.27 MB | 185,314 → 64,858 |
| `VH_M_Heart.glb` | `VH_M_Heart.glb` | 4.1 MB | 0.45 MB | 164,119 → 95,511 |
| `VH_M_Lung.glb` | `VH_M_Lung.glb` | 6.4 MB | 0.82 MB | 288,463 → 144,967 |
| `VH_M_Blood_Vasculature_Heart.glb` | `VH_M_Blood_Vasculature_Heart.glb` | 2.8 MB | 0.55 MB | 153,505 → 112,622 |
| **Male total** | | **19.2 MB** | **2.0 MB** | |
| `VH_F_Skin.glb` | `VH_Female/v1.2/VH_F_Skin.glb` | 23.0 MB | 0.81 MB | 382,640 → 117,830 |
| `VH_F_Heart.glb` | `VH_Female/v1.2/VH_F_Heart.glb` | 1.7 MB | 0.32 MB | 85,914 → 65,424 |
| `VH_F_Lung.glb` | `VH_Female/v1.2/VH_F_Lung.glb` | 11.2 MB | 0.78 MB | 378,963 → 123,491 |
| `VH_F_Blood_Vasculature_Heart.glb` | `VH_Female/v1.2/VH_F_Blood_Vasculature_Heart.glb` | 2.5 MB | 0.47 MB | 123,064 → 92,492 |
| **Female total** | | **38.4 MB** | **2.4 MB** | |

## Changes made
Produced by [`tools/compress.mjs`](../tools/compress.mjs), which uses glTF-Transform and meshoptimizer:

* vertex welding;
* mesh simplification with locked borders (ratio and error per file as in the command lines below);
* `EXT_meshopt_compression` with its internal quantization.

Node and mesh **names and each body's coordinate frame (VH_M or VH_F) are unchanged**, because `js/app.js` relies on both. No geometry was added.

```bash
node tools/compress.mjs VH_M_Skin.glb models/VH_M_Skin.glb 0.35 0.0008
node tools/compress.mjs VH_M_Heart.glb models/VH_M_Heart.glb 0.5 0.0005
node tools/compress.mjs VH_M_Lung.glb models/VH_M_Lung.glb 0.3 0.001
node tools/compress.mjs VH_M_Blood_Vasculature_Heart.glb models/VH_M_Blood_Vasculature_Heart.glb 0.6 0.0003
node tools/compress.mjs VH_F_Skin.glb models/VH_F_Skin.glb 0.12 0.0008
node tools/compress.mjs VH_F_Heart.glb models/VH_F_Heart.glb 0.6 0.0005
node tools/compress.mjs VH_F_Lung.glb models/VH_F_Lung.glb 0.2 0.001
node tools/compress.mjs VH_F_Blood_Vasculature_Heart.glb models/VH_F_Blood_Vasculature_Heart.glb 0.6 0.0003
```

`js/app.js` loads these first (decoded with three.js's meshopt decoder). If a file is missing, or the decoder can't load, it falls back to the original HRA file at the pinned commit. If that also fails, it uses the procedural offline model.

Attribution: *HuBMAP Consortium, Human Reference Atlas 3D Reference Objects (Visible Human Male and Female), CC BY 4.0; simplified and compressed for web delivery.*
