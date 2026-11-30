# Attribution and licences

CardioVasc 3D Pro combines its own code with third-party anatomy data and libraries.

## Anatomy data

| Material | Used for | Licence | Credit |
|---|---|---|---|
| HuBMAP Human Reference Atlas, CCF 3D Reference Object Library (Visible Human Male and Female), commit `f1a3a63` | Skin, heart, lungs and cardiac vasculature (`models/`, simplified and compressed copies); trunk vessel centrelines (`js/anatomy-paths.js`); female warp (`js/warp-female.js`); offline body (`js/fallback-body.js`) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | HuBMAP Consortium, Human Reference Atlas 3D Reference Objects, derived from the NIH/NLM Visible Human Project. Changes: simplification, meshopt compression, centreline extraction, cross-section sampling. |
| [Z-Anatomy](https://github.com/LluisV/Z-Anatomy) (`CardioVascular41.fbx`, `Regions of human body100.fbx`) | Limb and iliac artery and vein centrelines and radii (`js/limb-vessels.js`) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Z-Anatomy project (Gauthier Kervyn et al.; Unity app by Lluís Vinent Juanico). |
| BodyParts3D (source of the Z-Anatomy models) | as above | [CC BY-SA 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en) | BodyParts3D, © The Database Center for Life Science, licensed under CC Attribution-Share Alike 2.1 Japan. |

**ShareAlike.** `js/limb-vessels.js` is adapted material: centrelines and radii extracted from Z-Anatomy/BodyParts3D, registered with a thin-plate spline and constrained to the NIH skin by `tools/zanat-limbs.mjs`. It is shared under **CC BY-SA 4.0**. The rest of the repository does not include Z-Anatomy or BodyParts3D material.

## Libraries (loaded from jsDelivr at pinned versions)
* [three.js](https://github.com/mrdoob/three.js) 0.170.0 (including the GLTFLoader and meshopt decoder addons): MIT
* [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) 0.8.3: MIT
* [Tailwind CSS](https://tailwindcss.com) 3.4.17 (build tool; output in `css/tailwind.css`): MIT
* Inter typeface via Google Fonts: SIL Open Font License 1.1

## Build tools (`tools/`, not shipped)
glTF-Transform and meshoptimizer (MIT), Playwright (Apache-2.0).
