// المحرك: عارض three.js مع توهج (bloom) وضباب وكاميرا سينمائية
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';

export function createEngine(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const labels = new CSS2DRenderer();
  labels.domElement.className = 'labels';
  container.appendChild(labels.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0a1020, 0.0011);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 6000);
  camera.position.set(0, 200, 420);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.95, 0.55, 0.72);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const target = new THREE.Vector3(0, 40, -200);
  let cw = 0, ch = 0;
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h || (w === cw && h === ch)) return;
    const flip = cw && (cw < ch) !== (w < h);
    cw = w; ch = h;
    renderer.setSize(w, h); composer.setSize(w, h); labels.setSize(w, h);
    camera.aspect = w / h;
    // على الشاشات الطولية نوسّع زاوية الرؤية حتى يظهر المشهد كاملاً
    camera.fov = w < h ? 68 : w / h > 1.9 ? 58 : 50;
    camera.updateProjectionMatrix();
    if (flip) window.dispatchEvent(new Event('radaa:orient'));
  }
  // داخل iframe (خاصة آيفون) قد لا يصل حدث resize، فنراقب حجم الحاوية مباشرة وكل إطار
  window.addEventListener('resize', resize);
  if (window.visualViewport) visualViewport.addEventListener('resize', resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(container);
  resize();

  // حركة كاميرا ناعمة
  let tween = null;
  function camTo(pos, look, dur = 2) {
    return new Promise(res => {
      tween = { p0: camera.position.clone(), t0: target.clone(), p1: new THREE.Vector3(...pos), t1: new THREE.Vector3(...look), k: 0, dur, res };
    });
  }
  const ease = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;

  const updaters = new Set();
  let follow = null; // دالة تعيد [pos, look] لكاميرا تتبع
  const clock = new THREE.Clock();
  let shake = 0;
  function loop() {
    if (container.clientWidth !== cw || container.clientHeight !== ch) resize();
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;
    updaters.forEach(f => f(dt, t));
    if (tween) {
      tween.k = Math.min(1, tween.k + dt / tween.dur);
      const e = ease(tween.k);
      camera.position.lerpVectors(tween.p0, tween.p1, e);
      target.lerpVectors(tween.t0, tween.t1, e);
      if (tween.k >= 1) { const r = tween.res; tween = null; r(); }
    } else if (follow) {
      const [p, l, k] = follow(dt, t);
      camera.position.lerp(p, Math.min(1, dt * (k || 4)));
      target.lerp(l, Math.min(1, dt * (k || 4) * 1.5));
    }
    camera.lookAt(target);
    if (shake > 0) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; shake *= 0.9; if (shake < 0.02) shake = 0; }
    composer.render();
    labels.render(scene, camera);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(e, objects, recursive = true) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(objects, recursive)[0] || null;
  }
  function rayPlane(e, plane) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const out = new THREE.Vector3();
    return ray.ray.intersectPlane(plane, out) ? out : null;
  }
  function project(v) {
    const p = v.clone().project(camera);
    return { x: (p.x + 1) / 2 * container.clientWidth, y: (1 - p.y) / 2 * container.clientHeight, behind: p.z > 1 };
  }

  return {
    THREE, renderer, scene, camera, composer, bloom, target, camTo, pick, rayPlane, project,
    on: f => updaters.add(f), off: f => updaters.delete(f),
    setFollow: f => { follow = f; tween = null; },
    shake: s => { shake = Math.max(shake, s); },
    dom: renderer.domElement
  };
}
