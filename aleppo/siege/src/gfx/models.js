// مجسمات مبنية بالكود: الروبوتات الخمسة لكل جيش، الأبراج والآلات، النوى، والمخترع
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as T from './tex.js';

const mats = {};
const M = (k, o) => mats[k] || (mats[k] = new THREE.MeshStandardMaterial(o));
export const PAL = [
  { body: '#c9963a', body2: '#e0b65a', panel: '#1d6e72', accent: '#38f2e0', dark: '#2b2118', light: '#7ffcf0' },
  { body: '#2c2828', body2: '#3d3634', panel: '#5a1616', accent: '#ff3b2a', dark: '#141010', light: '#ff6a50' }
];
function teamMats(team) {
  const P = PAL[team], br = T.bronze('br' + team, P.body);
  return {
    body: M('body' + team, { color: P.body, map: br.map, roughnessMap: br.roughnessMap, metalness: team ? .55 : .85, roughness: team ? .5 : .38 }),
    body2: M('body2' + team, { color: P.body2, metalness: team ? .5 : .8, roughness: .35 }),
    panel: M('panel' + team, { color: P.panel, metalness: .4, roughness: .45 }),
    accent: M('acc' + team, { color: P.accent, emissive: P.accent, emissiveIntensity: 2.2, roughness: .3 }),
    dark: M('dark' + team, { color: P.dark, metalness: .5, roughness: .6 }),
    glass: M('glass' + team, { color: '#ffffff', transparent: true, opacity: .25, roughness: .05, metalness: .1, depthWrite: false }),
    gold: M('gold', { color: '#e3b04b', metalness: .95, roughness: .25 }),
    copper: M('copper', { color: '#c46a32', metalness: .9, roughness: .32 }),
    iron: M('iron', { color: '#5d6168', metalness: .85, roughness: .4 })
  };
}
const mesh = (g, m, x = 0, y = 0, z = 0, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o; };
const rbox = (w, h, d, r = .05) => new RoundedBoxGeometry(w, h, d, 3, r);

function faceScreen(team, w = .22, h = .12) {
  const mat = new THREE.MeshBasicMaterial({ map: T.face('norm', team), toneMapped: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.userData.setFace = e => { mat.map = T.face(e, team); };
  return m;
}
function leg(Mt, len = .22, w = .07) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(w * .7, w * .8, len, 8), Mt.dark, 0, -len / 2, 0));
  g.add(mesh(rbox(w * 2, w * .9, w * 2.6, .02), Mt.body, 0, -len, w * .3));
  g.add(mesh(new THREE.SphereGeometry(w * .95, 10, 8), Mt.body2, 0, 0, 0));
  return g;
}

// ---------------- الروبوتات ----------------
export function robot(cls, team) {
  const Mt = teamMats(team), g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const parts = { legs: [], wheels: [], body, face: null, head: null, extra: {} };
  if (cls === 'shield') {
    body.add(mesh(rbox(.46, .4, .36, .09), Mt.body, 0, .5, 0));
    body.add(mesh(rbox(.36, .14, .3, .05), Mt.panel, 0, .5, .1));
    const head = new THREE.Group(); head.position.set(0, .8, .02); body.add(head); parts.head = head;
    head.add(mesh(rbox(.34, .24, .28, .08), Mt.body2));
    const f = faceScreen(team, .24, .13); f.position.set(0, 0, .142); head.add(f); parts.face = f;
    head.add(mesh(new THREE.CylinderGeometry(.015, .015, .12, 6), Mt.dark, .1, .17, 0)); head.add(mesh(new THREE.SphereGeometry(.03, 8, 6), Mt.accent, .1, .24, 0));
    for (const s of [-1, 1]) { const sh = mesh(new THREE.SphereGeometry(.1, 12, 10), Mt.body2, s * .29, .62, 0); body.add(sh); }
    // الدرع الذهبي المستدير
    const shield = new THREE.Group(); shield.position.set(-.33, .52, .2); shield.rotation.y = -.5; body.add(shield); parts.extra.shield = shield;
    shield.add(mesh(new THREE.CylinderGeometry(.3, .3, .05, 32), Mt.gold, 0, 0, 0)).rotation.x = Math.PI / 2;
    [.27, .19, .11].forEach((r, k) => { const t = mesh(new THREE.TorusGeometry(r, .016, 6, 32), k === 1 ? Mt.accent : Mt.body2, 0, 0, .03); shield.add(t); });
    shield.add(mesh(new THREE.SphereGeometry(.06, 12, 8), Mt.body2, 0, 0, .04));
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; shield.add(mesh(new THREE.SphereGeometry(.014, 6, 4), Mt.dark, Math.cos(a) * .23, Math.sin(a) * .23, .03, false)); }
    const arm = mesh(new THREE.CylinderGeometry(.05, .05, .25, 8), Mt.dark, .32, .42, .05); arm.rotation.x = .4; body.add(arm);
    for (const s of [-1, 1]) { const l = leg(Mt, .25, .085); l.position.set(s * .13, .3, 0); g.add(l); parts.legs.push(l); }
  }
  if (cls === 'speed') {
    body.add(mesh(new THREE.SphereGeometry(.15, 16, 12), Mt.body, 0, .55, 0)).scale.set(1, .85, 1.25);
    const head = new THREE.Group(); head.position.set(0, .72, .1); body.add(head); parts.head = head;
    head.add(mesh(rbox(.2, .14, .18, .06), Mt.body2));
    const f = faceScreen(team, .16, .08); f.position.set(0, 0, .092); head.add(f); parts.face = f;
    // زعانف خلفية ودافعات
    const fin = mesh(new THREE.BoxGeometry(.02, .16, .16), Mt.panel, 0, .66, -.17); fin.rotation.x = -.5; body.add(fin);
    for (const s of [-1, 1]) { const th = mesh(new THREE.CylinderGeometry(.04, .055, .14, 10), Mt.dark, s * .09, .52, -.17); th.rotation.x = Math.PI / 2; body.add(th); const glow = mesh(new THREE.CircleGeometry(.04, 10), Mt.accent, s * .09, .52, -.245, false); glow.rotation.y = Math.PI; body.add(glow); }
    parts.extra.thrust = new THREE.Vector3(0, .52, -.26);
    for (const s of [-1, 1]) {
      const l = new THREE.Group(); l.position.set(s * .08, .45, 0); g.add(l);
      const up = mesh(new THREE.CylinderGeometry(.025, .03, .22, 6), Mt.body2, 0, -.1, .04); up.rotation.x = -.35; l.add(up);
      const lo = mesh(new THREE.CylinderGeometry(.02, .025, .24, 6), Mt.dark, 0, -.3, 0); l.add(lo);
      l.add(mesh(new THREE.BoxGeometry(.06, .03, .12), Mt.body, 0, -.42, .03));
      parts.legs.push(l);
    }
  }
  if (cls === 'engineer') {
    body.add(mesh(rbox(.34, .32, .28, .07), Mt.body, 0, .45, 0));
    body.add(mesh(rbox(.26, .08, .05, .02), Mt.accent, 0, .4, .14, false));
    const pack = mesh(rbox(.26, .28, .16, .04), Mt.copper, 0, .5, -.2); body.add(pack);
    for (const s of [-1, 1]) { const gauge = mesh(new THREE.CylinderGeometry(.045, .045, .02, 14), Mt.body2, s * .07, .58, -.29); gauge.rotation.x = Math.PI / 2; body.add(gauge); }
    const head = new THREE.Group(); head.position.set(0, .7, .02); body.add(head); parts.head = head;
    head.add(mesh(new THREE.SphereGeometry(.14, 16, 12), Mt.body2)).scale.set(1.1, .9, 1);
    const f = faceScreen(team, .18, .09); f.position.set(0, -.01, .13); head.add(f); parts.face = f;
    head.add(mesh(new THREE.CylinderGeometry(.05, .05, .05, 10), Mt.accent, 0, .12, .05)).rotation.x = .5;
    // ذراع بمفتاح ربط
    const arm = new THREE.Group(); arm.position.set(.22, .5, .04); body.add(arm); parts.extra.arm = arm;
    arm.add(mesh(new THREE.CylinderGeometry(.03, .03, .22, 8), Mt.dark, 0, -.1, .06)).rotation.x = -.6;
    const wr = new THREE.Group(); wr.position.set(0, -.18, .16); arm.add(wr);
    wr.add(mesh(new THREE.BoxGeometry(.03, .16, .02), Mt.iron)); wr.add(mesh(new THREE.TorusGeometry(.04, .014, 6, 12, Math.PI * 1.5), Mt.iron, 0, .09, 0));
    for (const s of [-1, 1]) { const l = leg(Mt, .2, .07); l.position.set(s * .1, .28, 0); g.add(l); parts.legs.push(l); }
  }
  if (cls === 'scout') {
    body.add(mesh(rbox(.36, .16, .4, .07), Mt.body, 0, .2, 0));
    body.add(mesh(rbox(.28, .05, .3, .02), Mt.panel, 0, .29, 0));
    const head = new THREE.Group(); head.position.set(0, .4, .05); body.add(head); parts.head = head;
    head.add(mesh(rbox(.26, .2, .2, .07), Mt.body2));
    const f = faceScreen(team, .2, .1); f.position.set(0, 0, .102); head.add(f); parts.face = f;
    head.add(mesh(new THREE.CylinderGeometry(.008, .008, .2, 4), Mt.dark, -.08, .18, -.02));
    const tip = mesh(new THREE.SphereGeometry(.025, 8, 6), Mt.accent, -.08, .29, -.02, false); head.add(tip); parts.extra.tip = tip;
    for (const [x, z] of [[-.2, .13], [.2, .13], [-.2, -.13], [.2, -.13]]) {
      const w = new THREE.Group(); w.position.set(x, .09, z); body.add(w);
      const tyre = mesh(new THREE.CylinderGeometry(.09, .09, .06, 14), Mt.dark); tyre.rotation.z = Math.PI / 2; w.add(tyre);
      const hub = mesh(new THREE.CylinderGeometry(.045, .045, .07, 8), Mt.body2); hub.rotation.z = Math.PI / 2; w.add(hub);
      parts.wheels.push(w);
    }
    // مخروط المسح
    const cone = new THREE.Mesh(new THREE.ConeGeometry(.9, 2.2, 24, 1, true), new THREE.MeshBasicMaterial({ color: PAL[team].accent, transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    cone.rotation.x = -Math.PI / 2; cone.position.set(0, .4, 1.25); body.add(cone); parts.extra.cone = cone;
  }
  if (cls === 'disruptor') {
    body.add(mesh(new THREE.CylinderGeometry(.17, .21, .36, 14), Mt.body, 0, .46, 0));
    const ring = mesh(new THREE.TorusGeometry(.22, .025, 8, 28), Mt.accent, 0, .42, 0, false); ring.rotation.x = Math.PI / 2; body.add(ring); parts.extra.ring = ring;
    const head = new THREE.Group(); head.position.set(0, .72, .04); body.add(head); parts.head = head;
    head.add(mesh(rbox(.26, .17, .2, .07), Mt.body2));
    const f = faceScreen(team, .2, .1); f.position.set(0, 0, .102); head.add(f); parts.face = f;
    // ملف تسلا على الظهر
    const coil = new THREE.Group(); coil.position.set(0, .55, -.2); body.add(coil); parts.extra.coil = coil;
    coil.add(mesh(new THREE.CylinderGeometry(.05, .07, .3, 10), Mt.dark, 0, .1, 0));
    for (let k = 0; k < 4; k++) { const t = mesh(new THREE.TorusGeometry(.07, .014, 6, 16), Mt.copper, 0, k * .07, 0); t.rotation.x = Math.PI / 2; coil.add(t); }
    const orb = mesh(new THREE.SphereGeometry(.07, 14, 10), Mt.accent, 0, .33, 0, false); coil.add(orb); parts.extra.orb = orb;
    for (const s of [-1, 1]) { const l = leg(Mt, .2, .075); l.position.set(s * .11, .28, 0); g.add(l); parts.legs.push(l); }
  }
  // ظل ناعم تحت الروبوت
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(.8, .8), new THREE.MeshBasicMaterial({ map: T.blob(), transparent: true, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = .012; g.add(sh);
  // حلقة الفريق
  const ring = new THREE.Mesh(new THREE.RingGeometry(.3, .34, 32), new THREE.MeshBasicMaterial({ color: PAL[team].accent, transparent: true, opacity: .55, toneMapped: false, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .02; g.add(ring); parts.ring = ring;
  g.scale.setScalar(1.25);
  g.userData.parts = parts; g.userData.cls = cls; g.userData.team = team;
  return g;
}

// ---------------- الأجهزة ----------------
function pedestal(Mt, r = .36, h = .18) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(r, r * 1.12, h, 8), Mt.dark, 0, h / 2, 0));
  g.add(mesh(new THREE.CylinderGeometry(r * .92, r, .05, 8), Mt.body, 0, h + .02, 0));
  return g;
}
export function device(k, team) {
  const Mt = teamMats(team), g = new THREE.Group(), parts = {};
  if (k === 'electric') {
    g.add(pedestal(Mt));
    g.add(mesh(new THREE.CylinderGeometry(.12, .16, .6, 12), Mt.body, 0, .5, 0));
    for (let i = 0; i < 7; i++) { const t = mesh(new THREE.TorusGeometry(.15, .022, 6, 20), Mt.copper, 0, .3 + i * .07, 0); t.rotation.x = Math.PI / 2; g.add(t); }
    g.add(mesh(new THREE.CylinderGeometry(.2, .14, .06, 12), Mt.body2, 0, .82, 0));
    const orb = mesh(new THREE.SphereGeometry(.16, 20, 14), Mt.glass, 0, 1.0, 0, false); g.add(orb);
    const core = mesh(new THREE.IcosahedronGeometry(.07, 1), Mt.accent, 0, 1.0, 0, false); g.add(core); parts.core = core;
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; const p = mesh(new THREE.CylinderGeometry(.015, .015, .5, 6), Mt.body2, Math.cos(a) * .24, .55, Math.sin(a) * .24); p.rotation.z = Math.cos(a) * .15; p.rotation.x = -Math.sin(a) * .15; g.add(p); }
    parts.top = new THREE.Vector3(0, 1.0, 0);
  }
  if (k === 'magnet') {
    g.add(pedestal(Mt));
    const piv = new THREE.Group(); piv.position.y = .32; g.add(piv); parts.piv = piv;
    piv.add(mesh(new THREE.CylinderGeometry(.08, .1, .2, 10), Mt.body));
    const mag = new THREE.Group(); mag.position.y = .45; piv.add(mag);
    const red = M('magred', { color: '#c8302a', metalness: .5, roughness: .35 }), silver = M('magsil', { color: '#d9dde2', metalness: .95, roughness: .2 });
    const arc = mesh(new THREE.TorusGeometry(.22, .085, 12, 24, Math.PI), red); arc.rotation.z = Math.PI; mag.add(arc);
    for (const s of [-1, 1]) { mag.add(mesh(new THREE.CylinderGeometry(.085, .085, .16, 12), red, s * .22, .08, 0)); mag.add(mesh(new THREE.CylinderGeometry(.087, .087, .1, 12), silver, s * .22, .2, 0)); }
    const field = mesh(new THREE.TorusGeometry(.4, .012, 6, 40), Mt.accent, 0, .2, 0, false); field.rotation.x = Math.PI / 2; mag.add(field); parts.field = field;
    parts.top = new THREE.Vector3(0, .9, 0);
  }
  if (k === 'detect') {
    g.add(pedestal(Mt, .3));
    g.add(mesh(new THREE.CylinderGeometry(.09, .12, .8, 8), Mt.body, 0, .6, 0));
    const head = new THREE.Group(); head.position.y = 1.05; g.add(head); parts.head = head;
    head.add(mesh(new THREE.SphereGeometry(.17, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), Mt.body2, 0, .05, 0));
    head.add(mesh(new THREE.CylinderGeometry(.17, .17, .08, 18), Mt.dark));
    const eye = mesh(new THREE.CylinderGeometry(.07, .09, .12, 14), Mt.accent, 0, 0, .17, false); eye.rotation.x = Math.PI / 2; head.add(eye);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(.7, 2.6, 20, 1, true), new THREE.MeshBasicMaterial({ color: PAL[team].accent, transparent: true, opacity: .07, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    beam.rotation.x = -Math.PI / 2 - .25; beam.position.set(0, -.25, 1.4); head.add(beam); parts.beam = beam;
    parts.top = new THREE.Vector3(0, 1.2, 0);
  }
  if (k === 'wall') {
    const st = T.ashlar();
    const stone = M('mwall', { map: st.map, normalMap: st.normalMap, roughness: .9, color: '#e9d8bd' });
    g.add(mesh(new THREE.BoxGeometry(.96, .9, .96), stone, 0, .45, 0));
    for (const y of [.15, .78]) g.add(mesh(new THREE.BoxGeometry(1, .07, 1), Mt.body, 0, y, 0));
    const gear = gearMesh(.16, 10, Mt.body2); gear.position.set(0, .46, .49); g.add(gear); parts.gear = gear;
    for (let i = 0; i < 4; i++) g.add(mesh(new THREE.SphereGeometry(.025, 6, 4), Mt.dark, -.4 + i * .27, .78, .5, false));
  }
  if (k === 'trap') {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(.4, .42, .04, 6), new THREE.MeshStandardMaterial({ map: T.warn('warn' + team, PAL[team].accent), roughness: .5, metalness: .4, transparent: true }));
    plate.position.y = .02; plate.rotation.y = Math.PI / 6; g.add(plate); parts.plate = plate;
    const spikes = new THREE.Group(); spikes.visible = false; g.add(spikes); parts.spikes = spikes;
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, r = i ? .22 : 0; spikes.add(mesh(new THREE.ConeGeometry(.04, .35, 6), Mt.iron, Math.cos(a) * r, .17, Math.sin(a) * r)); }
  }
  if (k === 'gen') {
    g.add(mesh(rbox(.9, .14, .7, .03), Mt.dark, 0, .07, 0));
    const boiler = mesh(new THREE.CylinderGeometry(.24, .24, .62, 20), Mt.body, -.08, .42, 0); boiler.rotation.z = Math.PI / 2; g.add(boiler);
    for (const x of [-.32, .16]) { const b = mesh(new THREE.TorusGeometry(.245, .02, 6, 24), Mt.body2, x, .42, 0); b.rotation.y = Math.PI / 2; g.add(b); }
    const win = mesh(new THREE.CircleGeometry(.11, 20), Mt.accent, -.08, .42, .245, false); g.add(win); parts.win = win;
    const wheel = gearMesh(.2, 12, Mt.copper); wheel.position.set(.34, .42, 0); wheel.rotation.y = Math.PI / 2; g.add(wheel); parts.wheel = wheel;
    const chim = mesh(new THREE.CylinderGeometry(.05, .06, .4, 10), Mt.dark, -.25, .78, -.1); g.add(chim); parts.chim = new THREE.Vector3(-.25, 1.0, -.1);
    for (let i = 0; i < 3; i++) { const p = mesh(new THREE.CylinderGeometry(.025, .025, .5, 6), Mt.copper, -.2 + i * .12, .3, -.3); p.rotation.x = Math.PI / 2; g.add(p); }
    parts.top = new THREE.Vector3(0, .7, 0);
  }
  if (k === 'gate') {
    const st = T.ashlar();
    const stone = M('gpost', { map: st.map, normalMap: st.normalMap, roughness: .9, color: '#e9d8bd' });
    for (const s of [-1, 1]) { g.add(mesh(new THREE.BoxGeometry(.2, 1.05, .3), stone, s * .44, .52, 0)); g.add(mesh(new THREE.BoxGeometry(.26, .08, .36), Mt.body, s * .44, 1.07, 0)); }
    g.add(mesh(new THREE.BoxGeometry(1.08, .12, .22), Mt.body, 0, 1.06, 0));
    const bars = new THREE.Group(); g.add(bars); parts.bars = bars;
    for (let i = 0; i < 6; i++) { bars.add(mesh(new THREE.CylinderGeometry(.022, .022, .95, 6), Mt.body2, -.3 + i * .12, .5, 0)); bars.add(mesh(new THREE.ConeGeometry(.035, .08, 6), Mt.body2, -.3 + i * .12, .0, 0)).rotation.x = Math.PI; }
    for (const y of [.3, .7]) bars.add(mesh(new THREE.BoxGeometry(.7, .04, .04), Mt.dark, 0, y, 0));
    const gear = gearMesh(.2, 12, Mt.body2); gear.position.set(.56, .8, .14); g.add(gear); parts.gear = gear;
    const lamp = mesh(new THREE.SphereGeometry(.05, 8, 6), Mt.accent, -.44, 1.17, 0, false); g.add(lamp); parts.lamp = lamp;
    parts.top = new THREE.Vector3(0, 1.1, 0);
  }
  if (k === 'decoy') { const c = core(team); c.scale.setScalar(1); return c; }
  g.userData.parts = parts; g.userData.k = k;
  return g;
}
export function gearMesh(r, teeth, mat) {
  const s = new THREE.Shape(), n = teeth * 2;
  for (let i = 0; i <= n * 2; i++) { const a = i / (n * 2) * Math.PI * 2, rr = (Math.floor(i / 2) % 2) ? r : r * .8; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? s.lineTo(x, y) : s.moveTo(x, y); }
  s.holes.push(new THREE.Path().absarc(0, 0, r * .25, 0, Math.PI * 2, true));
  const g = new THREE.ExtrudeGeometry(s, { depth: .04, bevelEnabled: false }); g.translate(0, 0, -.02);
  const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
}

// ---------------- نواة الطاقة: قفص برونزي وكرة متوهجة ----------------
export function core(team) {
  const Mt = teamMats(team), g = new THREE.Group(), parts = {};
  g.add(mesh(new THREE.CylinderGeometry(.62, .7, .14, 16), Mt.dark, 0, .07, 0));
  g.add(mesh(new THREE.CylinderGeometry(.55, .6, .1, 16), Mt.body, 0, .19, 0));
  g.add(mesh(new THREE.TorusGeometry(.5, .03, 8, 32), Mt.accent, 0, .25, 0, false)).rotation.x = Math.PI / 2;
  // قضبان القفص (خطوط طول منحنية)
  const bars = 12;
  for (let i = 0; i < bars; i++) {
    const a = i / bars * Math.PI * 2, pts = [];
    for (let k = 0; k <= 12; k++) { const t = k / 12 * Math.PI / 2, r = .5 * Math.cos(t * .95), y = .25 + Math.sin(t) * .78; pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, .022, 5), Mt.body));
  }
  for (const y of [.55, .85]) { const r = .5 * Math.cos(Math.asin((y - .25) / .78) * .95); g.add(mesh(new THREE.TorusGeometry(r, .02, 6, 28), Mt.body2, 0, y, 0)).rotation.x = Math.PI / 2; }
  g.add(mesh(new THREE.SphereGeometry(.12, 12, 8), Mt.body2, 0, 1.04, 0));
  g.add(mesh(new THREE.ConeGeometry(.05, .26, 8), Mt.body, 0, 1.24, 0));
  const orb = mesh(new THREE.SphereGeometry(.24, 24, 16), M('orb' + team, { color: PAL[team].accent, emissive: PAL[team].accent, emissiveIntensity: 3, roughness: .2, transparent: true, opacity: .92 }), 0, .62, 0, false); g.add(orb); parts.orb = orb;
  const inner = mesh(new THREE.IcosahedronGeometry(.14, 0), M('orbin' + team, { color: '#ffffff', emissive: PAL[team].light, emissiveIntensity: 4 }), 0, .62, 0, false); g.add(inner); parts.inner = inner;
  const swirl = mesh(new THREE.TorusGeometry(.32, .012, 6, 40), Mt.accent, 0, .62, 0, false); g.add(swirl); parts.swirl = swirl;
  // أنابيب نحو الأرض
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4; const p = mesh(new THREE.CylinderGeometry(.05, .05, .5, 8), Mt.copper, Math.cos(a) * .75, .1, Math.sin(a) * .75); p.rotation.z = Math.PI / 2; p.rotation.y = -a; g.add(p); }
  const light = new THREE.PointLight(PAL[team].accent, 6, 5, 1.8); light.position.y = .7; g.add(light); parts.light = light;
  g.userData.parts = parts; g.userData.k = 'core';
  return g;
}

// ---------------- المخترع: سترة خردلية بقلنسوة، وشاح فيروزي، حقيبة نحاسية، لوح لمسي ----------------
export function inventor() {
  const g = new THREE.Group(), P = {};
  const mustard = M('mustard', { color: '#d4a12a', roughness: .85 }), mustard2 = M('mustard2', { color: '#b8861e', roughness: .9 });
  const scarfM = M('scarf', { color: '#1fb3b0', roughness: .7, side: THREE.DoubleSide }), goldE = M('goldemb', { color: '#e3b04b', metalness: .8, roughness: .3 });
  const leather = M('leather', { color: '#5a3820', roughness: .75 }), pants = M('pants', { color: '#3a3a44', roughness: .9 }), skin = M('skin', { color: '#c08a64', roughness: .7 });
  const copper = M('copper', { color: '#c46a32', metalness: .9, roughness: .32 });
  const hips = new THREE.Group(); hips.position.y = .5; g.add(hips); P.hips = hips;
  for (const s of [-1, 1]) {
    const lg = new THREE.Group(); lg.position.set(s * .08, 0, 0); hips.add(lg); P[s < 0 ? 'legL' : 'legR'] = lg;
    lg.add(mesh(new THREE.CapsuleGeometry(.055, .22, 4, 8), pants, 0, -.17, 0));
    lg.add(mesh(rbox(.12, .12, .2, .04), leather, 0, -.38, .03));
  }
  const torso = new THREE.Group(); torso.position.y = .02; hips.add(torso); P.torso = torso;
  torso.add(mesh(new THREE.CylinderGeometry(.15, .2, .42, 14), mustard, 0, .2, 0));
  torso.add(mesh(new THREE.CylinderGeometry(.2, .24, .16, 14), mustard2, 0, -.02, 0));
  // الحقيبة النحاسية الميكانيكية
  const pack = new THREE.Group(); pack.position.set(0, .26, -.18); torso.add(pack);
  pack.add(mesh(rbox(.26, .3, .14, .04), copper));
  for (const s of [-1, 1]) { pack.add(mesh(new THREE.CylinderGeometry(.045, .045, .3, 10), copper, s * .15, 0, 0)); const gg = mesh(new THREE.CylinderGeometry(.04, .04, .02, 14), M('gaugeL', { color: '#7ffcf0', emissive: '#38f2e0', emissiveIntensity: 1.8 }), s * .06, .06, -.075, false); gg.rotation.x = Math.PI / 2; pack.add(gg); }
  const gear = gearMesh(.07, 8, goldE); gear.position.set(0, -.08, -.08); pack.add(gear); P.packGear = gear;
  // الوشاح
  const scarf = mesh(new THREE.TorusGeometry(.13, .045, 8, 18), scarfM, 0, .42, 0); scarf.rotation.x = Math.PI / 2; torso.add(scarf);
  const tail = new THREE.Group(); tail.position.set(.06, .42, -.1); torso.add(tail); P.scarfTail = tail;
  const tg = new THREE.PlaneGeometry(.09, .42, 1, 6); tg.translate(0, -.21, 0);
  const tm = new THREE.Mesh(tg, scarfM); tm.rotation.x = .6; tail.add(tm); P.scarfMesh = tm;
  const emb = mesh(new THREE.BoxGeometry(.09, .015, .005), goldE, 0, -.3, .005, false); tm.add(emb);
  // الرأس والقلنسوة
  const head = new THREE.Group(); head.position.y = .55; torso.add(head); P.head = head;
  head.add(mesh(new THREE.SphereGeometry(.12, 16, 12), skin, 0, 0, .01));
  const hood = mesh(new THREE.SphereGeometry(.16, 18, 14, 0, Math.PI * 2, 0, Math.PI * .62), mustard, 0, .02, -.02); hood.rotation.x = -.35; head.add(hood);
  head.add(mesh(new THREE.ConeGeometry(.08, .16, 10), mustard, 0, .06, -.17)).rotation.x = -1.9;
  // النظارة الهندسية
  for (const s of [-1, 1]) { const lens = mesh(new THREE.CylinderGeometry(.04, .04, .04, 12), copper, s * .05, .07, .1); lens.rotation.x = Math.PI / 2 - .3; head.add(lens); const gl = mesh(new THREE.CircleGeometry(.03, 12), M('lens', { color: '#9ff', emissive: '#4ff', emissiveIntensity: 1.2 }), s * .05, .075, .122, false); gl.rotation.x = -.3; head.add(gl); }
  // الذراعان واللوح
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * .2, .38, 0); torso.add(sh); P[s < 0 ? 'armL' : 'armR'] = sh;
    sh.add(mesh(new THREE.CapsuleGeometry(.05, .2, 4, 8), mustard, 0, -.14, 0));
    const fore = new THREE.Group(); fore.position.y = -.27; sh.add(fore); P[s < 0 ? 'foreL' : 'foreR'] = fore;
    fore.add(mesh(new THREE.CapsuleGeometry(.045, .14, 4, 8), mustard2, 0, -.08, 0));
    fore.add(mesh(new THREE.SphereGeometry(.045, 8, 6), skin, 0, -.18, 0));
  }
  const tab = new THREE.Group(); P.tablet = tab;
  tab.add(mesh(rbox(.26, .18, .02, .01), M('tabF', { color: '#1a2a2e', metalness: .6, roughness: .4 })));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.23, .15), M('tabS', { color: '#38f2e0', emissive: '#38f2e0', emissiveIntensity: 2.4, transparent: true, opacity: .95 })); scr.position.z = .012; tab.add(scr); P.screen = scr;
  P.foreL.add(tab); tab.position.set(.08, -.2, .1); tab.rotation.set(-.9, .4, 0);
  const holo = new THREE.Mesh(new THREE.PlaneGeometry(.34, .22), new THREE.MeshBasicMaterial({ color: '#7ffcf0', transparent: true, opacity: .18, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); holo.position.set(0, .14, .05); holo.rotation.x = .9; tab.add(holo); P.holo = holo;
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(.7, .7), new THREE.MeshBasicMaterial({ map: T.blob(), transparent: true, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = .01; g.add(sh);
  g.userData.parts = P; g.userData.pose = 'idle';
  return g;
}
// وضعيات المخترع: تفكير، مراقبة، أمر، احتفال، مفاجأة، ضحك، إحباط
export function animateInventor(g, t, pose, k = 1) {
  const P = g.userData.parts, s = Math.sin;
  const set = (o, x, y, z) => { o.rotation.x += (x - o.rotation.x) * .12 * k; o.rotation.y += (y - o.rotation.y) * .12 * k; o.rotation.z += (z - o.rotation.z) * .12 * k; };
  let hy = .5, armL = [-.9, 0, .2], foreL = [-1.2, 0, 0], armR = [0, 0, -.15], foreR = [-.2, 0, 0], head = [s(t * .7) * .05, s(t * .4) * .25, 0], torso = [0, 0, 0];
  if (pose === 'think') { armR = [-1.5, 0, -.5]; foreR = [-1.9, .3, 0]; head = [.15, -.2, .12]; }
  if (pose === 'command') { armR = [-2.4, 0, -.3]; foreR = [-.2, 0, 0]; head = [-.1, .3, 0]; }
  if (pose === 'celebrate') { hy = .5 + Math.abs(s(t * 9)) * .18; armR = [-2.8, 0, -.4]; armL = [-2.8, 0, .4]; foreL = [-.2, 0, 0]; head = [-.3, 0, 0]; }
  if (pose === 'surprise') { hy = .53; armR = [-1.2, 0, -1]; armL = [-1.2, 0, 1]; head = [-.25, 0, 0]; torso = [-.15, 0, 0]; }
  if (pose === 'laugh') { hy = .5 + Math.abs(s(t * 12)) * .04; torso = [.15 + s(t * 12) * .05, 0, 0]; armR = [-.6, 0, -.5]; head = [.2 + s(t * 12) * .1, 0, 0]; }
  if (pose === 'frustrated') { head = [.35, s(t * 6) * .4, 0]; armR = [-1.6, 0, -.8]; foreR = [-2.2, 0, 0]; torso = [.12, 0, 0]; }
  if (pose === 'observe') { head = [0, s(t * .5) * .6, 0]; }
  P.hips.position.y += (hy - P.hips.position.y) * .2 * k;
  set(P.armL, ...armL); set(P.foreL, ...foreL); set(P.armR, ...armR); set(P.foreR, ...foreR); set(P.head, ...head); set(P.torso, ...torso);
  P.scarfTail.rotation.x = .5 + s(t * 3) * .25; P.scarfTail.rotation.z = s(t * 2.3) * .3;
  P.packGear.rotation.z = t * 2; P.holo.material.opacity = .14 + s(t * 5) * .05;
}
