// CardioVasc 3D Pro — main application module (three.js r170, ES modules).
import * as THREE_NS from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { COLORS, ANATOMY_DATA, OVERLAP_SCENARIOS, TRIAGE_CASES, TOUR_STOPS, PROCEDURE_DIRECTORY } from './data.js';
import { HEART_CENTER_M, AORTA, BIFURCATION, INNOMINATE, L_CCA_PROX, L_LSA_PROX, L_CCA, R_CCA, L_ICA, L_ECA, L_VERT, CELIAC, HEPATIC, SPLENIC, SMA, R_RENAL, L_RENAL, IMA, PULM_TRUNK, L_PA, R_PA, SVC, L_BCV, R_BCV, L_IJV, IVC_INFRA, IVC_CAVOATRIAL, L_ILIAC_VEIN, R_ILIAC_VEIN, CORONARY_PATHS, CORONARY_PATHS_F, HEART_CENTER_F, CORONARY_SEGMENTS, DOMINANCE_INFO } from './anatomy-paths.js';
import { WARP_FEMALE } from './warp-female.js';
import { LIMB, LIMB_F } from './limb-vessels.js';
import { FALLBACK_BODY } from './fallback-body.js';

// Keep the r128-era look: the scene was art-directed without colour management and with legacy
// (non-physical) light units, so disable colour management and scale light intensities by PI below.
THREE_NS.ColorManagement.enabled = false;
// BVH-accelerated raycasting (hover/click picking on the 65k–145k-triangle NIH meshes)
THREE_NS.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE_NS.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE_NS.Mesh.prototype.raycast = acceleratedRaycast;
const THREE = { ...THREE_NS, GLTFLoader };
const LEGACY_LIGHT = Math.PI;

(function () {

  // =========================================================================
  // 1. REAL NIH HuBMAP VISIBLE HUMAN CT-DERIVED 3D GLB MODELS (CC BY 4.0)
  // =========================================================================
  const HRA_BASE = 'https://raw.githubusercontent.com/hubmapconsortium/ccf-3d-reference-object-library/f1a3a63f110e27ff0736047d52d04dba5d3087f9';
  // All four live in the same VH_M reference frame (metres) and are placed with one transform.
  // Each is tried in order: (1) the self-hosted, meshopt-compressed copy in ./models (≈2 MB total,
  // see models/README.md), then (2) the original HRA file at a pinned commit (≈19 MB total).
  // Reference body: NIH Visible Human Male (default) or Female. ?sex=female|male, remembered per browser.
  let storedSex = null;
  try { storedSex = localStorage.getItem('cv3d-sex'); } catch (e) { /* storage blocked */ }
  const SEX = (new URLSearchParams(location.search).get('sex') || storedSex) === 'female' ? 'female' : 'male';
  const VH = SEX === 'female' ? { tag: 'F', dir: 'VH_Female' } : { tag: 'M', dir: 'VH_Male' };
  const vhFile = name => [`models/VH_${VH.tag}_${name}.glb`, `${HRA_BASE}/${VH.dir}/v1.2/VH_${VH.tag}_${name}.glb`];
  const REAL_CT_GLBS = {
    body: vhFile('Skin'),
    heart: vhFile('Heart'),
    cardiacVasculature: vhFile('Blood_Vasculature_Heart'),
    lungs: vhFile('Lung')
  };

  // Clinical content + colour key: see js/data.js

  // =========================================================================
  // 3. THREE.JS SCENE + REAL NIH VISIBLE HUMAN CT GLBS + HEMODYNAMICS + CT SLICE
  // =========================================================================
  const canvas = document.getElementById('three-canvas');
  const canvasWrap = document.getElementById('canvas-wrap');
  const labelsLayer = document.getElementById('labels-layer');
  const ctBadge = document.getElementById('ct-mesh-badge');
  const loadBar = document.getElementById('load-bar');
  const loadBarFill = document.getElementById('load-bar-fill');
  const loadBarText = document.getElementById('load-bar-text');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // r128-equivalent output (see ColorManagement note above)
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 140);

  // Axial CT Clipping Plane (cuts from top downward so user can inspect interior!)
  const axialClipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 9.2);

  // Surgical studio lighting
  scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.82 * LEGACY_LIGHT));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.38 * LEGACY_LIGHT);
  keyLight.position.set(9, 14, 13);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0x7dd3fc, 0.58 * LEGACY_LIGHT);
  fillLight.position.set(-11, 5, 9);
  scene.add(fillLight);
  const rimLight = new THREE.DirectionalLight(0xfef08a, 0.48 * LEGACY_LIGHT);
  rimLight.position.set(0, 7, -14);
  scene.add(rimLight);

  // Procedural organic tissue micro-texture
  function createTissueBumpTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 800; i++) {
      const y = Math.random() * 256, x = Math.random() * 256, w = 16 + Math.random() * 54;
      const shade = 110 + Math.floor(Math.random() * 40);
      ctx.fillStyle = `rgba(${shade},${shade},${shade},0.22)`;
      ctx.fillRect(x, y, w, 1.5);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }
  const tissueBump = createTissueBumpTexture();

  // Glowing axial CT scanner ring (visible when clipping slider < 8.8)
  const ctRingMesh = new THREE.Mesh(
    new THREE.RingGeometry(1.9, 2.02, 64),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
  );
  ctRingMesh.rotation.x = -Math.PI / 2;
  ctRingMesh.position.y = 9.0;
  ctRingMesh.visible = false;
  scene.add(ctRingMesh);

  const stageRing = new THREE.Mesh(
    new THREE.RingGeometry(3.4, 3.52, 64),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
  );
  stageRing.rotation.x = -Math.PI / 2;
  stageRing.position.y = -8.75;
  scene.add(stageRing);

  const gridHelper = new THREE.GridHelper(18, 24, 0x1e293b, 0x0b1220);
  gridHelper.position.y = -8.78;
  scene.add(gridHelper);

  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  const bodyGroup = new THREE.Group();
  const fallbackBodyGroup = new THREE.Group();
  const realBodyGroup = new THREE.Group();
  bodyGroup.add(fallbackBodyGroup);
  bodyGroup.add(realBodyGroup);

  const skeletonGroup = new THREE.Group();
  const fallbackLungsGroup = new THREE.Group();
  const realLungsGroup = new THREE.Group();
  skeletonGroup.add(fallbackLungsGroup);
  skeletonGroup.add(realLungsGroup);

  const venousGroup = new THREE.Group();
  const heartPulseGroup = new THREE.Group();
  const fallbackHeartGroup = new THREE.Group();
  const realHeartGroup = new THREE.Group();
  heartPulseGroup.add(fallbackHeartGroup);
  heartPulseGroup.add(realHeartGroup);

  const pathologyGroup = new THREE.Group();
  const flowGroup = new THREE.Group();
  const customGlbGroup = new THREE.Group();

  rootGroup.add(bodyGroup);
  rootGroup.add(skeletonGroup);
  rootGroup.add(venousGroup);
  rootGroup.add(heartPulseGroup);
  rootGroup.add(pathologyGroup);
  rootGroup.add(flowGroup);
  rootGroup.add(customGlbGroup);

  const interactiveMeshes = [];
  const structureMeshes = {};
  const flowTracks = []; // { curve, colorHex, speed, count, isVenous }

  function registerMesh(mesh, structureId, specialty) {
    mesh.userData = {
      structureId,
      specialty,
      baseColor: (mesh.material && mesh.material.color) ? mesh.material.color.getHex() : 0xffffff,
      baseEmissiveIntensity: (mesh.material && mesh.material.emissiveIntensity !== undefined) ? mesh.material.emissiveIntensity : 0.16,
      baseOpacity: (mesh.material && mesh.material.opacity !== undefined) ? mesh.material.opacity : 1.0
    };
    interactiveMeshes.push(mesh);
    if (!structureMeshes[structureId]) structureMeshes[structureId] = [];
    structureMeshes[structureId].push(mesh);
    return mesh;
  }

  function makeTissueMat(hex, opts = {}) {
    return new THREE.MeshStandardMaterial({
      color: hex,
      emissive: opts.emissive !== undefined ? opts.emissive : hex,
      emissiveIntensity: opts.emissiveIntensity !== undefined ? opts.emissiveIntensity : 0.16,
      roughness: opts.roughness !== undefined ? opts.roughness : 0.28,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.08,
      bumpMap: tissueBump,
      bumpScale: opts.bumpScale !== undefined ? opts.bumpScale : 0.018,
      transparent: true,
      opacity: opts.opacity !== undefined ? opts.opacity : 0.97,
      side: opts.doubleSided ? THREE.DoubleSide : THREE.FrontSide
    });
  }

  function createFresnelGlassMat(hexColor, rimPower = 2.4, opacity = 0.52, clippable = true) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(hexColor) },
        uPower: { value: rimPower },
        uOpacity: { value: opacity },
        uClipY: { value: 9.2 },
        uUseClip: { value: clippable ? 1.0 : 0.0 }
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying float vWorldY;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldY = worldPos.y;
          vec4 mvPosition = viewMatrix * worldPos;
          vNormal = normalize(normalMatrix * normal);
          vViewPos = -mvPosition.xyz;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uPower;
        uniform float uOpacity;
        uniform float uClipY;
        uniform float uUseClip;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying float vWorldY;
        void main() {
          if (uUseClip > 0.5 && vWorldY > uClipY) discard;
          vec3 viewDir = normalize(vViewPos);
          float ndotv = abs(dot(normalize(vNormal), viewDir));
          float fresnel = pow(1.0 - ndotv, uPower);
          float alpha = clamp(0.03 + fresnel * uOpacity, 0.025, 0.68);
          vec3 col = mix(uColor * 0.42, uColor * 1.45, fresnel);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });
  }
  const clippableGlassMats = [];
  function trackedGlassMat(hex, pow, op) {
    const m = createFresnelGlassMat(hex, pow, op, true);
    clippableGlassMats.push(m);
    return m;
  }

  function buildTaperedTubeGeometry(curve, tubularSegs, radialSegs, radiusFn) {
    const frames = curve.computeFrenetFrames(tubularSegs, false);
    const positions = [], normals = [], uvs = [], indices = [];
    const p = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i <= tubularSegs; i++) {
      const u = i / tubularSegs;
      curve.getPointAt(u, p);
      const r = radiusFn(u);
      const N = frames.normals[i], B = frames.binormals[i];
      for (let j = 0; j <= radialSegs; j++) {
        const v = (j / radialSegs) * Math.PI * 2;
        const sin = Math.sin(v), cos = -Math.cos(v);
        n.x = cos * N.x + sin * B.x; n.y = cos * N.y + sin * B.y; n.z = cos * N.z + sin * B.z;
        n.normalize();
        positions.push(p.x + r * n.x, p.y + r * n.y, p.z + r * n.z);
        normals.push(n.x, n.y, n.z);
        uvs.push(u * 4, j / radialSegs);
      }
    }
    for (let i = 1; i <= tubularSegs; i++) {
      for (let j = 1; j <= radialSegs; j++) {
        const a = (radialSegs + 1) * (i - 1) + (j - 1);
        const b = (radialSegs + 1) * i + (j - 1);
        const c = (radialSegs + 1) * i + j;
        const d = (radialSegs + 1) * (i - 1) + j;
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    return geom;
  }

  function addTaperedVessel(pointsArr, rStart, rEnd, hex, structureId, specialty, parent = rootGroup, opts = {}) {
    const vecs = pointsArr.map(pt => new THREE.Vector3(pt[0], pt[1], pt[2]));
    const curve = new THREE.CatmullRomCurve3(vecs);
    const radiusFn = opts.radiusFn || (u => rStart + (rEnd - rStart) * u);
    const geom = buildTaperedTubeGeometry(curve, opts.tSegs || 28, opts.rSegs || 14, radiusFn);
    const mesh = new THREE.Mesh(geom, makeTissueMat(hex, opts));
    parent.add(mesh);
    if (opts.flowCount) {
      flowTracks.push({ curve, colorHex: opts.flowColor || hex, speed: opts.flowSpeed || 0.28, count: opts.flowCount, isVenous: specialty === 'venous' });
    }
    return registerMesh(mesh, structureId, specialty);
  }

  function buildLoftedMesh(stations, radialSegs, mat) {
    const positions = [], indices = [];
    const nS = stations.length;
    for (let i = 0; i < nS; i++) {
      const st = stations[i], cx = st.cx || 0, cz = st.cz || 0;
      for (let j = 0; j <= radialSegs; j++) {
        const a = (j / radialSegs) * Math.PI * 2;
        positions.push(cx + Math.cos(a) * st.rx, st.y, cz + Math.sin(a) * st.rz);
      }
    }
    for (let i = 0; i < nS - 1; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = i * (radialSegs + 1) + j, b = (i + 1) * (radialSegs + 1) + j;
        const c = (i + 1) * (radialSegs + 1) + j + 1, d = i * (radialSegs + 1) + j + 1;
        indices.push(a, d, b); indices.push(b, d, c);
      }
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return new THREE.Mesh(geom, mat);
  }

  // =========================================================================
  // 3b. ONE SHARED ANATOMICAL COORDINATE FRAME (fixes vessels "leaving" the body)
  // -------------------------------------------------------------------------
  // Every procedural structure below is authored in the NIH HuBMAP Visible
  // Human Male (VH_M) reference frame — metres, +x = patient LEFT, +y = cranial,
  // +z = anterior — and mapped to scene units by ONE uniform scale. The real
  // CT-derived GLBs (skin, heart, lungs, cardiac vasculature) share that frame
  // and are placed with the SAME transform (no per-model re-normalisation), so
  // vessels, organs and the body shell stay co-registered.
  //  · Aorta, arch branches, cavae, visceral & renal centrelines were extracted
  //    from VH_M_Blood_Vasculature.glb (principal-curve fit of each mesh).
  //  · Limb + iliac arteries/veins (absent from the HRA vasculature) come from Z-Anatomy / BodyParts3D
  //    (CC BY-SA), registered to this frame by tools/zanat-limbs.mjs (js/limb-vessels.js).
  //  See tools/ in the repository for the extraction + containment-test scripts.
  // =========================================================================
  const VH_SCALE = 9.56; // 1.83 m VH_M skin  ->  17.5 scene units (keeps the original framing)
  // Female mode: every male-authored point goes through a thin-plate-spline warp VH_M -> VH_F
  // (js/warp-female.js, fitted by tools/fit-warp.mjs). Female-native data (her coronary tree, her
  // GLBs) is NOT warped: use M0 / curveM0 / addVesselM0 for those.
  const tps = (() => {
    const { ctrl, w, a } = WARP_FEMALE, n = ctrl.length;
    return p => {
      const o = [a[0][0] + a[1][0] * p[0] + a[2][0] * p[1] + a[3][0] * p[2], a[0][1] + a[1][1] * p[0] + a[2][1] * p[1] + a[3][1] * p[2], a[0][2] + a[1][2] * p[0] + a[2][2] * p[1] + a[3][2] * p[2]];
      for (let i = 0; i < n; i++) { const c = ctrl[i], r = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]); o[0] += w[i][0] * r; o[1] += w[i][1] * r; o[2] += w[i][2] * r; }
      return o;
    };
  })();
  const warpPt = SEX === 'female' ? tps : (p => p);
  const SIZE = SEX === 'female' ? 0.91 : 1.0; // radii scale (VH_F stature 1.67 m vs VH_M 1.83 m)
  const S = v => v * VH_SCALE * SIZE;
  const M0 = (x, y, z) => new THREE.Vector3(x * VH_SCALE, y * VH_SCALE, z * VH_SCALE);
  const M = (x, y, z) => { const q = warpPt([x, y, z]); return M0(q[0], q[1], q[2]); };
  const MA = pts => pts.map(p => { const q = warpPt(p); return [q[0] * VH_SCALE, q[1] * VH_SCALE, q[2] * VH_SCALE]; });
  const curveM = pts => new THREE.CatmullRomCurve3(pts.map(p => M(p[0], p[1], p[2])));
  const curveM0 = pts => new THREE.CatmullRomCurve3(pts.map(p => M0(p[0], p[1], p[2])));
  const toNative = p => warpPt(p); // male-authored waypoint -> current body's native metres
  const HEART_NATIVE = SEX === 'female' ? HEART_CENTER_F : HEART_CENTER_M;
  const CORO = SEX === 'female' ? CORONARY_PATHS_F : CORONARY_PATHS;
  const mirrorX = pts => pts.map(p => [-p[0], p[1], p[2]]);
  const onSide = (pts, side) => (side === 1 ? pts : mirrorX(pts)); // authored on patient-left (+x)

  function addVesselM(ptsM, rStartM, rEndM, hex, sid, spec, parent = rootGroup, opts = {}) {
    const o = { ...opts };
    if (opts.radiusFnM) o.radiusFn = u => opts.radiusFnM(u) * VH_SCALE * SIZE;
    return addTaperedVessel(MA(ptsM), S(rStartM), S(rEndM), hex, sid, spec, parent, o);
  }
  // Same, for points already in the current body's native frame (no warp)
  function addVesselM0(ptsM, rStartM, rEndM, hex, sid, spec, parent = rootGroup, opts = {}) {
    return addTaperedVessel(ptsM.map(p => [p[0] * VH_SCALE, p[1] * VH_SCALE, p[2] * VH_SCALE]), S(rStartM), S(rEndM), hex, sid, spec, parent, opts);
  }

  // Canonical centrelines (VH_M metres): see js/anatomy-paths.js
  // Limb + iliac vessels: Z-Anatomy/BodyParts3D centrelines registered to VH_M (js/limb-vessels.js, CC BY-SA)
  // Limb sets are native to each body (female set pre-warped + constrained to VH_F_Skin): always draw
  // them with the native (unwarped) mapping M0 / addVesselM0.
  const LIMBS = SEX === 'female' ? LIMB_F : LIMB;
  const limbOf = side => LIMBS[side === 1 ? 'L' : 'R'];
  const join = (...paths) => paths.reduce((acc, p) => acc.concat(acc.length ? p.slice(1) : p), []);
  const rev = pts => [...pts].reverse();
  const ilSide = (pts, side) => (side === 1 ? pts : pts.map(p => (p === BIFURCATION ? p : [-p[0], p[1], p[2]])));

  // ---- FALLBACK BODY (lofted from VH_M_Skin cross-sections; used offline) ----
  function buildFallbackBody() {
    // Loft stations generated from cross-sections of the current body's real NIH skin (js/fallback-body.js),
    // in that body's native frame: draw with the native mapping (no warp, no SIZE).
    const glassMat = trackedGlassMat(0x7dd3fc, 2.35, 0.45);
    const FB = FALLBACK_BODY[SEX === 'female' ? 'F' : 'M'];
    const st = arr => arr.map(([y, rx, rz, cx, cz]) => ({ y: y * VH_SCALE, rx: rx * VH_SCALE, rz: rz * VH_SCALE, cx: cx * VH_SCALE, cz: cz * VH_SCALE }));
    fallbackBodyGroup.add(buildLoftedMesh(st(FB.torso), 30, glassMat));
    ['armL', 'armR'].forEach(k => fallbackBodyGroup.add(buildLoftedMesh(st(FB[k]), 18, glassMat)));
    ['legL', 'legR'].forEach(k => fallbackBodyGroup.add(buildLoftedMesh(st(FB[k]), 20, glassMat)));
  }

  // ---- SKELETON & VISCERAL LANDMARKS (CLIPPABLE BY AXIAL CT SLICE) ----
  function buildSkeletonAndOrgans() {
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1, roughness: 0.55, metalness: 0.05, transparent: true, opacity: 0.17, depthWrite: false,
      clippingPlanes: [axialClipPlane]
    });
    const spineZ = y => (y > 0.50 ? -0.050 - (0.62 - y) * 0.21 : y > 0.30 ? -0.075 + (0.50 - y) * 0.15 : y > 0.16 ? -0.045 + (0.30 - y) * 0.18 : -0.020 - (0.16 - y) * 0.55);
    for (let i = 0; i < 22; i++) {
      const t = i / 21, y = 0.625 - t * 0.50, r = 0.012 + t * 0.010;
      const vert = new THREE.Mesh(new THREE.CylinderGeometry(S(r), S(r * 1.05), S(0.018), 12), boneMat);
      vert.position.copy(M(0, y, spineZ(y)));
      skeletonGroup.add(vert);
    }
    const sternum = new THREE.Mesh(new THREE.BoxGeometry(S(0.034), S(0.15), S(0.010)), boneMat);
    sternum.position.copy(M(0, 0.500, 0.108));
    skeletonGroup.add(sternum);
    [-1, 1].forEach(side => {
      skeletonGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curveM(onSide([[0.016, 0.590, 0.048], [0.080, 0.598, 0.040], [0.160, 0.592, -0.010]], side)), 16, S(0.005), 8, false), boneMat));
    });
    for (let r = 0; r < 10; r++) {
      const f = r / 9, yBack = 0.585 - f * 0.205, yFront = 0.560 - f * 0.215;
      const width = 0.105 + Math.sin(f * Math.PI * 0.82) * 0.050, depth = 0.085 + Math.sin(f * Math.PI * 0.8) * 0.020;
      [-1, 1].forEach(side => {
        const pts = [[0.015, yBack, -0.075], [width * 0.78, yBack - 0.010, -0.080], [width, (yBack + yFront) * 0.5 - 0.012, 0.005],
                     [width * 0.68, yFront - 0.005, depth * 0.85], [r < 7 ? 0.020 : 0.060, yFront, depth * 1.12]];
        skeletonGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curveM(onSide(pts, side)), 18, S(0.004), 7, false), boneMat));
      });
    }
    [-1, 1].forEach(side => {
      skeletonGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curveM(onSide([[0.025, 0.120, -0.060], [0.120, 0.160, -0.030], [0.135, 0.120, 0.030], [0.085, 0.050, 0.040], [0.020, 0.000, 0.060]], side)), 18, S(0.010), 8, false), boneMat));
    });
    const diaph = new THREE.Mesh(new THREE.SphereGeometry(S(0.135), 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.38), trackedGlassMat(0x94a3b8, 2.0, 0.26));
    diaph.scale.set(1.12, 0.45, 0.72);
    diaph.position.copy(M(0, 0.405, -0.004));
    skeletonGroup.add(diaph);

    const lungMat = trackedGlassMat(0x64748b, 2.5, 0.20);
    [-1, 1].forEach(side => {
      const lung = new THREE.Mesh(new THREE.SphereGeometry(S(0.07), 20, 16), lungMat);
      lung.scale.set(side === 1 ? 0.84 : 0.96, 1.7, 1.15);
      lung.position.copy(M(side * 0.075, 0.505, -0.010));
      fallbackLungsGroup.add(lung);
    });

    const kidneyMat = trackedGlassMat(0x38bdf8, 1.8, 0.34);
    [-1, 1].forEach(side => {
      const k = new THREE.Mesh(new THREE.SphereGeometry(S(0.030), 18, 14), kidneyMat);
      k.scale.set(0.8, 1.7, 0.65);
      k.position.copy(M(side * 0.080, side === 1 ? 0.318 : 0.306, -0.030));
      k.rotation.z = side * 0.18;
      skeletonGroup.add(k);
    });
  }

  // ---- CARDIAC, OVERLAP, AND VASCULAR TREES (WITH HEMODYNAMIC FLOW TRACKS) ----
  const fallbackGreatVesselGroup = new THREE.Group(); // hidden once the real HRA cardiac vasculature loads
  rootGroup.add(fallbackGreatVesselGroup);
  const realCardiacVascGroup = new THREE.Group();
  heartPulseGroup.add(realCardiacVascGroup);

  function buildCardiacAnatomy() {
    heartPulseGroup.position.copy(M0(...HEART_NATIVE));
    fallbackHeartGroup.scale.setScalar(0.8);
    const heartGeom = new THREE.SphereGeometry(0.64, 36, 30);
    const pos = heartGeom.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const ny = v.y / 0.64, taper = ny < 0 ? (1.0 + ny * 0.56) : (1.0 - ny * 0.12);
      v.x *= taper * 0.96; v.z *= taper * 0.84; v.y *= 1.22;
      if (ny < 0) { v.x += (-ny) * (-ny) * 0.28; v.z += (-ny) * 0.12; }
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    heartGeom.computeVertexNormals();
    const myocardium = new THREE.Mesh(heartGeom, makeTissueMat(0xc81e1e, { emissive: 0x991b1b, emissiveIntensity: 0.22 }));
    myocardium.rotation.set(0.14, -0.22, -0.24);
    fallbackHeartGroup.add(myocardium);
    registerMesh(myocardium, 'heart_chambers', 'cardiac');

    const valvePlane = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.036, 12, 32), makeTissueMat(0xfca5a5, { emissive: 0xef4444, emissiveIntensity: 0.55, opacity: 0.82 }));
    valvePlane.position.set(-0.04, 0.26, 0.06);
    valvePlane.rotation.set(1.18, 0.32, 0.18);
    fallbackHeartGroup.add(valvePlane);
    registerMesh(valvePlane, 'heart_valves', 'cardiac');

    addTaperedVessel([[0.04, 0.44, 0.36], [0.08, 0.16, 0.50], [0.18, -0.18, 0.48], [0.34, -0.58, 0.30]], 0.034, 0.013, 0xff5a5f, 'coronaries', 'cardiac', fallbackHeartGroup, { emissiveIntensity: 0.42 });
    addTaperedVessel([[0.04, 0.44, 0.36], [0.36, 0.28, 0.30], [0.58, 0.04, 0.08]], 0.030, 0.012, 0xff5a5f, 'coronaries', 'cardiac', fallbackHeartGroup, { emissiveIntensity: 0.42 });
    addTaperedVessel([[-0.10, 0.38, 0.34], [-0.42, 0.16, 0.38], [-0.50, -0.22, 0.20]], 0.032, 0.012, 0xff5a5f, 'coronaries', 'cardiac', fallbackHeartGroup, { emissiveIntensity: 0.42 });

    const peri = new THREE.Mesh(new THREE.SphereGeometry(0.66, 24, 20), createFresnelGlassMat(0xf87171, 2.6, 0.13, false));
    peri.scale.set(1.06, 0.98, 0.98);
    heartPulseGroup.add(peri);
    registerMesh(peri, 'pericardium', 'cardiac');

    const paOpts = { emissiveIntensity: 0.2 };
    addVesselM(PULM_TRUNK, 0.0105, 0.0095, 0xe11d48, 'pulmonary_trunk', 'cardiac', fallbackGreatVesselGroup, { ...paOpts, flowCount: 8, flowColor: 0xfda4af, flowSpeed: 0.42 });
    addVesselM(L_PA, 0.0085, 0.0065, 0xe11d48, 'pulmonary_trunk', 'cardiac', fallbackGreatVesselGroup, paOpts);
    addVesselM(R_PA, 0.0085, 0.0065, 0xe11d48, 'pulmonary_trunk', 'cardiac', fallbackGreatVesselGroup, paOpts);

    addVesselM(AORTA.z0ab, 0.0145, 0.0135, COLORS.cardiac, 'aorta_z0ab', 'cardiac', rootGroup,
      { emissiveIntensity: 0.26, flowCount: 10, flowColor: 0xff8fa3, flowSpeed: 0.52, radiusFnM: u => 0.0132 + Math.exp(-Math.pow((u - 0.22) * 6.0, 2)) * 0.0045 });
  }

  function buildOverlapAnatomy() {
    const ao = { emissiveIntensity: 0.32 };
    addVesselM(AORTA.z0c, 0.0135, 0.0130, COLORS.overlap, 'aorta_z0c', 'overlap', rootGroup, { ...ao, flowCount: 8, flowColor: 0xfde68a, flowSpeed: 0.50 });
    addVesselM(AORTA.z1_2, 0.0130, 0.0122, COLORS.overlap, 'aorta_z1_2', 'overlap', rootGroup, { ...ao, flowCount: 12, flowColor: 0xfde68a, flowSpeed: 0.45 });
    addVesselM(AORTA.z3_4, 0.0122, 0.0118, COLORS.overlap, 'aorta_z3_4', 'overlap', rootGroup, { ...ao, flowCount: 16, flowColor: 0xfde68a, flowSpeed: 0.38 });
    addVesselM(AORTA.z5_8, 0.0118, 0.0112, COLORS.overlap, 'aorta_z5_8', 'overlap', rootGroup, { ...ao, flowCount: 18, flowColor: 0xfde68a, flowSpeed: 0.36 });

    addVesselM(INNOMINATE, 0.0058, 0.0050, COLORS.overlap, 'supra_aortic', 'overlap', rootGroup, ao);
    addVesselM(L_CCA_PROX, 0.0042, 0.0040, COLORS.overlap, 'supra_aortic', 'overlap', rootGroup, ao);
    addVesselM(L_LSA_PROX, 0.0048, 0.0044, COLORS.overlap, 'supra_aortic', 'overlap', rootGroup, ao);

    // Axillary-artery cannulation collars (cardiac arterial inflow / vascular conduit site)
    [-1, 1].forEach(side => {
      const axRing = new THREE.Mesh(new THREE.TorusGeometry(S(0.0068), S(0.0016), 12, 28), makeTissueMat(COLORS.overlap, { emissiveIntensity: 0.55 }));
      const ax = limbOf(side).AXA.pts;
      axRing.position.copy(M0(...pathAt(ax, 0.35)));
      axRing.lookAt(M0(...pathAt(ax, 0.5)));
      rootGroup.add(axRing);
      registerMesh(axRing, 'supra_aortic', 'overlap');
    });

    addVesselM(IVC_CAVOATRIAL, 0.0118, 0.0122, COLORS.overlap, 'cavo_atrial_ivc', 'overlap', rootGroup, { ...ao, flowCount: 8, flowColor: 0xfde68a, flowSpeed: 0.30 });

    [-1, 1].forEach(side => {
      const cfa = limbOf(side).CFA;
      addVesselM0(cfa.pts, cfa.r0, cfa.r1, COLORS.overlap, 'femoral_access', 'overlap', rootGroup, { emissiveIntensity: 0.42 });
      const accessCollar = new THREE.Mesh(new THREE.TorusGeometry(S(0.0078), S(0.0017), 12, 28), makeTissueMat(COLORS.overlap, { emissiveIntensity: 0.62 }));
      accessCollar.position.copy(M0(...pathAt(cfa.pts, 0.3)));
      accessCollar.lookAt(M0(...pathAt(cfa.pts, 0.42)));
      rootGroup.add(accessCollar);
      registerMesh(accessCollar, 'femoral_access', 'overlap');
    });
  }

  function buildVascularArterialAnatomy() {
    const V = COLORS.vascular;
    // Extracranial carotid & vertebral arteries
    [-1, 1].forEach(side => {
      const cca = side === 1 ? L_CCA : R_CCA;
      addVesselM(cca, 0.0042, 0.0040, V, 'carotid_arteries', 'vascular', rootGroup,
        { flowCount: 8, flowColor: 0x7dd3fc, flowSpeed: 0.34, radiusFnM: u => 0.0041 + Math.exp(-Math.pow((u - 0.95) * 8.0, 2)) * 0.0010 });
      addVesselM(onSide(L_ICA, side), 0.0036, 0.0028, V, 'carotid_arteries', 'vascular', rootGroup,
        { flowCount: 6, flowColor: 0x7dd3fc, flowSpeed: 0.34, radiusFnM: u => 0.0029 + Math.exp(-Math.pow(u * 6.0, 2)) * 0.0011 });
      addVesselM(onSide(L_ECA, side), 0.0030, 0.0020, V, 'carotid_arteries', 'vascular');
      addVesselM(onSide(L_VERT, side), 0.0022, 0.0018, V, 'carotid_arteries', 'vascular');
    });

    // Subclavian -> axillary -> brachial -> radial / ulnar
    [-1, 1].forEach(side => {
      const L = limbOf(side);
      addVesselM0(join(L.SCA.pts, L.AXA.pts), L.SCA.r0, L.AXA.r1, V, 'upper_limb', 'vascular', rootGroup, { flowCount: 8, flowColor: 0x7dd3fc, flowSpeed: 0.28 });
      addVesselM0(L.BRA.pts, L.BRA.r0, L.BRA.r1, V, 'upper_limb', 'vascular', rootGroup, { flowCount: 8, flowColor: 0x7dd3fc, flowSpeed: 0.26 });
      addVesselM0(L.RAD.pts, L.RAD.r0, L.RAD.r1, V, 'upper_limb', 'vascular');
      addVesselM0(L.ULN.pts, L.ULN.r0, L.ULN.r1, V, 'upper_limb', 'vascular');
    });
    // Brachiocephalic AV fistula marker (left antecubital fossa)
    const avfMarker = new THREE.Mesh(new THREE.SphereGeometry(S(0.0065), 16, 14), makeTissueMat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 0.65 }));
    avfMarker.position.copy(M0(...pathAt(LIMBS.L.BRA.pts, 0.97))); // left antecubital fossa (brachial bifurcation)
    rootGroup.add(avfMarker);
    registerMesh(avfMarker, 'upper_limb', 'vascular');

    // Visceral & renal branches
    addVesselM(CELIAC, 0.0040, 0.0036, V, 'visceral_renal', 'vascular');
    addVesselM(HEPATIC, 0.0030, 0.0022, V, 'visceral_renal', 'vascular');
    addVesselM(SPLENIC, 0.0032, 0.0024, V, 'visceral_renal', 'vascular');
    addVesselM(SMA, 0.0045, 0.0028, V, 'visceral_renal', 'vascular');
    addVesselM(R_RENAL, 0.0034, 0.0026, V, 'visceral_renal', 'vascular');
    addVesselM(L_RENAL, 0.0034, 0.0026, V, 'visceral_renal', 'vascular');
    addVesselM(IMA, 0.0024, 0.0018, V, 'visceral_renal', 'vascular');

    addVesselM(AORTA.z9, 0.0108, 0.0100, V, 'aorta_z9', 'vascular', rootGroup, { emissiveIntensity: 0.22, flowCount: 12, flowColor: 0x7dd3fc, flowSpeed: 0.34 });

    // Iliofemoral & run-off
    [-1, 1].forEach(side => {
      const L = limbOf(side), a = (k, sid, o) => addVesselM0(L[k].pts, L[k].r0, L[k].r1, V, sid, 'vascular', rootGroup, o);
      a('CIA', 'iliac_z10_11', { flowCount: 6, flowColor: 0x7dd3fc, flowSpeed: 0.30 });
      a('EIA', 'iliac_z10_11', { flowCount: 5, flowColor: 0x7dd3fc, flowSpeed: 0.30 });
      a('IIA', 'iliac_z10_11');
      a('SFA', 'lower_limb', { flowCount: 12, flowColor: 0x7dd3fc, flowSpeed: 0.26 });
      a('PFA', 'lower_limb');
      a('POP', 'lower_limb', { flowCount: 4, flowColor: 0x7dd3fc, flowSpeed: 0.24 });
      addVesselM0(join(L.ATA.pts, L.DPA.pts), L.ATA.r0, L.DPA.r1, V, 'lower_limb', 'vascular', rootGroup, { flowCount: 8, flowColor: 0x7dd3fc, flowSpeed: 0.22 });
      a('PTA', 'lower_limb');
      a('FIB', 'lower_limb');
    });
  }

  function buildVenousAnatomy() {
    const vOpts = { emissiveIntensity: 0.16, opacity: 0.82 };
    const VN = COLORS.venous;
    addVesselM(SVC, 0.0098, 0.0090, VN, 'venous_system', 'venous', venousGroup, vOpts);
    addVesselM(L_BCV, 0.0074, 0.0068, VN, 'venous_system', 'venous', venousGroup, vOpts);
    addVesselM(R_BCV, 0.0078, 0.0070, VN, 'venous_system', 'venous', venousGroup, vOpts);
    [-1, 1].forEach(side => {
      const ijv = side === 1 ? L_IJV : [[-0.043, 0.600, 0.025], ...mirrorX(L_IJV.slice(1))];
      addVesselM(ijv, 0.0066, 0.0048, VN, 'venous_system', 'venous', venousGroup, vOpts);
      const L = limbOf(side);
      addVesselM0(join(L.SCV.pts, L.AXV.pts, L.BRV.pts), L.SCV.r0, L.BRV.r1, VN, 'venous_system', 'venous', venousGroup, vOpts);
      addVesselM0(L.BASV.pts, L.BASV.r0, L.BASV.r1, 0x818cf8, 'venous_system', 'venous', venousGroup, vOpts);
      addVesselM0(L.CEPH.pts, L.CEPH.r0, L.CEPH.r1, 0x818cf8, 'venous_system', 'venous', venousGroup, vOpts);
    });
    // Venous return flows UPWARD (legs -> iliacs -> IVC)
    addVesselM(IVC_INFRA, 0.0112, 0.0118, VN, 'venous_system', 'venous', venousGroup, { ...vOpts, flowCount: 12, flowColor: 0xa5b4fc, flowSpeed: 0.22 });
    [-1, 1].forEach(side => {
      const L = limbOf(side);
      // deep veins drawn foot -> groin so the flow particles run upward
      addVesselM0(join(rev(L.PTV.pts), rev(L.POPV.pts), rev(L.FV.pts)), L.PTV.r1, L.FV.r0, VN, 'venous_system', 'venous', venousGroup, { ...vOpts, flowCount: 14, flowColor: 0xa5b4fc, flowSpeed: 0.16 });
      addVesselM0(rev(L.ATV.pts), L.ATV.r1, L.ATV.r0, VN, 'venous_system', 'venous', venousGroup, vOpts);
      addVesselM((side === 1 ? L_ILIAC_VEIN : R_ILIAC_VEIN).slice(1), 0.0062, 0.0072, VN, 'venous_system', 'venous', venousGroup, { ...vOpts, flowCount: 6, flowColor: 0xa5b4fc, flowSpeed: 0.20 });
      addVesselM0(rev(L.GSV.pts), L.GSV.r1, L.GSV.r0, 0x818cf8, 'venous_system', 'venous', venousGroup, { ...vOpts, flowCount: 8, flowColor: 0xa5b4fc, flowSpeed: 0.12 });
      addVesselM0(rev(L.SSV.pts), L.SSV.r1, L.SSV.r0, 0x818cf8, 'venous_system', 'venous', venousGroup, vOpts);
    });
  }

  // ---- HEMODYNAMIC BLOOD-FLOW PARTICLE SYSTEM ----
  let flowPoints = null;
  const flowParticles = [];
  function buildHemodynamicFlow() {
    const positions = [];
    const colors = [];
    const cObj = new THREE.Color();
    flowTracks.forEach(tr => {
      cObj.setHex(tr.colorHex);
      for (let i = 0; i < tr.count; i++) {
        const phase = i / tr.count;
        const pt = tr.curve.getPointAt(phase);
        positions.push(pt.x, pt.y, pt.z);
        colors.push(cObj.r, cObj.g, cObj.b);
        flowParticles.push({ curve: tr.curve, phase, speed: tr.speed, isVenous: tr.isVenous });
      }
    });
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.16,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    flowPoints = new THREE.Points(geom, mat);
    flowGroup.add(flowPoints);
  }

  // ---- 6-MODE 3D SURGICAL REPAIR & PATHOLOGY OVERLAYS (authored on the same VH_M centrelines) ----
  const pathologyGroups = {};
  function buildSurgicalOverlays() {
    const tube = (pts, rM, mat, segs = 24, rad = 12) => new THREE.Mesh(new THREE.TubeGeometry(curveM(pts), segs, S(rM), rad, false), mat);
    const tube0 = (pts, rM, mat, segs = 24, rad = 12) => new THREE.Mesh(new THREE.TubeGeometry(curveM0(pts), segs, S(rM), rad, false), mat); // native-frame points
    const taperedSac = (pts, fnM, mat) => new THREE.Mesh(buildTaperedTubeGeometry(curveM(pts), 40, 20, u => S(fnM(u))), mat);

    // 1. Type A Dissection + Bentall Composite Dacron Graft (Cardiac)
    const gTypeA = new THREE.Group();
    gTypeA.add(tube([...AORTA.z0ab, ...AORTA.z0c.slice(1)], 0.0190, new THREE.MeshStandardMaterial({ color: 0xffe4e6, emissive: 0xff1e42, emissiveIntensity: 0.55, roughness: 0.35, wireframe: true, transparent: true, opacity: 0.88 }), 28, 16));
    const valveRing = new THREE.Mesh(new THREE.TorusGeometry(S(0.016), S(0.0028), 10, 24), new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.8, roughness: 0.2, emissive: 0xef4444, emissiveIntensity: 0.4 }));
    valveRing.position.copy(M(...AORTA.z0ab[0]));
    valveRing.lookAt(M(...AORTA.z0ab[1]));
    gTypeA.add(valveRing);
    gTypeA.visible = false;
    pathologyGroup.add(gTypeA);
    pathologyGroups.type_a = gTypeA;

    // 2. Type B Dissection: Frozen Elephant Trunk (Cardiac) + TEVAR extension (Vascular)
    const gTypeB = new THREE.Group();
    gTypeB.add(tube(AORTA.z1_2, 0.0158, new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xef4444, emissiveIntensity: 0.45, transparent: true, opacity: 0.72 }), 22, 14));
    gTypeB.add(tube([...AORTA.z3_4, [0.013, 0.420, -0.027]], 0.0150, new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.75, wireframe: true, transparent: true, opacity: 0.92 }), 24, 12));
    gTypeB.visible = false;
    pathologyGroup.add(gTypeB);
    pathologyGroups.type_b = gTypeB;

    // 3. Crawford Extent II TAAA + fenestrated/branched EVAR
    const gBevar = new THREE.Group();
    gBevar.add(taperedSac(AORTA.z5_8, u => 0.012 + Math.sin(Math.PI * u) * 0.014, new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.35, transparent: true, opacity: 0.38 })));
    gBevar.add(tube(AORTA.z5_8, 0.0115, new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.75, wireframe: true })));
    const bridgeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.7, wireframe: true });
    [R_RENAL, L_RENAL, CELIAC, SMA.slice(0, 4)].forEach(br => gBevar.add(tube(br.slice(0, 4), 0.0042, bridgeMat, 12, 8)));
    gBevar.visible = false;
    pathologyGroup.add(gBevar);
    pathologyGroups.taaa_bevar = gBevar;

    // 4. Infrarenal AAA + bifurcated EVAR
    const gAAA = new THREE.Group();
    gAAA.add(taperedSac(AORTA.z9, u => 0.0105 + Math.sin(Math.PI * Math.min(1, u * 1.15)) * 0.020, new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35, transparent: true, opacity: 0.36 })));
    const evarMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.75, wireframe: true });
    gAAA.add(tube(AORTA.z9, 0.0105, evarMat, 20, 12));
    [-1, 1].forEach(side => gAAA.add(tube0(limbOf(side).CIA.pts, 0.0070, evarMat, 14, 10)));
    gAAA.visible = false;
    pathologyGroup.add(gAAA);
    pathologyGroups.aaa = gAAA;

    // 5. Peripheral VA-ECMO: right femoral arterial + venous drainage cannula (tip at cavo-atrial junction) + distal perfusion cannula
    const gEcmo = new THREE.Group();
    // Right groin: cannulas enter through the skin and follow the registered CFA / femoral vein
    const RL = LIMBS.R, cfaMid = pathAt(RL.CFA.pts, 0.55), fvMid = pathAt(RL.FV.pts, 0.25), sfa = pathAt(RL.SFA.pts, 0.12);
    const add3 = (p, d) => [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
    const hub = add3(cfaMid, [-0.035, -0.130, 0.110]);
    const artCan = [hub, add3(cfaMid, [-0.008, -0.045, 0.035]), cfaMid, pathAt(RL.CFA.pts, 0.15), pathAt(RL.EIA.pts, 0.6)];
    const venCan = [add3(fvMid, [-0.030, -0.125, 0.105]), add3(fvMid, [-0.006, -0.040, 0.030]), fvMid, pathAt(RL.FV.pts, 0.02), ...[...R_ILIAC_VEIN.slice(1, 5), [-0.012, 0.170, 0.019], [-0.010, 0.250, 0.018], [-0.022, 0.318, 0.004], [-0.027, 0.383, -0.012], [-0.022, 0.440, 0.004]].map(toNative)];
    const dpcCan = [hub, add3(sfa, [-0.010, -0.040, 0.060]), sfa];
    gEcmo.add(tube0(artCan, 0.0042, new THREE.MeshStandardMaterial({ color: 0xf87171, emissive: 0xef4444, emissiveIntensity: 0.65 }), 20, 12));
    gEcmo.add(tube0(venCan, 0.0048, new THREE.MeshStandardMaterial({ color: 0x818cf8, emissive: 0x6366f1, emissiveIntensity: 0.65 }), 48, 12));
    gEcmo.add(tube0(dpcCan, 0.0026, new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.85 }), 18, 10));
    gEcmo.visible = false;
    pathologyGroup.add(gEcmo);
    pathologyGroups.ecmo_access = gEcmo;
  }

  // =========================================================================
  // 3c. CORONARY TOOLKIT — dominance, SCCT segment labels, CABG & PCI overlays
  // -------------------------------------------------------------------------
  // Ordered (ostium -> distal) centrelines of the real HRA coronary meshes, extracted by
  // mesh-geodesic distance from each branch's parent (tools/coronary-paths.mjs). VH_M metres.
  // NB: the HRA mesh named "diagonal_branch_of_left_anterior_descending_artery" runs in the left
  // AV groove beside the coronary sinus and gives off the obtuse marginal — i.e. the course of
  // the left circumflex — so it is presented as the LCx (original name kept in the tooltip).
  // =========================================================================
  // Arc-length interpolation along a centreline; optional outward push from the heart centre.
  function pathAt(pts, t, outward = 0) {
    const seg = []; let L = 0;
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); seg.push(l); L += l; }
    let s = Math.max(0, Math.min(1, t)) * L, i = 0;
    while (i < seg.length - 1 && s > seg[i]) { s -= seg[i]; i++; }
    const f = seg[i] ? s / seg[i] : 0, a = pts[i], b = pts[i + 1] || a;
    const p = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    if (outward) { const c = HEART_NATIVE, d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], n = Math.hypot(...d) || 1; for (let k = 0; k < 3; k++) p[k] += d[k] / n * outward; }
    return p;
  }
  const subPath = (pts, t0, t1, n = 8, outward = 0) => Array.from({ length: n }, (_, i) => pathAt(pts, t0 + (t1 - t0) * i / (n - 1), outward));

  // Heart-local overlay group: children are authored in VH_M world metres (offset cancels the pivot),
  // and they beat with the heart.
  const coronaryOverlayGroup = new THREE.Group();
  heartPulseGroup.add(coronaryOverlayGroup);
  const dominanceParts = { lcxExt: null, rcaShort: null };
  const VH_MESH = {}; // HRA mesh key -> THREE.Mesh (filled by the GLB loader)

  function buildCoronaryOverlays() {
    coronaryOverlayGroup.position.copy(M0(...HEART_NATIVE)).multiplyScalar(-1);
    const tube = (pts, rM, mat, segs = 48, rad = 10) => new THREE.Mesh(new THREE.TubeGeometry(curveM0(pts), segs, S(rM), rad, false), mat);
    const ring = (p, toward, rM, mat) => { const m = new THREE.Mesh(new THREE.TorusGeometry(S(rM), S(rM * 0.28), 8, 20), mat); m.position.copy(M0(...p)); m.lookAt(M0(...toward)); return m; };

    // Dominance variants (procedural, registered as coronaries so they pick/highlight like the real tree)
    const lcxExt = addVesselM0(subPath(CORO.AVG_LEFT, 0, 1, 9, 0.0042), 0.0019, 0.0015, 0xff3030, 'coronaries', 'cardiac', coronaryOverlayGroup, { emissive: 0xff1a1a, emissiveIntensity: 0.55, opacity: 1.0 });
    lcxExt.userData.label = 'LCx continuation to the crux (left/co-dominant pattern)';
    lcxExt.visible = false;
    const rcaShort = addVesselM0(subPath(CORO.RCA, 0, 0.47, 9, 0.0006), 0.0026, 0.0016, 0xff3030, 'coronaries', 'cardiac', coronaryOverlayGroup, { emissive: 0xff1a1a, emissiveIntensity: 0.55, opacity: 1.0 });
    rcaShort.userData.label = 'Non-dominant RCA (ends at the acute margin)';
    rcaShort.visible = false;
    dominanceParts.lcxExt = lcxExt; dominanceParts.rcaShort = rcaShort;

    // CABG ×3: in-situ LIMA -> mid LAD (arterial), aorto-coronary SVGs -> OM1 and -> PDA (venous conduits)
    const gCabg = new THREE.Group();
    const limaMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, emissive: 0xe11d48, emissiveIntensity: 0.45, roughness: 0.35 });
    const svgMat = new THREE.MeshStandardMaterial({ color: 0x6d6af0, emissive: 0x3730a3, emissiveIntensity: 0.35, roughness: 0.4 }); // vein conduit = venous indigo
    const anaMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xffffff, emissiveIntensity: 0.35, metalness: 0.4, roughness: 0.3 });
    const ladTarget = pathAt(CORO.LAD, 0.45, 0.0035), ladNext = pathAt(CORO.LAD, 0.50, 0.0035);
    const lima = [...[[0.045, 0.611, 0.004], [0.044, 0.598, 0.030], [0.036, 0.572, 0.072], [0.032, 0.540, 0.088], [0.036, 0.510, 0.092], [0.042, 0.490, 0.090]].map(toNative), ladTarget];
    gCabg.add(tube(lima, 0.0021, limaMat, 64));
    gCabg.add(ring(ladTarget, ladNext, 0.0030, anaMat));
    const omTarget = pathAt(CORO.OM, 0.70, 0.0035);
    const svgOm = [...[[0.000, 0.530, 0.045], [0.010, 0.540, 0.055], [0.028, 0.538, 0.058], [0.048, 0.522, 0.052], [0.068, 0.506, 0.040], [0.072, 0.494, 0.028]].map(toNative), omTarget];
    gCabg.add(tube(svgOm, 0.0026, svgMat, 64));
    gCabg.add(ring(svgOm[0], toNative([0.0, 0.528, 0.030]), 0.0034, anaMat));
    gCabg.add(ring(omTarget, pathAt(CORO.OM, 0.8, 0.0035), 0.0032, anaMat));
    const pdaTarget = pathAt(CORO.PDA, 0.40, 0.0040);
    const svgPda = [...[[-0.010, 0.521, 0.046], [-0.022, 0.507, 0.064], [-0.033, 0.482, 0.073], [-0.036, 0.457, 0.074], [-0.029, 0.433, 0.069], [-0.012, 0.418, 0.060], [0.010, 0.418, 0.051]].map(toNative), pdaTarget];
    gCabg.add(tube(svgPda, 0.0026, svgMat, 72));
    gCabg.add(ring(svgPda[0], toNative([-0.008, 0.520, 0.030]), 0.0034, anaMat));
    gCabg.add(ring(pdaTarget, pathAt(CORO.PDA, 0.5, 0.004), 0.0032, anaMat));
    gCabg.visible = false;
    coronaryOverlayGroup.add(gCabg);
    pathologyGroups.cabg = gCabg;

    // PCI: drug-eluting stent across the proximal–mid LAD (segments 6–7) with a culprit-lesion marker
    const gPci = new THREE.Group();
    const stentMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0x94a3b8, emissiveIntensity: 0.5, metalness: 0.9, roughness: 0.25, wireframe: true });
    gPci.add(tube(subPath(CORO.LAD, 0.05, 0.30, 10, 0.0004), 0.0032, stentMat, 40, 12));
    const lesion = new THREE.Mesh(new THREE.SphereGeometry(S(0.0034), 16, 12), new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.6, transparent: true, opacity: 0.55 }));
    lesion.position.copy(M0(...pathAt(CORO.LAD, 0.17, 0.0004)));
    gPci.add(lesion);
    gPci.visible = false;
    coronaryOverlayGroup.add(gPci);
    pathologyGroups.pci = gPci;
  }

  function setDominance(mode, silent = false) {
    if (!DOMINANCE_INFO[mode]) return;
    if (SEX === 'female') { // the VH_F heart's own (HRA-labelled) pattern is shown as-is; no procedural variants
      mode = 'left';
      appState.dominance = mode;
      coroSegEls.forEach(s => { s.domOk = s.dom.split(' ').includes(mode); });
      document.querySelectorAll('.dom-btn').forEach(b => { const on = b.dataset.dom === mode; b.classList.toggle('bg-slate-700', on); b.classList.toggle('text-white', on); });
      applyVisualMaterials();
      if (!silent) showToast('VH Female heart: the HRA labels its PDA and posterolateral branch as circumflex branches (left-dominant). Dominance variants are shown on the male model.');
      return;
    }
    appState.dominance = mode;
    if (dominanceParts.lcxExt) dominanceParts.lcxExt.visible = (mode !== 'right');
    if (dominanceParts.rcaShort) dominanceParts.rcaShort.visible = (mode === 'left') && !!VH_MESH.right_coronary_artery;
    const rca = VH_MESH.right_coronary_artery, pda = VH_MESH.right_posterior_descending_artery;
    if (rca) {
      rca.userData.ghost = (mode === 'left');
      rca.userData.label = mode === 'left' ? 'RCA course in right-dominant hearts (ghosted)' : 'Right coronary artery (RCA)';
    }
    if (pda) pda.userData.label = mode === 'left' ? 'Posterior descending artery (L-PDA, from LCx) — seg 15' : 'Posterior descending artery (R-PDA, from RCA) — seg 4';
    document.querySelectorAll('.dom-btn').forEach(b => {
      const on = b.dataset.dom === mode;
      b.classList.toggle('bg-slate-700', on); b.classList.toggle('text-white', on);
    });
    coroSegEls.forEach(s => { s.domOk = s.dom.split(' ').includes(mode); });
    applyVisualMaterials();
    if (!silent) { const d = DOMINANCE_INFO[mode]; showToast(`${d.label} (${d.pct} of people): ${d.note}`); }
  }

  // Floating segment chips (projected each frame like the Ishimaru zone labels)
  const coroLayer = document.createElement('div');
  coroLayer.className = 'absolute inset-0 pointer-events-none overflow-hidden';
  coroLayer.style.display = 'none';
  document.getElementById('canvas-wrap').appendChild(coroLayer);
  const coroSegEls = CORONARY_SEGMENTS.map(sg => {
    const el = document.createElement('div');
    el.className = 'coro-seg absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-bold bg-slate-950/85 text-rose-200 border border-rose-400/60 shadow';
    el.innerHTML = `<span class="text-white">${sg.num}</span> ${sg.abbr}`;
    el.title = `Segment ${sg.num}: ${sg.name}`;
    coroLayer.appendChild(el);
    const p = pathAt(CORO[sg.path], sg.t, 0.006);
    const out = new THREE.Vector3(p[0] - HEART_NATIVE[0], p[1] - HEART_NATIVE[1], p[2] - HEART_NATIVE[2]).normalize();
    return { ...sg, el, pos: M0(...p), out, domOk: sg.dom.split(' ').includes('right') };
  });
  const coroTmp = new THREE.Vector3(), coroView = new THREE.Vector3();
  function updateCoronaryLabels() {
    if (!appState.showSegments) return;
    const w = canvasWrap.clientWidth, h = canvasWrap.clientHeight;
    coroSegEls.forEach(s => {
      if (!s.domOk) { s.el.style.display = 'none'; return; }
      coroTmp.copy(s.pos).project(camera);
      if (coroTmp.z > 1 || Math.abs(coroTmp.x) > 1.1 || Math.abs(coroTmp.y) > 1.1) { s.el.style.display = 'none'; return; }
      s.el.style.display = 'block';
      s.el.style.left = (coroTmp.x * 0.5 + 0.5) * w + 'px';
      s.el.style.top = (-coroTmp.y * 0.5 + 0.5) * h + 'px';
      coroView.copy(camera.position).sub(s.pos).normalize();
      s.el.style.opacity = coroView.dot(s.out) > -0.05 ? '1' : '0.35'; // dim segments on the far side of the heart
    });
  }

  buildFallbackBody();
  buildSkeletonAndOrgans();
  buildCardiacAnatomy();
  buildOverlapAnatomy();
  buildVascularArterialAnatomy();
  buildVenousAnatomy();
  buildHemodynamicFlow();
  buildSurgicalOverlays();
  buildCoronaryOverlays();

  // ---- LOAD REAL NIH HuBMAP VISIBLE HUMAN CT-DERIVED .GLB MESHES ----
  // All four share the VH_M reference frame and are placed with the SAME transform
  // (uniform VH_SCALE, no per-model re-centring) so they stay registered with each
  // other and with every procedural vessel above.
  let loadedRealCount = 0;
  const REAL_TOTAL = 4;
  function updateCtBadge() {
    if (loadedRealCount >= REAL_TOTAL) {
      ctBadge.textContent = `NIH Visible Human ${SEX === 'female' ? 'Female' : 'Male'} 3D`;
      ctBadge.className = 'text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
    } else {
      ctBadge.textContent = `Loading CT Organs (${loadedRealCount}/${REAL_TOTAL})…`;
    }
  }

  // Place a VH_M-frame GLB. Children of heartPulseGroup are offset so the beat pivots on the heart centre.
  // meshopt-compressed GLBs carry quantized (normalized integer) attributes. Expand them to Float32
  // once (getX/Y/Z de-normalise in r170) so picking, bounds and the BVH work on plain floats.
  function dequantizeVH(obj) {
    obj.traverse(child => {
      if (!child.isMesh || !child.geometry) return;
      const g = child.geometry;
      Object.keys(g.attributes).forEach(name => {
        const at = g.attributes[name];
        if (at.array instanceof Float32Array && !at.isInterleavedBufferAttribute && !at.normalized) return;
        const n = at.count, sz = at.itemSize, out = new Float32Array(n * sz);
        for (let i = 0; i < n; i++) {
          out[i * sz] = at.getX(i);
          if (sz > 1) out[i * sz + 1] = at.getY(i);
          if (sz > 2) out[i * sz + 2] = at.getZ(i);
          if (sz > 3) out[i * sz + 3] = at.getW(i);
        }
        g.setAttribute(name, new THREE.BufferAttribute(out, sz));
      });
      g.computeBoundingBox(); g.computeBoundingSphere();
      g.computeBoundsTree(); // three-mesh-bvh
    });
  }

  function placeVH(obj, inHeartGroup = false) {
    dequantizeVH(obj);
    obj.scale.setScalar(VH_SCALE);
    if (inHeartGroup) obj.position.copy(M0(...HEART_NATIVE)).multiplyScalar(-1);
    else obj.position.set(0, 0, 0);
  }

  // Kept for user-supplied (unregistered) GLBs only.
  function normalizeAndPlaceGLB(gltfScene, targetHeight, targetCenterVec) {
    const box = new THREE.Box3().setFromObject(gltfScene);
    const size = new THREE.Vector3(), center = new THREE.Vector3();
    box.getSize(size); box.getCenter(center);
    const scale = targetHeight / Math.max(size.y, 0.001);
    gltfScene.scale.setScalar(scale);
    gltfScene.position.set(
      targetCenterVec.x - center.x * scale,
      targetCenterVec.y - center.y * scale,
      targetCenterVec.z - center.z * scale
    );
  }

  const prettyVH = nm => {
    const s = nm.replace(/^VH_[MF]_/, '').replace(/_/g, ' ').trim();
    return s.charAt(0).toUpperCase() + s.slice(1);
  };
  const VH_LABELS = {
    left_coronary_artery: 'Left main coronary artery (LMCA)',
    left_anterior_descending_artery: 'Left anterior descending artery (LAD)',
    diagonal_branch_of_anterior_descending_branch_of_left_coronary_artery: 'Diagonal branch of the LAD (D1)',
    diagonal_branch_of_left_anterior_descending_artery: 'Left circumflex artery (LCx) — HRA name: "diagonal branch of LAD"',
    left_marginal_branch: 'Obtuse (left) marginal branch (OM)',
    right_coronary_artery: 'Right coronary artery (RCA)',
    right_marginal_artery: 'Acute (right) marginal artery (AM)',
    right_posterior_descending_artery: 'Posterior descending artery (PDA)',
    great_cardiac_vein: 'Great cardiac vein',
    middle_cardiac_vein: 'Middle cardiac vein',
    small_cardiac_vein: 'Small cardiac vein',
    anterior_cardiac_vein: 'Anterior cardiac vein',
    coronary_sinus: 'Coronary sinus (retrograde cardioplegia target)',
    posterior_vein_of_left_ventricle: 'Posterior vein of the left ventricle',
    oblique_vein_of_left_atrium: 'Oblique vein of the left atrium (Marshall)',
    pulmonary_trunk: 'Main pulmonary artery (trunk)',
    left_circumflex_artery: 'Left circumflex artery (LCx)',
    left_posterior_descending_branch_of_circumflex_branch_of_left_coronary_artery: 'Posterior descending artery (L-PDA, from LCx per HRA label) — seg 15',
    posterior_left_ventricular_branch: 'Posterolateral branch (L-PLB, from LCx per HRA label) — seg 18',
    diagonal_branch_of_left_anterior_descending_artery_F: 'Diagonal branch of the LAD (D1)',
    left_marginal_vein: 'Left marginal vein',
    left_ventricle: 'Left ventricle', right_ventricle: 'Right ventricle',
    pulmonary_artery_L: 'Left pulmonary artery',
    pulmonary_artery_R: 'Right pulmonary artery',
    pulmonary_vein_R_sup: 'Right superior pulmonary vein',
    pulmonary_vein_R_inf: 'Right inferior pulmonary vein',
    pulmonary_vein_L_sup: 'Left superior pulmonary vein',
    pulmonary_vein_L_inf: 'Left inferior pulmonary vein',
    left_cardiac_atrium: 'Left atrium', right_cardiac_atrium: 'Right atrium',
    heart_left_ventricle: 'Left ventricle', heart_right_ventricle: 'Right ventricle',
    interventricular_septum: 'Interventricular septum',
    mitral_valve: 'Mitral valve', tricuspid_valve: 'Tricuspid valve', aortic_valve: 'Aortic valve', pulmonary_valve: 'Pulmonary valve'
  };
  const vhLabel = nm => { const k = nm.replace(/^VH_[MF]_/, ''); return (SEX === 'female' && VH_LABELS[k + '_F']) || VH_LABELS[k] || prettyVH(nm); };

  function loadRealVisibleHumanGLBs() {
    if (typeof THREE.GLTFLoader !== 'function') {
      ctBadge.textContent = 'Procedural 3D Mode'; if (loadBar) loadBar.classList.add('hidden');
      return;
    }
    const gltfLoader = new THREE.GLTFLoader();
    gltfLoader.setCrossOrigin('anonymous');
    const hasMeshopt = typeof MeshoptDecoder !== 'undefined';
    if (hasMeshopt) gltfLoader.setMeshoptDecoder(MeshoptDecoder);
    // Progress across all models (bytes); a URL that fails falls through to the next source.
    const progress = {};
    const reportProgress = () => {
      let got = 0, tot = 0;
      Object.values(progress).forEach(p => { got += p.loaded; tot += p.total; });
      if (loadBar) {
        const pct = tot ? Math.min(100, Math.round(100 * got / tot)) : 0;
        loadBarFill.style.width = pct + '%';
        loadBarText.textContent = `Loading NIH Visible Human models… ${(got / 1048576).toFixed(1)} MB`;
      }
    };
    const loader = {
      load(urls, onLoad, _onProgress, onError) {
        const list = (Array.isArray(urls) ? urls : [urls]).filter(u => hasMeshopt || !/^models\//.test(u));
        const key = list[list.length - 1];
        const attempt = i => {
          if (i >= list.length) { delete progress[key]; reportProgress(); finishOne(); if (onError) onError(); return; }
          gltfLoader.load(list[i], gltf => { progress[key] = { loaded: progress[key] ? progress[key].total : 1, total: progress[key] ? progress[key].total : 1 }; reportProgress(); onLoad(gltf); finishOne(); },
            e => { if (e && e.total) { progress[key] = { loaded: e.loaded, total: e.total }; reportProgress(); } },
            () => attempt(i + 1));
        };
        attempt(0);
      }
    };
    let pending = 4;
    const finishOne = () => { if (--pending <= 0 && loadBar) loadBar.classList.add('opacity-0'); };
    updateCtBadge();

    loader.load(REAL_CT_GLBS.body, (gltf) => {
      const obj = gltf.scene;
      const bodyGlass = trackedGlassMat(0x7dd3fc, 2.25, 0.56);
      obj.traverse(child => {
        if (child.isMesh) { child.material = bodyGlass; child.renderOrder = 2; }
      });
      placeVH(obj);
      realBodyGroup.add(obj);
      fallbackBodyGroup.visible = false;
      loadedRealCount++;
      updateCtBadge();
    }, undefined, () => { if (loadedRealCount === 0) ctBadge.textContent = 'Offline Procedural 3D'; });

    const CHAMBER_COLORS = {
      heart_left_ventricle: 0x5c0a14, heart_right_ventricle: 0x6e0d17, interventricular_septum: 0x4c0519,
      left_ventricle: 0x5c0a14, right_ventricle: 0x6e0d17, // VH_F naming
      left_cardiac_atrium: 0x7a1622, right_cardiac_atrium: 0x74141f
    };
    loader.load(REAL_CT_GLBS.heart, (gltf) => {
      const obj = gltf.scene;
      obj.traverse(child => {
        if (child.isMesh) {
          const key = (child.name || '').replace(/^VH_[MF]_/, '');
          let sid = 'heart_chambers', col = CHAMBER_COLORS[key] || 0xc81e1e;
          if (key.includes('valve')) { sid = 'heart_valves'; col = 0xfca5a5; }
          else if (key.includes('papillary')) { col = 0xf43f5e; }
          child.material = makeTissueMat(col, { emissiveIntensity: 0.06, roughness: 0.42, bumpScale: 0.014 });
          registerMesh(child, sid, 'cardiac');
          child.userData.label = vhLabel(child.name || '');
        }
      });
      placeVH(obj, true);
      realHeartGroup.add(obj);
      fallbackHeartGroup.visible = false;
      loadedRealCount++;
      updateCtBadge();
      applyVisualMaterials();
    }, undefined, () => {});

    // Real coronary arteries, cardiac veins and pulmonary vessels (VH_M_Blood_Vasculature_Heart).
    // The aorta / cavae / arch branches in this file are hidden: the zone-segmented procedural
    // vessels above are drawn on exactly the same centrelines.
    loader.load(REAL_CT_GLBS.cardiacVasculature, (gltf) => {
      const obj = gltf.scene;
      const hide = [];
      obj.traverse(child => {
        if (!child.isMesh) return;
        const key = (child.name || '').replace(/^VH_[MF]_/, '');
        let sid = null, col = 0, emi = 0.35, emiHex;
        // Order matters: pulmonary vessels first, then cardiac veins (e.g. VH_F "left_marginal_vein"), then arteries.
        if (/pulmonary_vein/.test(key)) { sid = 'heart_chambers'; col = 0xf87171; emi = 0.22; }
        else if (/pulmonary_trunk|pulmonary_artery/.test(key)) { sid = 'pulmonary_trunk'; col = 0xe11d48; emi = 0.22; }
        else if (/vena_cava|brachiocephalic_vein/.test(key)) { sid = null; }
        else if (/vein|coronary_sinus/.test(key)) { sid = 'coronaries'; col = 0x9d174d; emi = 0.30; } // cardiac-family wine (not the indigo 'Venous' key)
        else if (/coronary_artery|descending_artery|descending_branch|circumflex|marginal|diagonal|posterior_left_ventricular/.test(key)) { sid = 'coronaries'; col = 0xff3030; emi = 0.55; emiHex = 0xff1a1a; } // bright scarlet: cardiac family
        if (!sid) { hide.push(child); return; }
        child.material = makeTissueMat(col, { emissive: emiHex !== undefined ? emiHex : col, emissiveIntensity: emi, roughness: 0.24, bumpScale: 0.004, opacity: 1.0 });
        child.renderOrder = 1;
        registerMesh(child, sid, 'cardiac');
        child.userData.label = vhLabel(child.name || '');
        VH_MESH[key] = child;
      });
      hide.forEach(m => { m.visible = false; });
      placeVH(obj, true);
      realCardiacVascGroup.add(obj);
      fallbackGreatVesselGroup.visible = false;
      setDominance(appState.dominance, true);
      loadedRealCount++;
      updateCtBadge();
      applyVisualMaterials();
    }, undefined, () => {});

    loader.load(REAL_CT_GLBS.lungs, (gltf) => {
      const obj = gltf.scene;
      const lungGlass = trackedGlassMat(0x94a3b8, 2.4, 0.24);
      obj.traverse(child => { if (child.isMesh) child.material = lungGlass; });
      placeVH(obj);
      realLungsGroup.add(obj);
      fallbackLungsGroup.visible = false;
      loadedRealCount++;
      updateCtBadge();
    }, undefined, () => {});
  }
  loadRealVisibleHumanGLBs();

  // Custom .GLB drop-in loader
  const glbInput = document.getElementById('glb-file-input');
  if (glbInput) {
    glbInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file || typeof THREE.GLTFLoader !== 'function') return;
      const url = URL.createObjectURL(file);
      const loader = new THREE.GLTFLoader();
      loader.load(url, (gltf) => {
        while (customGlbGroup.children.length) customGlbGroup.remove(customGlbGroup.children[0]);
        const obj = gltf.scene;
        normalizeAndPlaceGLB(obj, 16.5, new THREE.Vector3(0, 0, 0));
        customGlbGroup.add(obj);
        bodyGroup.visible = false;
        URL.revokeObjectURL(url);
        showToast('Loaded custom 3D GLB: ' + file.name);
      }, undefined, () => { URL.revokeObjectURL(url); showToast('Could not parse that GLB file'); });
    });
  }

  // =========================================================================
  // 4. ISHIMARU ZONE 0–11 3D-PROJECTED FLOATING LABELS
  // =========================================================================
  const ZONE_MARKERS = [
    { code: 'Z0A–B Root', pos: M(-0.080, 0.505, 0.045), id: 'aorta_z0ab', cls: 'bg-red-600/90 text-white border border-red-300/60' },
    { code: 'Z0C Distal Asc', pos: M(-0.085, 0.540, 0.040), id: 'aorta_z0c', cls: 'bg-amber-500/90 text-slate-950 border border-amber-200' },
    { code: 'Z1–2 Arch', pos: M(0.070, 0.585, 0.010), id: 'aorta_z1_2', cls: 'bg-amber-500/90 text-slate-950 border border-amber-200' },
    { code: 'Z3–4 DTA', pos: M(0.080, 0.495, -0.035), id: 'aorta_z3_4', cls: 'bg-amber-500/90 text-slate-950 border border-amber-200' },
    { code: 'Z5–8 TAAA', pos: M(0.080, 0.375, -0.015), id: 'aorta_z5_8', cls: 'bg-amber-500/90 text-slate-950 border border-amber-200' },
    { code: 'Z9 Infrarenal', pos: M(0.080, 0.245, 0.025), id: 'aorta_z9', cls: 'bg-sky-500/90 text-slate-950 border border-sky-200' },
    { code: 'Z10–11 Iliac', pos: M(-0.105, 0.115, 0.040), id: 'iliac_z10_11', cls: 'bg-sky-500/90 text-slate-950 border border-sky-200' },
    { code: 'CFA Access (shared)', pos: M(0.140, 0.020, 0.070), id: 'femoral_access', cls: 'bg-amber-500/90 text-slate-950 border border-amber-200' }
  ];

  const zoneLabelEls = ZONE_MARKERS.map(zm => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `zone-label ${zm.cls}`;
    el.textContent = zm.code;
    el.addEventListener('click', (e) => { e.stopPropagation(); selectStructure(zm.id, true); });
    labelsLayer.appendChild(el);
    return { ...zm, el };
  });

  // =========================================================================
  // 5. CAMERA CONTROLLER, RAYCASTING & INTERACTIVE STATE
  // =========================================================================
  const CAMERA_PRESETS = {
    full:     { target: new THREE.Vector3(0, -0.15, 0), theta: 0.22, phi: 1.46, radius: 24.8 },
    heart:    { target: M(0.012, 0.495, 0.025), theta: 0.30, phi: 1.40, radius: 4.6 },
    coronary: { target: M(0.019, 0.476, 0.040), theta: 0.12, phi: 1.36, radius: 2.9 },
    arch:     { target: M(0.008, 0.545, 0.000), theta: 0.70, phi: 1.36, radius: 5.4 },
    taaa:     { target: M(0.012, 0.340, -0.005), theta: 0.40, phi: 1.48, radius: 6.6 },
    carotid:  { target: M(0.000, 0.650, 0.010), theta: 0.22, phi: 1.45, radius: 5.6 },
    limbs:    { target: M(0.000, -0.380, 0.000), theta: 0.18, phi: 1.46, radius: 12.5 }
  };

  const camState = {
    target: CAMERA_PRESETS.full.target.clone(), goalTarget: CAMERA_PRESETS.full.target.clone(),
    theta: CAMERA_PRESETS.full.theta, goalTheta: CAMERA_PRESETS.full.theta,
    phi: CAMERA_PRESETS.full.phi, goalPhi: CAMERA_PRESETS.full.phi,
    radius: CAMERA_PRESETS.full.radius, goalRadius: CAMERA_PRESETS.full.radius
  };

  function flyToPreset(key) {
    const p = CAMERA_PRESETS[key] || CAMERA_PRESETS.full;
    camState.goalTarget.copy(p.target);
    camState.goalTheta = p.theta; camState.goalPhi = p.phi; camState.goalRadius = p.radius;
    document.querySelectorAll('.cam-btn').forEach(btn => {
      const active = btn.dataset.cam === key;
      btn.classList.toggle('bg-slate-700', active);
      btn.classList.toggle('text-white', active);
    });
  }

  let isDragging = false, isPanning = false;
  let pointerDownPos = { x: 0, y: 0 }, lastPointer = { x: 0, y: 0 }, lastPinchDist = 0;

  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    isDragging = true; isPanning = (e.button === 2 || e.shiftKey);
    pointerDownPos = { x: e.clientX, y: e.clientY }; lastPointer = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (isDragging) {
      const dx = e.clientX - lastPointer.x, dy = e.clientY - lastPointer.y;
      lastPointer = { x: e.clientX, y: e.clientY };
      if (isPanning) {
        const panSpeed = camState.radius * 0.0014;
        const right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0);
        const up = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1);
        camState.goalTarget.addScaledVector(right, -dx * panSpeed);
        camState.goalTarget.addScaledVector(up, dy * panSpeed);
      } else {
        camState.goalTheta -= dx * 0.0075;
        camState.goalPhi = Math.max(0.25, Math.min(Math.PI - 0.25, camState.goalPhi - dy * 0.0075));
      }
      hideTooltip();
      return;
    }
    handleHover(e);
  });
  canvas.addEventListener('pointerup', (e) => {
    const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    isDragging = false; isPanning = false;
    if (moveDist < 6) handleClick(e);
  });
  canvas.addEventListener('pointerleave', () => { isDragging = false; hideTooltip(); });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    camState.goalRadius = Math.max(3.0, Math.min(34, camState.goalRadius * (1 + e.deltaY * 0.0011)));
  }, { passive: false });
  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) lastPinchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  }, { passive: true });
  canvas.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2) {
      const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      if (lastPinchDist > 0) camState.goalRadius = Math.max(3.0, Math.min(34, camState.goalRadius * (lastPinchDist / dist)));
      lastPinchDist = dist;
    }
  }, { passive: true });

  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  const tooltip = document.getElementById('hover-tooltip');
  const ttDot = document.getElementById('tt-dot');
  const ttTitle = document.getElementById('tt-title');
  const ttSub = document.getElementById('tt-sub');

  const appState = {
    selectedId: 'aorta_z1_2',
    hoveredId: null,
    activeFilter: 'all',
    activePathology: 'none',
    activeTheme: 'cinematic',
    activeTab: 'inspector',
    procFilter: 'all',
    procSearch: '',
    triageAnswers: {},
    tourIndex: 0,
    showBody: true,
    showSkeleton: true,
    showVeins: true,
    showFlow: true,
    showZones: true,
    heartbeat: true,
    autoRotate: false,
    dominance: 'right',
    showSegments: false
  };

  function isEffectivelyVisible(obj) {
    let cur = obj;
    while (cur) { if (!cur.visible) return false; cur = cur.parent; }
    return true;
  }

  function getHitStructure(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    const visibleTargets = interactiveMeshes.filter(m => isEffectivelyVisible(m));
    const hits = raycaster.intersectObjects(visibleTargets, false);
    lastHitObject = hits.length > 0 ? hits[0].object : null;
    return lastHitObject ? lastHitObject.userData.structureId : null;
  }
  let lastHitObject = null;

  function hideTooltip() {
    tooltip.classList.add('hidden');
    if (appState.hoveredId !== null) { appState.hoveredId = null; applyVisualMaterials(); }
  }

  function handleHover(e) {
    const hitId = getHitStructure(e.clientX, e.clientY);
    if (hitId && ANATOMY_DATA[hitId]) {
      const d = ANATOMY_DATA[hitId];
      canvas.style.cursor = 'pointer';
      tooltip.classList.remove('hidden');
      tooltip.style.left = Math.min(window.innerWidth - 260, e.clientX + 16) + 'px';
      tooltip.style.top = Math.min(window.innerHeight - 90, e.clientY + 14) + 'px';
      const dotColor = d.specialty === 'cardiac' ? 'bg-red-500' : d.specialty === 'overlap' ? 'bg-amber-400' : d.specialty === 'venous' ? 'bg-indigo-400' : 'bg-sky-400';
      ttDot.className = `w-2.5 h-2.5 rounded-full shrink-0 ${dotColor}`;
      const segLabel = lastHitObject && lastHitObject.userData.label;
      ttTitle.textContent = segLabel || d.name;
      ttSub.textContent = segLabel ? d.name + ' · ' + d.badge : d.badge;
      if (appState.hoveredId !== hitId) { appState.hoveredId = hitId; applyVisualMaterials(); }
    } else {
      canvas.style.cursor = 'grab';
      hideTooltip();
    }
  }

  function handleClick(e) {
    const hitId = getHitStructure(e.clientX, e.clientY);
    if (hitId && ANATOMY_DATA[hitId]) selectStructure(hitId, false);
  }

  function selectStructure(id, flyCam = false) {
    if (!ANATOMY_DATA[id]) return;
    announce(`${ANATOMY_DATA[id].name}. ${ANATOMY_DATA[id].badge}.`);
    appState.selectedId = id;
    appState.activeTab = 'inspector';
    if (flyCam && ANATOMY_DATA[id].camera) flyToPreset(ANATOMY_DATA[id].camera);
    applyVisualMaterials();
    renderPanel();
  }

  function setPathology(key, silent = false) {
    appState.activePathology = key;
    Object.keys(pathologyGroups).forEach(k => { pathologyGroups[k].visible = (k === key); });
    document.querySelectorAll('.path-btn').forEach(btn => {
      const active = btn.dataset.path === key;
      btn.classList.toggle('bg-slate-700', active);
      btn.classList.toggle('text-white', active);
    });
    if (silent) return;
    if (key === 'type_a') { selectStructure('aorta_z0ab', true); showToast('Type A Dissection + Bentall Dacron Root Graft (Cardiac)'); }
    else if (key === 'type_b') { selectStructure('aorta_z1_2', true); showToast('Cardiac FET Arch Graft + Vascular TEVAR Stent-Graft (Overlap)'); }
    else if (key === 'taaa_bevar') { selectStructure('aorta_z5_8', true); showToast('Crawford Extent II TAAA + Fenestrated F-BEVAR (Overlap)'); }
    else if (key === 'aaa') { selectStructure('aorta_z9', true); showToast('Infrarenal AAA + Bifurcated EVAR Endograft (Vascular)'); }
    else if (key === 'ecmo_access') { selectStructure('femoral_access', true); showToast('VA-ECMO Femoral Cannulas + Distal Perfusion Cannula (Overlap)'); }
    else if (key === 'cabg') { selectStructure('coronaries', true); showToast('CABG ×3: in-situ LIMA→LAD (arterial) + aorto-coronary SVG→OM1 and SVG→PDA (vein grafts)'); }
    else if (key === 'pci') { selectStructure('coronaries', true); showToast('PCI: drug-eluting stent across proximal–mid LAD (SCCT segments 6–7), culprit lesion marked'); }
  }

  function applyVisualMaterials() {
    const filter = appState.activeFilter;
    const isAngio = appState.activeTheme === 'angio';
    interactiveMeshes.forEach(mesh => {
      if (!mesh.material || mesh.material.isShaderMaterial) return;
      const { structureId, specialty, baseColor, baseEmissiveIntensity, baseOpacity } = mesh.userData;
      const isVascularGroup = (specialty === 'vascular' || specialty === 'venous');
      let matchesFilter = true;
      if (filter === 'cardiac') matchesFilter = (specialty === 'cardiac');
      else if (filter === 'overlap') matchesFilter = (specialty === 'overlap');
      else if (filter === 'vascular') matchesFilter = isVascularGroup;

      const isSelected = (structureId === appState.selectedId);
      const isHovered = (structureId === appState.hoveredId);

      if (isAngio && !isSelected && !isHovered && filter === 'all') {
        mesh.material.color.setHex(specialty === 'overlap' ? 0xfbbf24 : specialty === 'cardiac' ? 0xfca5a5 : 0xbae6fd);
      } else {
        mesh.material.color.setHex(baseColor);
      }

      if (isSelected) {
        mesh.material.opacity = Math.min(1.0, Math.max(0.96, baseOpacity));
        mesh.material.emissiveIntensity = 0.72;
      } else if (isHovered) {
        mesh.material.opacity = Math.min(1.0, Math.max(0.94, baseOpacity));
        mesh.material.emissiveIntensity = 0.52;
      } else if (!matchesFilter) {
        mesh.material.opacity = 0.12;
        mesh.material.emissiveIntensity = 0.02;
      } else {
        mesh.material.opacity = baseOpacity;
        mesh.material.emissiveIntensity = (filter === 'overlap' && specialty === 'overlap') ? 0.52 : (isAngio ? 0.35 : baseEmissiveIntensity);
      }
      if (mesh.userData.ghost) { mesh.material.opacity *= 0.18; mesh.material.emissiveIntensity *= 0.3; } // e.g. RCA in left dominance
    });
  }

  // =========================================================================
  // 6. SIDE PANEL RENDERING (5 INTERACTIVE TABS)
  // =========================================================================
  const panelBody = document.getElementById('panel-body');

  function badgeClasses(spec) {
    if (spec === 'cardiac') return 'bg-red-500/20 text-red-300 border-red-500/40';
    if (spec === 'overlap') return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
    if (spec === 'venous') return 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40';
    return 'bg-sky-500/20 text-sky-300 border-sky-500/40';
  }

  function updateTabButtons() {
    document.querySelectorAll('.panel-tab').forEach(btn => {
      const active = btn.dataset.tab === appState.activeTab;
      btn.classList.toggle('border-amber-400', active);
      btn.classList.toggle('text-white', active);
      btn.classList.toggle('bg-slate-900/70', active);
      btn.classList.toggle('border-transparent', !active);
      btn.classList.toggle('text-slate-400', !active);
    });
  }

  function renderPanel() {
    updateTabButtons();
    if (appState.activeTab === 'inspector') renderInspectorTab();
    else if (appState.activeTab === 'overlap') renderOverlapTab();
    else if (appState.activeTab === 'triage') renderTriageTab();
    else if (appState.activeTab === 'procedures') renderProceduresTab();
    else renderGovernanceTab();
  }

  function renderInspectorTab() {
    const d = ANATOMY_DATA[appState.selectedId];
    if (!d) return;

    const quickPickHtml = Object.values(ANATOMY_DATA).map(item => {
      const dot = item.specialty === 'cardiac' ? 'bg-red-500' : item.specialty === 'overlap' ? 'bg-amber-400' : item.specialty === 'venous' ? 'bg-indigo-400' : 'bg-sky-400';
      const active = item.id === d.id ? 'bg-slate-800 border-amber-400/60 text-white' : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:bg-slate-800/70';
      return `<button type="button" data-pick="${item.id}" class="pick-struct-btn px-2 py-1 rounded-lg text-[11px] border flex items-center gap-1.5 transition ${active}">
        <span class="w-2 h-2 rounded-full ${dot} shrink-0"></span><span class="truncate max-w-[140px]">${item.name.split('(')[0].trim()}</span>
      </button>`;
    }).join('');

    const overlapHtml = d.overlapRule ? `
      <div class="rounded-xl bg-amber-500/10 border border-amber-500/35 p-3.5 space-y-2.5">
        <div class="flex items-center justify-between">
          <h3 class="text-xs font-bold uppercase tracking-wider text-amber-300">Overlap: Who Handles What</h3>
          <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200">Decision Split</span>
        </div>
        <div class="space-y-2 text-xs leading-relaxed">
          <div class="p-2 rounded-lg bg-slate-950/70 border border-slate-800"><span class="font-bold text-red-300">Open Surgical:</span> <span class="text-slate-200">${d.overlapRule.open}</span></div>
          <div class="p-2 rounded-lg bg-slate-950/70 border border-slate-800"><span class="font-bold text-sky-300">Endovascular / Hybrid:</span> <span class="text-slate-200">${d.overlapRule.endo}</span></div>
          <div class="p-2 rounded-lg bg-slate-950/70 border border-slate-800"><span class="font-bold text-amber-300">Joint Team Rule:</span> <span class="text-slate-200">${d.overlapRule.joint}</span></div>
        </div>
      </div>
    ` : '';

    const sourcesHtml = d.sources.map(s =>
      `<a href="${s.url}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300 underline decoration-sky-500/40">${s.label} ↗</a>`
    ).join('<span class="text-slate-600 mx-1">·</span>');

    panelBody.innerHTML = `
      <div class="space-y-3">
        <div class="flex flex-wrap items-center gap-2">
          <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badgeClasses(d.specialty)}">${d.badge}</span>
          ${d.ishimaru ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-800 text-slate-200 border border-slate-700">${d.ishimaru}</span>` : ''}
        </div>
        <div class="flex items-start justify-between gap-2">
          <h2 class="text-lg font-bold text-white leading-snug">${d.name}</h2>
          <button type="button" id="btn-focus-selected" class="shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition">Focus 3D</button>
        </div>
        <p class="text-xs text-slate-300 leading-relaxed">${d.summary}</p>
        <div class="p-3 rounded-xl bg-slate-900/90 border border-slate-800 text-xs leading-relaxed">
          <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Specialty Ownership</span>
          <span class="text-slate-100">${d.owner}</span>
        </div>
        ${overlapHtml}
        <div class="space-y-2">
          <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400">Key Surgeries &amp; Interventions</h3>
          <ul class="space-y-1.5">
            ${d.procedures.map(p => `<li class="text-xs text-slate-200 flex items-start gap-2"><span class="text-amber-400 mt-0.5">•</span><span>${p}</span></li>`).join('')}
          </ul>
        </div>
        <div class="pt-2 border-t border-slate-800/80">
          <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Primary Sources &amp; 3D Attribution</div>
          <div class="flex flex-wrap items-center gap-y-1">${sourcesHtml}</div>
          <div class="text-[10px] text-slate-500 mt-1.5">3D Anatomy Meshes: <a href="https://github.com/hubmapconsortium/ccf-3d-reference-object-library" target="_blank" rel="noopener noreferrer" class="text-slate-400 underline">NIH HuBMAP HRA Visible Human (CC BY 4.0)</a> · Limb vessels adapted from <a href="https://github.com/LluisV/Z-Anatomy" target="_blank" rel="noopener noreferrer" class="text-slate-400 underline">Z-Anatomy</a> / <a href="https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/README_e.html" target="_blank" rel="noopener noreferrer" class="text-slate-400 underline">BodyParts3D, © DBCLS</a> (CC BY-SA)</div>
        </div>
        <div class="pt-3 border-t border-slate-800/80">
          <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Jump to Any Anatomical Structure</div>
          <div class="flex flex-wrap gap-1.5">${quickPickHtml}</div>
        </div>
      </div>
    `;

    const focusBtn = document.getElementById('btn-focus-selected');
    if (focusBtn) focusBtn.addEventListener('click', () => flyToPreset(d.camera));
    panelBody.querySelectorAll('.pick-struct-btn').forEach(btn => {
      btn.addEventListener('click', () => selectStructure(btn.dataset.pick, true));
    });
  }

  function renderOverlapTab() {
    panelBody.innerHTML = `
      <div class="space-y-3">
        <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
          <h2 class="text-sm font-bold text-amber-300">The Overlap Zone: Who Handles What?</h2>
          <p class="text-xs text-slate-300 mt-1 leading-relaxed">
            Modern guidelines (<a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC9860464/" target="_blank" rel="noopener noreferrer" class="text-sky-400 underline">2022 ACC/AHA</a>, <a href="https://secce.es/en/eacts-sts-2024-guidelines-for-the-aortic-organ-innovations-and-key-points/" target="_blank" rel="noopener noreferrer" class="text-sky-400 underline">2024 EACTS/STS</a>, <a href="https://pubmed.ncbi.nlm.nih.gov/41448425/" target="_blank" rel="noopener noreferrer" class="text-sky-400 underline">2026 ESVS</a>) treat the aorta as the "24th organ" managed by a Multidisciplinary Aortic Team. Click any scenario to inspect its 3D surgical repair.
          </p>
        </div>
        <div class="space-y-2.5">
          ${OVERLAP_SCENARIOS.map(sc => `
            <div class="rounded-xl bg-slate-900/90 border border-slate-800 hover:border-amber-500/50 transition p-3 space-y-2">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <div class="text-xs font-bold text-white">${sc.title}</div>
                  <span class="inline-block mt-0.5 text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300">${sc.zone}</span>
                </div>
                <button type="button" data-sc-target="${sc.targetId}" data-sc-cam="${sc.camera}" data-sc-path="${sc.pathology || 'none'}" class="fly-sc-btn shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border border-amber-500/40 transition">Show 3D</button>
              </div>
              <div class="space-y-1.5 text-[11px] leading-relaxed">
                <div><span class="font-semibold text-red-300">Open:</span> <span class="text-slate-300">${sc.open}</span></div>
                <div><span class="font-semibold text-sky-300">Endo / Hybrid:</span> <span class="text-slate-300">${sc.endo}</span></div>
                <div><span class="font-semibold text-amber-300">Joint / Bailout:</span> <span class="text-slate-300">${sc.joint}</span></div>
              </div>
              <div class="pt-1 border-t border-slate-800/80 text-[10px]">
                <a href="${sc.source.url}" target="_blank" rel="noopener noreferrer" class="text-sky-400 hover:text-sky-300 underline">${sc.source.label} ↗</a>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    panelBody.querySelectorAll('.fly-sc-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        appState.activeFilter = 'overlap';
        updateFilterButtons();
        setPathology(btn.dataset.scPath, true);
        appState.selectedId = btn.dataset.scTarget;
        applyVisualMaterials();
        flyToPreset(btn.dataset.scCam);
        showToast('Focused 3D view on overlap zone & repair');
      });
    });
  }

  function renderTriageTab() {
    const answeredCount = Object.keys(appState.triageAnswers).length;
    const correctCount = TRIAGE_CASES.filter(c => appState.triageAnswers[c.id] === c.answer).length;

    panelBody.innerHTML = `
      <div class="space-y-3">
        <div class="p-3 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-between gap-2">
          <div>
            <h2 class="text-sm font-bold text-white">Who Do You Call? Case Router</h2>
            <p class="text-[11px] text-slate-300 mt-0.5">Test surgical specialty routing on 5 real-world clinical cases.</p>
          </div>
          <div class="text-right shrink-0">
            <div class="text-sm font-extrabold text-amber-300">${correctCount}/${TRIAGE_CASES.length}</div>
            <div class="text-[10px] text-slate-400">${answeredCount} answered</div>
          </div>
        </div>

        <div class="space-y-3">
          ${TRIAGE_CASES.map((c, idx) => {
            const userPick = appState.triageAnswers[c.id];
            const isCorrect = userPick === c.answer;
            return `
              <div class="p-3 rounded-xl bg-slate-900/90 border ${userPick ? (isCorrect ? 'border-emerald-500/50' : 'border-red-500/50') : 'border-slate-800'} space-y-2.5">
                <div class="text-xs text-slate-100 leading-relaxed"><span class="font-bold text-amber-300">Case ${idx + 1}:</span> ${c.vignette}</div>
                <div class="grid grid-cols-3 gap-1.5">
                  <button type="button" data-cid="${c.id}" data-pick="cardiac" class="triage-opt-btn py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition ${userPick === 'cardiac' ? 'bg-red-500/30 border-red-400 text-white' : 'bg-slate-950 border-slate-700 text-red-300 hover:bg-red-500/15'}">Cardiac</button>
                  <button type="button" data-cid="${c.id}" data-pick="joint" class="triage-opt-btn py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition ${userPick === 'joint' ? 'bg-amber-500/30 border-amber-400 text-white' : 'bg-slate-950 border-slate-700 text-amber-300 hover:bg-amber-500/15'}">Joint Team</button>
                  <button type="button" data-cid="${c.id}" data-pick="vascular" class="triage-opt-btn py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition ${userPick === 'vascular' ? 'bg-sky-500/30 border-sky-400 text-white' : 'bg-slate-950 border-slate-700 text-sky-300 hover:bg-sky-500/15'}">Vascular</button>
                </div>
                ${userPick ? `
                  <div class="p-2.5 rounded-lg text-[11px] leading-relaxed ${isCorrect ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-200' : 'bg-red-500/10 border border-red-500/30 text-red-200'}">
                    <div class="font-bold">${isCorrect ? '✓ Spot on — ' : '✕ Best Call: '}${c.verdict}</div>
                    <p class="text-slate-300 mt-1">${c.rationale}</p>
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    panelBody.querySelectorAll('.triage-opt-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.cid;
        const pick = btn.dataset.pick;
        const cObj = TRIAGE_CASES.find(x => x.id === cid);
        appState.triageAnswers[cid] = pick;
        if (cObj) {
          appState.selectedId = cObj.targetId;
          setPathology(cObj.pathology, true);
          flyToPreset(cObj.camera);
          applyVisualMaterials();
        }
        renderTriageTab();
      });
    });
  }

  function renderProceduresTab() {
    const q = appState.procSearch.toLowerCase();
    const showCardiac = appState.procFilter === 'all' || appState.procFilter === 'cardiac';
    const showVascular = appState.procFilter === 'all' || appState.procFilter === 'vascular';

    const cardList = showCardiac ? PROCEDURE_DIRECTORY.cardiac.filter(p => (p.cat + p.items).toLowerCase().includes(q)) : [];
    const vascList = showVascular ? PROCEDURE_DIRECTORY.vascular.filter(p => (p.cat + p.items).toLowerCase().includes(q)) : [];

    panelBody.innerHTML = `
      <div class="space-y-4">
        <div class="space-y-2">
          <input type="text" id="proc-search-input" value="${appState.procSearch.replace(/"/g, '&quot;')}" placeholder="Filter surgeries (e.g., CABG, TEVAR, TCAR, Bentall, AVF)..." class="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-400" />
          <div class="flex gap-1.5">
            <button type="button" data-pf="all" class="pf-btn flex-1 py-1 rounded-lg text-xs font-semibold ${appState.procFilter === 'all' ? 'bg-slate-700 text-white' : 'bg-slate-900 text-slate-400'}">Both</button>
            <button type="button" data-pf="cardiac" class="pf-btn flex-1 py-1 rounded-lg text-xs font-semibold ${appState.procFilter === 'cardiac' ? 'bg-red-500/30 text-red-200 border border-red-500/40' : 'bg-slate-900 text-slate-400'}">Cardiac (7)</button>
            <button type="button" data-pf="vascular" class="pf-btn flex-1 py-1 rounded-lg text-xs font-semibold ${appState.procFilter === 'vascular' ? 'bg-sky-500/30 text-sky-200 border border-sky-500/40' : 'bg-slate-900 text-slate-400'}">Vascular (7)</button>
          </div>
        </div>

        <div class="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2.5">
          <div class="flex items-center justify-between">
            <h3 class="text-xs font-bold text-white">Endovascular Aortic Split (US 82-Hospital Data)</h3>
            <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8885887/" target="_blank" rel="noopener noreferrer" class="text-[10px] text-sky-400 underline">n=4,935 ↗</a>
          </div>
          ${[
            { label: 'TEVAR (Zones 2–5)', vasc: 67.2, card: 19.7, other: 13.1 },
            { label: 'F-BEVAR (Zones 5–8)', vasc: 69.7, card: 14.5, other: 15.8 },
            { label: 'Standard EVAR (Zone 9)', vasc: 59.0, card: 20.0, other: 21.0 }
          ].map(row => `
            <div class="space-y-1">
              <div class="flex justify-between text-[11px]">
                <span class="text-slate-300 font-medium">${row.label}</span>
                <span class="text-slate-400"><span class="text-sky-400 font-semibold">${row.vasc}% Vasc</span> · <span class="text-red-400 font-semibold">${row.card}% Card</span></span>
              </div>
              <div class="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden flex">
                <div style="width:${row.vasc}%" class="bg-sky-400 h-full"></div>
                <div style="width:${row.card}%" class="bg-red-500 h-full"></div>
                <div style="width:${row.other}%" class="bg-slate-500 h-full"></div>
              </div>
            </div>
          `).join('')}
          <div class="flex items-center gap-3 text-[10px] text-slate-400 pt-1">
            <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-sky-400"></span>Vascular</span>
            <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-red-500"></span>Cardiac</span>
            <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-slate-500"></span>IC / IR</span>
          </div>
        </div>

        ${cardList.length ? `
          <div class="space-y-2">
            <h3 class="text-xs font-bold uppercase tracking-wider text-red-400 flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-red-500"></span>Cardiac Surgery Core Procedures</h3>
            ${cardList.map(p => `<div class="p-2.5 rounded-xl bg-red-500/5 border border-red-500/20"><div class="text-xs font-bold text-red-200">${p.cat}</div><div class="text-[11px] text-slate-300 mt-0.5 leading-relaxed">${p.items}</div></div>`).join('')}
          </div>
        ` : ''}

        ${vascList.length ? `
          <div class="space-y-2">
            <h3 class="text-xs font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-sky-400"></span>Vascular Surgery Core Procedures</h3>
            ${vascList.map(p => `<div class="p-2.5 rounded-xl bg-sky-500/5 border border-sky-500/20"><div class="text-xs font-bold text-sky-200">${p.cat}</div><div class="text-[11px] text-slate-300 mt-0.5 leading-relaxed">${p.items}</div></div>`).join('')}
          </div>
        ` : ''}

        ${(!cardList.length && !vascList.length) ? '<p class="text-xs text-slate-400 text-center py-6">No matching surgeries found.</p>' : ''}
      </div>
    `;

    const inp = document.getElementById('proc-search-input');
    if (inp) {
      inp.addEventListener('input', (e) => {
        appState.procSearch = e.target.value;
        renderProceduresTab();
        const newInp = document.getElementById('proc-search-input');
        if (newInp) { newInp.focus(); newInp.setSelectionRange(newInp.value.length, newInp.value.length); }
      });
    }
    panelBody.querySelectorAll('.pf-btn').forEach(btn => {
      btn.addEventListener('click', () => { appState.procFilter = btn.dataset.pf; renderProceduresTab(); });
    });
  }

  function renderGovernanceTab() {
    panelBody.innerHTML = `
      <div class="space-y-3.5 text-xs leading-relaxed">
        <div class="p-3 rounded-xl bg-slate-900/90 border border-slate-800">
          <h2 class="text-sm font-bold text-white">Why Is Vascular Often Grouped Under Cardiac Surgery?</h2>
          <p class="text-slate-300 mt-1.5">
            Both specialties grew out of mid-20th-century unified "cardiovascular surgery" pioneered by surgeons like Michael DeBakey and Stanley Crawford (<a href="https://vascular.org/trainees-students/training/program-profiles" target="_blank" rel="noopener noreferrer" class="text-sky-400 underline">SVS</a>). While they diverged into separate boards in the US and Europe, many hospitals in Asia still group them administratively under <strong>CTVS (Cardiothoracic &amp; Vascular Surgery)</strong>.
          </p>
        </div>
        <div class="space-y-2">
          <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400">Global Governance Comparison</h3>
          <div class="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1">
            <div class="font-bold text-white">United States (ABTS vs. VSB-ABS)</div>
            <p class="text-slate-300">Vascular Surgery became a primary specialty in July 2006 with its own 0+5 residency (<a href="https://www.absurgery.org/about-abs/surgeon-leadership/vascular-surgery-board/" target="_blank" rel="noopener noreferrer" class="text-sky-400 underline">ABS VSB</a>). A May 2025 SVS poll split 51% federated under ABS vs. 49% free-standing ABMS board (<a href="https://vascular.org/news-advocacy/articles-press-releases/federated-or-free-standing-vsb-svs-member-opinion-poll" target="_blank" rel="noopener noreferrer" class="text-sky-400 underline">SVS 2025</a>).</p>
          </div>
          <div class="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1">
            <div class="font-bold text-white">Europe (EACTS vs. ESVS / UEMS)</div>
            <p class="text-slate-300">Full UEMS specialty autonomy for Vascular Surgery granted in 2004 (FEBVS exam since 1996). Separate societies (EACTS &amp; ESVS) collaborate on aortic disease (<a href="https://www.diva-portal.org/smash/get/diva2:2109221/FULLTEXT01.pdf" target="_blank" rel="noopener noreferrer" class="text-sky-400 underline">ESVS 2026</a>).</p>
          </div>
          <div class="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1">
            <div class="font-bold text-amber-300">Singapore (Hybrid Model)</div>
            <p class="text-slate-300">MOH SAB recognizes <strong>Cardiothoracic Surgery</strong> as a standalone specialty (<a href="https://isomer-user-content.by.gov.sg/91/f13720d2-b82d-4408-80bf-2139ebe400d1/Cardiothoracic%20Surgery%20%E2%80%93%20Specialty%20Training%20Requirement%20(6%20Jul%202026).pdf" target="_blank" rel="noopener noreferrer" class="text-sky-400 underline">MOH STR 2026</a>), while Vascular Surgeons hold General Surgery accreditation + vascular fellowship. <strong>SingHealth</strong> separates CTS (<a href="https://www.nhcs.com.sg/our-specialties/cardiothoracic-surgery" target="_blank" rel="noopener noreferrer" class="text-sky-400 underline">NHCS</a>) and Vascular (<a href="https://www.sgh.com.sg/our-specialties/vascular-surgery/understanding-chronic-limb-threatening-ischaemia" target="_blank" rel="noopener noreferrer" class="text-sky-400 underline">SGH</a>), whereas <strong>NUHS</strong> houses both as separate divisions inside CTVS (<a href="https://www.nuhcs.com.sg/our-services/peaks-of-excellence/minimally-invasive-cardiothoracic-surgery" target="_blank" rel="noopener noreferrer" class="text-sky-400 underline">NUHCS</a>).</p>
          </div>
          <div class="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1">
            <div class="font-bold text-white">India &amp; Parts of Asia</div>
            <p class="text-slate-300">Unified CTVS departments and MCh/DNB degrees remain widespread alongside growing standalone vascular surgery centers (<a href="https://www.fortishealthcare.com/blogs/cardiologist-or-heart-surgeon-chennai-who-treats-what" target="_blank" rel="noopener noreferrer" class="text-sky-400 underline">Fortis</a>).</p>
          </div>
        </div>
        <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1">
          <div class="font-bold text-amber-300">Active Guideline Debate (2024–2026)</div>
          <p class="text-slate-300">
            For <strong>uncomplicated Type B Aortic Dissection</strong>, the <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC11702006/" target="_blank" rel="noopener noreferrer" class="text-sky-400 underline">2024 ESC PAAD Guidelines</a> suggest subacute TEVAR (15–90 days, Class IIa) when anatomy is favorable, whereas the <a href="https://pubmed.ncbi.nlm.nih.gov/41448425/" target="_blank" rel="noopener noreferrer" class="text-sky-400 underline">2026 ESVS Guidelines</a> maintain optimal medical therapy as standard pending trials (IMPROVE-AD, SUNDAY, EARNEST).
          </p>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 7. UI EVENT BINDINGS (THEMES, CT SLICE, TOUR, FILTERS, LAYERS, SNAPSHOT)
  // =========================================================================
  function showToast(msg) {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toast.classList.add('hidden'), 2600);
  }

  // Render Studio Theme Switcher (Cinematic CT / X-Ray Angio / Light Slide)
  const themeSel = document.getElementById('render-theme-select');
  if (themeSel) {
    themeSel.addEventListener('change', (e) => {
      appState.activeTheme = e.target.value;
      canvasWrap.classList.remove('theme-light', 'theme-angio');
      if (appState.activeTheme === 'light') {
        canvasWrap.classList.add('theme-light');
        gridHelper.visible = false;
      } else if (appState.activeTheme === 'angio') {
        canvasWrap.classList.add('theme-angio');
        gridHelper.visible = true;
      } else {
        gridHelper.visible = true;
      }
      applyVisualMaterials();
    });
  }

  // Axial CT Cutaway Slider
  const ctSlider = document.getElementById('ct-slice-slider');
  // Level boundaries authored in VH_M metres (on the body midline), mapped to the current body.
  const CT_LEVELS = Object.fromEntries(Object.entries({ neck: 0.600, arch: 0.535, heart: 0.410, diaph: 0.315, renal: 0.185, iliac: -0.060 }).map(([k, y]) => [k, M(0, y, 0).y]));
  const ctReadout = document.getElementById('ct-slice-readout');
  if (ctSlider) {
    ctSlider.addEventListener('input', (e) => {
      const y = parseFloat(e.target.value);
      axialClipPlane.constant = y;
      clippableGlassMats.forEach(m => { m.uniforms.uClipY.value = y; });
      ctRingMesh.position.y = y;
      ctRingMesh.visible = (y < 8.75);
      let label = 'Full Body';
      if (y < 8.75 && y >= CT_LEVELS.neck) label = 'Neck / Carotid';
      else if (y < CT_LEVELS.neck && y >= CT_LEVELS.arch) label = 'Aortic Arch (T4)';
      else if (y < CT_LEVELS.arch && y >= CT_LEVELS.heart) label = 'Heart / DTA';
      else if (y < CT_LEVELS.heart && y >= CT_LEVELS.diaph) label = 'T12 Diaphragm / Visceral';
      else if (y < CT_LEVELS.diaph && y >= CT_LEVELS.renal) label = 'Renal / Zone 9';
      else if (y < CT_LEVELS.renal && y >= CT_LEVELS.iliac) label = 'Iliac / CFA';
      else if (y < CT_LEVELS.iliac) label = 'Lower Limbs';
      ctReadout.textContent = label;
    });
  }

  // Guided Keynote Presentation Tour
  function applyTourStop(idx) {
    appState.tourIndex = (idx + TOUR_STOPS.length) % TOUR_STOPS.length;
    const stop = TOUR_STOPS[appState.tourIndex];
    document.getElementById('tour-title').textContent = stop.title;
    document.getElementById('tour-caption').textContent = stop.caption;
    appState.activeFilter = stop.filter;
    updateFilterButtons();
    setPathology(stop.path, true);
    appState.selectedId = stop.target;
    applyVisualMaterials();
    flyToPreset(stop.cam);
  }
  document.getElementById('tour-prev').addEventListener('click', () => applyTourStop(appState.tourIndex - 1));
  document.getElementById('tour-next').addEventListener('click', () => applyTourStop(appState.tourIndex + 1));

  window.addEventListener('keydown', (e) => {
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
    if (document.body.classList.contains('presentation-mode')) {
      if (e.key === 'ArrowRight') applyTourStop(appState.tourIndex + 1);
      else if (e.key === 'ArrowLeft') applyTourStop(appState.tourIndex - 1);
      else if (e.key === 'Escape') togglePresentation();
    }
  });

  function updateFilterButtons() {
    document.querySelectorAll('.filter-btn').forEach(btn => {
      const active = btn.dataset.filter === appState.activeFilter;
      btn.classList.toggle('bg-slate-700', active && btn.dataset.filter === 'all');
      btn.classList.toggle('bg-red-500/30', active && btn.dataset.filter === 'cardiac');
      btn.classList.toggle('bg-amber-500/30', active && btn.dataset.filter === 'overlap');
      btn.classList.toggle('bg-sky-500/30', active && btn.dataset.filter === 'vascular');
      btn.classList.toggle('text-white', active);
    });
  }

  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      appState.activeFilter = btn.dataset.filter;
      updateFilterButtons();
      applyVisualMaterials();
      if (appState.activeFilter === 'cardiac') flyToPreset('heart');
      else if (appState.activeFilter === 'overlap') flyToPreset('arch');
      else if (appState.activeFilter === 'vascular') flyToPreset('full');
    });
  });

  document.querySelectorAll('.path-btn').forEach(btn => {
    btn.addEventListener('click', () => setPathology(btn.dataset.path));
  });

  document.querySelectorAll('.cam-btn').forEach(btn => {
    btn.addEventListener('click', () => flyToPreset(btn.dataset.cam));
  });

  document.querySelectorAll('.panel-tab').forEach(btn => {
    btn.addEventListener('click', () => { appState.activeTab = btn.dataset.tab; renderPanel(); });
  });

  function bindLayerToggle(id, stateKey, onLabel, offLabel, activeColorClass, cb) {
    const btn = document.getElementById(id);
    btn.addEventListener('click', () => {
      appState[stateKey] = !appState[stateKey];
      const on = appState[stateKey];
      btn.textContent = on ? onLabel : offLabel;
      btn.classList.toggle(activeColorClass, on);
      btn.classList.toggle('text-slate-400', !on);
      if (cb) cb(on);
    });
  }
  bindLayerToggle('tog-body', 'showBody', 'Body Shell: ON', 'Body Shell: OFF', 'text-sky-300', on => { bodyGroup.visible = on; });
  bindLayerToggle('tog-skeleton', 'showSkeleton', 'Skeleton & Organs: ON', 'Skeleton & Organs: OFF', 'text-slate-200', on => { skeletonGroup.visible = on; });
  bindLayerToggle('tog-veins', 'showVeins', 'Venous Tree: ON', 'Venous Tree: OFF', 'text-indigo-300', on => { venousGroup.visible = on; });
  bindLayerToggle('tog-flow', 'showFlow', 'Blood Flow: ON', 'Blood Flow: OFF', 'text-emerald-300', on => { flowGroup.visible = on; });
  bindLayerToggle('tog-zones', 'showZones', 'Ishimaru Z0–11: ON', 'Ishimaru Z0–11: OFF', 'text-amber-300', on => { labelsLayer.style.display = on ? 'block' : 'none'; });
  bindLayerToggle('tog-pulse', 'heartbeat', 'Heartbeat: ON', 'Heartbeat: OFF', 'text-red-300');
  bindLayerToggle('tog-rotate', 'autoRotate', 'Auto-Rotate: ON', 'Auto-Rotate: OFF', 'text-emerald-300');
  bindLayerToggle('tog-segments', 'showSegments', 'Segments: ON', 'Segments: OFF', 'text-rose-200', on => {
    coroLayer.style.display = on ? 'block' : 'none';
    document.getElementById('tog-segments').setAttribute('aria-pressed', String(on));
    if (on) { flyToPreset('coronary'); showToast('SCCT coronary segments (1–18) on the real NIH coronary tree'); }
  });
  document.querySelectorAll('.dom-btn').forEach(b => b.addEventListener('click', () => {
    setDominance(b.dataset.dom);
    if (appState.selectedId !== 'coronaries') selectStructure('coronaries', true);
  }));

  const btnPresent = document.getElementById('btn-present');
  const presExitBtn = document.getElementById('pres-exit-btn');
  function togglePresentation() {
    const entering = !document.body.classList.contains('presentation-mode');
    document.body.classList.toggle('presentation-mode');
    if (entering) applyTourStop(0);
    setTimeout(resizeViewport, 50);
  }
  btnPresent.addEventListener('click', togglePresentation);
  presExitBtn.addEventListener('click', togglePresentation);

  const sidePanel = document.getElementById('side-panel');
  document.getElementById('btn-mobile-panel').addEventListener('click', () => {
    sidePanel.classList.toggle('hidden'); sidePanel.classList.toggle('flex');
  });
  document.getElementById('btn-close-mobile').addEventListener('click', () => {
    sidePanel.classList.add('hidden'); sidePanel.classList.remove('flex');
  });

  document.getElementById('btn-snapshot').addEventListener('click', () => {
    try {
      renderer.render(scene, camera);
      const url = renderer.domElement.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = 'cardiovasc-3d-pro-snapshot.png';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      showToast('Saved 3D PNG snapshot for your slides');
    } catch (err) {
      showToast('Snapshot export unavailable in this browser');
    }
  });

  // =========================================================================
  // 8. RESIZE & ANIMATION LOOP (HEARTBEAT + HEMODYNAMIC FLOW + LABELS)
  // =========================================================================
  function resizeViewport() {
    const w = canvasWrap.clientWidth || window.innerWidth;
    const h = canvasWrap.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  window.addEventListener('resize', resizeViewport);
  resizeViewport();

  const clock = new THREE.Clock();
  const tmpVec = new THREE.Vector3();
  const ptTmp = new THREE.Vector3();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    if (appState.autoRotate && !isDragging) camState.goalTheta += 0.0045;

    const lerpAmt = 0.085;
    camState.theta += (camState.goalTheta - camState.theta) * lerpAmt;
    camState.phi += (camState.goalPhi - camState.phi) * lerpAmt;
    camState.radius += (camState.goalRadius - camState.radius) * lerpAmt;
    camState.target.lerp(camState.goalTarget, lerpAmt);

    camera.position.set(
      camState.target.x + camState.radius * Math.sin(camState.phi) * Math.sin(camState.theta),
      camState.target.y + camState.radius * Math.cos(camState.phi),
      camState.target.z + camState.radius * Math.sin(camState.phi) * Math.cos(camState.theta)
    );
    camera.lookAt(camState.target);

    // Physiological cardiac systole/diastole beat
    if (appState.heartbeat) {
      const beat = Math.pow(Math.max(0, Math.sin(t * 3.55)), 8) * 0.048 +
                   Math.pow(Math.max(0, Math.sin(t * 3.55 - 0.55)), 12) * 0.024;
      heartPulseGroup.scale.set(1 + beat, 1 + beat * 0.72, 1 + beat);
    } else {
      heartPulseGroup.scale.set(1, 1, 1);
    }

    // Live hemodynamic blood-flow particles along arterial & venous trees
    if (appState.showFlow && flowPoints) {
      const posAttr = flowPoints.geometry.attributes.position;
      for (let i = 0; i < flowParticles.length; i++) {
        const fp = flowParticles[i];
        if (fp.isVenous && !appState.showVeins) {
          posAttr.setXYZ(i, 9999, 9999, 9999);
          continue;
        }
        fp.phase = (fp.phase + fp.speed * dt) % 1.0;
        fp.curve.getPointAt(fp.phase, ptTmp);
        posAttr.setXYZ(i, ptTmp.x, ptTmp.y, ptTmp.z);
      }
      posAttr.needsUpdate = true;
    }

    renderer.render(scene, camera);

    updateCoronaryLabels();
    if (appState.showZones) {
      const w = canvasWrap.clientWidth, h = canvasWrap.clientHeight;
      zoneLabelEls.forEach(z => {
        tmpVec.copy(z.pos).project(camera);
        if (tmpVec.z > 1) {
          z.el.style.opacity = '0'; z.el.style.pointerEvents = 'none';
        } else {
          z.el.style.left = (tmpVec.x * 0.5 + 0.5) * w + 'px';
          z.el.style.top = (-tmpVec.y * 0.5 + 0.5) * h + 'px';
          const isSel = z.id === appState.selectedId;
          z.el.style.opacity = isSel ? '1' : '0.88';
          z.el.style.boxShadow = isSel ? '0 0 0 2px #ffffff, 0 4px 12px rgba(0,0,0,0.6)' : '0 2px 6px rgba(0,0,0,0.45)';
          z.el.style.pointerEvents = 'auto';
        }
      });
    }
  }

  // ---- REFERENCE BODY (MALE / FEMALE) ----
  const sexBtn = document.getElementById('btn-sex');
  if (sexBtn) {
    sexBtn.textContent = SEX === 'female' ? 'Body: Female' : 'Body: Male';
    sexBtn.setAttribute('aria-label', `Reference body is ${SEX}. Switch to ${SEX === 'female' ? 'male' : 'female'}.`);
    sexBtn.addEventListener('click', () => {
      const next = SEX === 'female' ? 'male' : 'female';
      try { localStorage.setItem('cv3d-sex', next); } catch (e) { /* ignore */ }
      const u = new URL(location.href); u.searchParams.set('sex', next); location.href = u.toString();
    });
  }
  if (SEX === 'female') document.querySelectorAll('.dom-btn').forEach(b => { if (b.dataset.dom !== 'left') { b.disabled = true; b.title = 'Dominance variants are drawn on the male model'; b.classList.add('opacity-40', 'cursor-not-allowed'); } });

  // ---- KEYBOARD & SCREEN-READER ACCESS ----
  const srLive = document.getElementById('sr-live');
  function announce(msg) { if (srLive) { srLive.textContent = ''; setTimeout(() => { srLive.textContent = msg; }, 30); } }
  const KEY_PRESETS = ['full', 'heart', 'coronary', 'arch', 'taaa', 'carotid', 'limbs'];
  const STRUCTURE_ORDER = Object.keys(ANATOMY_DATA);
  canvas.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const step = e.shiftKey ? 0.35 : 0.12;
    let handled = true;
    switch (e.key) {
      case 'ArrowLeft': camState.goalTheta -= step; break;
      case 'ArrowRight': camState.goalTheta += step; break;
      case 'ArrowUp': camState.goalPhi = Math.max(0.25, camState.goalPhi - step); break;
      case 'ArrowDown': camState.goalPhi = Math.min(Math.PI - 0.25, camState.goalPhi + step); break;
      case '+': case '=': camState.goalRadius = Math.max(2.4, camState.goalRadius * 0.85); break;
      case '-': case '_': camState.goalRadius = Math.min(34, camState.goalRadius / 0.85); break;
      case 'n': case 'N': case 'p': case 'P': {
        const dir = (e.key === 'n' || e.key === 'N') ? 1 : -1;
        const i = STRUCTURE_ORDER.indexOf(appState.selectedId);
        selectStructure(STRUCTURE_ORDER[(i + dir + STRUCTURE_ORDER.length) % STRUCTURE_ORDER.length], true);
        break;
      }
      case 'Escape': flyToPreset('full'); announce('View reset to full body'); break;
      case '?': showToast('Keys: arrows rotate · +/− zoom · N/P next/previous structure · 1–7 views · Esc reset'); announce('Arrow keys rotate. Plus and minus zoom. N and P select structures. 1 to 7 change the view. Escape resets.'); break;
      default:
        if (/^[1-7]$/.test(e.key)) { const k = KEY_PRESETS[+e.key - 1]; flyToPreset(k); announce(`View: ${document.querySelector(`.cam-btn[data-cam="${k}"]`)?.textContent || k}`); }
        else handled = false;
    }
    if (handled) e.preventDefault();
  });
  // Expose toggle/selection state to assistive tech: groups mark their active button with
  // bg-slate-700 (filters, cameras, pathology, dominance); panel tabs with border-amber-400.
  function syncAriaState() {
    document.querySelectorAll('.filter-btn, .cam-btn, .path-btn, .dom-btn').forEach(b => b.setAttribute('aria-pressed', String(b.classList.contains('bg-slate-700'))));
    document.querySelectorAll('.layer-btn').forEach(b => b.setAttribute('aria-pressed', String(!/OFF$/.test(b.textContent.trim()))));
    document.querySelectorAll('.panel-tab').forEach(b => b.setAttribute('aria-current', b.classList.contains('border-amber-400') ? 'true' : 'false'));
  }
  document.addEventListener('click', () => setTimeout(syncAriaState, 0), true);
  canvas.addEventListener('keyup', () => setTimeout(syncAriaState, 0));
  // Reduced motion: start with heartbeat and blood-flow animation off
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    ['tog-pulse', 'tog-flow'].forEach(id => { const b = document.getElementById(id); if (b && !/OFF$/.test(b.textContent.trim())) b.click(); });
  }
  syncAriaState();

  // Clinical disclaimer: shown once per browser (remembered best-effort; storage may be unavailable)
  const disclaimerDlg = document.getElementById('disclaimer-dialog');
  const DISCLAIMER_KEY = 'cv3d-disclaimer-ack-2026-11-30';
  let disclaimerSeen = false;
  try { disclaimerSeen = localStorage.getItem(DISCLAIMER_KEY) === '1'; } catch (e) { /* storage blocked */ }
  if (disclaimerDlg && typeof disclaimerDlg.showModal === 'function') {
    disclaimerDlg.addEventListener('close', () => { try { localStorage.setItem(DISCLAIMER_KEY, '1'); } catch (e) { /* ignore */ } });
    document.getElementById('btn-disclaimer').addEventListener('click', () => disclaimerDlg.showModal());
    if (!disclaimerSeen && !/[?&](debug|nodisclaimer)\b/.test(location.search)) disclaimerDlg.showModal();
  }

  applyVisualMaterials();
  renderPanel();
  animate();
  if (/[?&]debug\b/.test(location.search)) {
    window.__cv = { SEX, warpPt, THREE, scene, camera, camState, flyToPreset, rootGroup, realBodyGroup, fallbackBodyGroup, interactiveMeshes, structureMeshes, flowTracks, VH_SCALE,
      get loaded() { return loadedRealCount; }, total: REAL_TOTAL };
  }
})();
