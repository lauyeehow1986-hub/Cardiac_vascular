// List / export meshes from a Z-Anatomy FBX (binary) using three's FBXLoader in Node.
import fs from 'fs';
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
globalThis.self = globalThis; // FBXLoader touches self in a few code paths
export function loadFBX(file) {
  const buf = fs.readFileSync(file);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const loader = new FBXLoader();
  loader.manager.setURLModifier(() => 'data:,'); // never fetch textures
  const root = loader.parse(ab, '');
  root.updateMatrixWorld(true);
  return root;
}
if (process.argv[1].endsWith('fbx-list.mjs')) {
  const root = loadFBX(process.argv[2]); const re = new RegExp(process.argv[3] || '.', 'i');
  const box = new THREE.Box3();
  root.traverse(o => { if (o.isMesh && re.test(o.name)) { box.setFromObject(o); const f = v => v.toArray().map(x => x.toFixed(1)).join(','); console.log(o.name.padEnd(52), o.geometry.attributes.position.count, f(box.min), '|', f(box.max)); } });
}
