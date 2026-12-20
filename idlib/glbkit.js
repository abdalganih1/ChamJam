// Shared loader for the Idlib Blender models (idlib/models/*.gltf.json, built by code in Blender:
// see blender/idlib/*.py on branch claude/project-thread-86deqs). Used by the world, the press room and the Ebla hall.
// The pages' import map resolves 'three' and 'three/addons/' for this module too.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BASE = new URL('./models/', import.meta.url).href;
const cache = {};
export function loadModel(name) {
  return cache[name] || (cache[name] = new Promise(res => new GLTFLoader().load(BASE + name + '.gltf.json',
    g => { g.scene.updateMatrixWorld(true); res(g.scene); }, undefined, e => { console.warn('model', name, e); res(null); })));
}
export const loadAll = names => Promise.all(names.map(loadModel));

// three.js strips dots from node names: "Olive.001" -> "Olive001". Match by exact name or by prefix ("Olive*").
const hit = (n, pats) => pats.some(p => p.endsWith('*') ? n.startsWith(p.slice(0, -1)) : n === p);
export function find(root, name) { return root ? root.getObjectByName(name) : null; }
export function findAll(root, pat) { const out = []; if (root) root.traverse(o => { if (o !== root && hit(o.name, [pat])) out.push(o); }); return out; }

// Clone top-level nodes matching the patterns into a new group, keeping their world placement,
// then shift everything by -c so the part's chosen anchor sits at the group's origin.
export function part(root, pats, c = [0, 0, 0]) {
  const g = new THREE.Group(); if (!root) return g;
  for (const o of root.children) if (hit(o.name, pats)) { const k = o.clone(true); g.add(k); }
  for (const k of g.children) k.position.x -= c[0], k.position.y -= c[1], k.position.z -= c[2];
  return g;
}
// One cloned node with its own transform zeroed (rotation and scale kept), for things we place ourselves.
export function piece(root, name) { const o = find(root, name); if (!o) return null; const k = o.clone(true); k.position.set(0, 0, 0); return k; }

export function shadows(obj, cast = true, recv = true) { obj.traverse(o => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = recv; } }); return obj; }

// Merge every static mesh under obj into one mesh per material (fewer draw calls on weak phones).
export function bake(obj) {
  obj.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert(), groups = new Map(), out = new THREE.Group();
  obj.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!groups.has(m)) groups.set(m, []); groups.get(m).push(g);
  });
  for (const [m, gs] of groups) { const mg = gs.length > 1 ? mergeGeometries(gs, false) : gs[0]; if (!mg) continue; const mesh = new THREE.Mesh(mg, m); out.add(mesh); }
  out.position.copy(obj.position); out.quaternion.copy(obj.quaternion); out.scale.copy(obj.scale);
  return out;
}

// Instanced copies of a (multi-material) part: one InstancedMesh per mesh of the part, all sharing the same matrices.
export function instance(partObj, matrices) {
  const out = new THREE.Group(); partObj.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(partObj.matrixWorld).invert(), tmp = new THREE.Matrix4();
  const b = bake(partObj); b.position.set(0, 0, 0); b.quaternion.identity(); b.scale.set(1, 1, 1);
  for (const mesh of b.children) {
    const im = new THREE.InstancedMesh(mesh.geometry, mesh.material, matrices.length);
    matrices.forEach((mt, i) => im.setMatrixAt(i, tmp.copy(mt)));
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere && im.computeBoundingSphere(); out.add(im);
  }
  void inv; return out;
}
