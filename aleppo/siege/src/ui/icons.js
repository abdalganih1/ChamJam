// أيقونات شريط الأدوات تُصيَّر من المجسّمات ثلاثية الأبعاد نفسها (لا صور جاهزة)
import * as THREE from 'three';
import { device, robot } from '../gfx/models.js';

export function renderIcons(size = 96) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  let R; try { R = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true }); } catch (e) { return {}; }
  R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1; R.setClearColor(0, 0);
  const S = new THREE.Scene(); S.add(new THREE.HemisphereLight('#bcd0ff', '#6a4a3a', 1.4));
  const L = new THREE.DirectionalLight('#ffd9a8', 2.6); L.position.set(-3, 5, 4); S.add(L);
  const L2 = new THREE.DirectionalLight('#7fe8ff', .8); L2.position.set(4, 2, -3); S.add(L2);
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 50);
  const out = {};
  const shot = (key, obj, h = 1.2, d = 3.6) => {
    const box = new THREE.Box3().setFromObject(obj), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3()), m = Math.max(sz.x, sz.y, sz.z);
    obj.position.sub(c); S.add(obj); const dist = m * 2.1; cam.position.set(dist * .55, dist * .5, dist * .75); cam.lookAt(0, 0, 0);
    R.render(S, cam); out[key] = cv.toDataURL('image/png'); S.remove(obj);
  };
  for (const k of ['wall', 'electric', 'magnet', 'detect', 'gate', 'gen', 'trap', 'decoy']) { try { shot('d_' + k, device(k, 0)); } catch (e) { } }
  for (const k of ['shield', 'speed', 'engineer', 'scout', 'disruptor']) { try { shot('r_' + k, robot(k, 0)); shot('e_' + k, robot(k, 1)); } catch (e) { } }
  R.dispose(); R.forceContextLoss && R.forceContextLoss();
  return out;
}
