// المهمة 2: سر ساعة الجامع الأموي (3D داخل الصحن)
// أنابيب برونزية على رخام الصحن، يدوّرها اللاعب لإيصال ربع ماء البحرة إلى ساعة باب جيرون.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { sfx, setMusic } from './audio.js';
import { h } from './ui.js';

const COLS = 7, ROWS = 4, CS = 7, X0 = -24.5, Z0 = -12;
const U = 1, R = 2, D = 4, L = 8;
const DIRS = [[U, 0, -1, D], [R, 1, 0, L], [D, 0, 1, U], [L, -1, 0, R]];
const rot = m => ((m << 1) | (m >> 3)) & 15;
const SRC = { x: 0, y: 1 }, OUT = { x: 6, y: 2 };
const SOLUTION = { '0,1': 14, '0,2': 1, '1,1': 10, '2,1': 11, '2,0': 4, '3,1': 12, '3,2': 3, '4,2': 10, '5,2': 10, '6,2': 10 };
const FILL = [10, 3, 10, 3, 14, 3, 10, 1, 3, 10, 3, 11, 10, 3, 4, 3, 10, 14];
const FLOOD_T = 110;
const frac = f => ({ 1: '1', 0.5: '½', 0.25: '¼', 0.125: '⅛', 0.0625: '1/16', 0.75: '¾', 0.375: '⅜' }[f] || f.toFixed(2));

export function startUmayyad(ctx) {
  const { E, W, hud, complete } = ctx;
  const U3 = W.umayyad; const G = U3.group;
  W.setLit('umayyad', 0.12);
  U3.bride.visible = false; // حتى لا تحجب مئذنة العروس رؤية الصحن
  const root = new THREE.Group(); G.add(root);
  const tc = (x, y) => new THREE.Vector3(X0 + (x + 0.5) * CS, 0, Z0 + (y + 0.5) * CS);

  const bronze = new THREE.MeshStandardMaterial({ color: 0xb07a3a, metalness: 0.9, roughness: 0.3 });
  const bronzeD = new THREE.MeshStandardMaterial({ color: 0x7a5228, metalness: 0.8, roughness: 0.4 });
  const plateM = new THREE.MeshStandardMaterial({ color: 0xcfc6b2, roughness: 0.4, metalness: 0.05 });
  const plateHi = new THREE.MeshStandardMaterial({ color: 0xcfc6b2, roughness: 0.4, emissive: 0xf1c40f, emissiveIntensity: 0.35 });
  const flowTex = (() => { const c = document.createElement('canvas'); c.width = 16; c.height = 64; const g = c.getContext('2d'); for (let i = 0; i < 64; i++) { g.fillStyle = `rgba(120,220,255,${0.4 + 0.6 * Math.abs(Math.sin(i / 64 * Math.PI * 4))})`; g.fillRect(0, i, 16, 1); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  const waterM = new THREE.MeshStandardMaterial({ color: 0x0a3a5a, emissive: 0x66d4ff, emissiveMap: flowTex, emissiveIntensity: 2.2, transparent: true, opacity: 0.95 });

  // ---------- البحرة (المصدر) ----------
  const srcPos = tc(0, 1).add(new THREE.Vector3(-7.5, 0, 0));
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 1.4, 8), new THREE.MeshStandardMaterial({ color: 0xbdb3a0, roughness: 0.5 }));
  basin.position.copy(srcPos).setY(0.7); root.add(basin);
  const basinW = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 0.2, 24), new THREE.MeshStandardMaterial({ color: 0x1b6fa8, emissive: 0x2a9fe0, emissiveIntensity: 0.8, roughness: 0.1 }));
  basinW.position.copy(srcPos).setY(1.35); root.add(basinW);
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 3, 8), waterM); jet.position.copy(srcPos).setY(2.6); root.add(jet);
  const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 4, 12), bronze); feed.rotation.z = Math.PI / 2; feed.position.copy(srcPos).add(new THREE.Vector3(5, 1, 0)); root.add(feed);
  // أنبوب الخروج نحو الساعة
  const outPts = [tc(6, 2).add(new THREE.Vector3(3.5, 1, 0)), new THREE.Vector3(54, 1, 5.5), new THREE.Vector3(54, 1, -2), new THREE.Vector3(56.6, 2, -2)];
  const outCurve = new THREE.CatmullRomCurve3(outPts, false, 'catmullrom', 0.05);
  root.add(new THREE.Mesh(new THREE.TubeGeometry(outCurve, 40, 0.55, 10), bronze));
  const outWater = new THREE.Mesh(new THREE.TubeGeometry(outCurve, 40, 0.32, 8), waterM); outWater.visible = false; root.add(outWater);

  // ---------- البلاطات والأنابيب ----------
  let grid = [], tiles = [];
  function buildPipe(m) {
    const g = new THREE.Group();
    const outs = DIRS.filter(([b]) => m & b);
    outs.forEach(([b, dx, dz]) => {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, CS / 2, 12), bronze);
      arm.rotation.set(dz ? Math.PI / 2 : 0, 0, dx ? Math.PI / 2 : 0);
      arm.position.set(dx * CS / 4, 1, dz * CS / 4); arm.castShadow = true; g.add(arm);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.12, 6, 16), bronzeD);
      ring.position.set(dx * CS * 0.46, 1, dz * CS * 0.46); ring.rotation.set(0, dx ? Math.PI / 2 : 0, 0); g.add(ring);
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, CS / 2 + 0.02, 8), waterM);
      w.rotation.copy(arm.rotation); w.position.copy(arm.position); w.visible = false; w.userData.water = true; g.add(w);
    });
    if (outs.length === 1) {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.1, 1.4, 16), bronzeD); bowl.position.y = 0.9; g.add(bowl);
      const bw = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.1, 16), waterM); bw.position.y = 1.55; bw.visible = false; bw.userData.water = true; g.add(bw);
    } else {
      const knot = new THREE.Mesh(new THREE.SphereGeometry(outs.length === 3 ? 1 : 0.75, 16, 12), outs.length === 3 ? new THREE.MeshStandardMaterial({ color: 0xe0b04a, metalness: 1, roughness: 0.25 }) : bronze);
      knot.position.y = 1; g.add(knot);
    }
    return g;
  }
  const plateGeo = new THREE.BoxGeometry(CS - 0.4, 0.4, CS - 0.4);
  function scramble() {
    tiles.forEach(t => root.remove(t.plate));
    grid = []; tiles = [];
    let k = 0;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      let m = SOLUTION[x + ',' + y] != null ? SOLUTION[x + ',' + y] : FILL[k++ % FILL.length];
      const n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) m = rot(m);
      grid.push(m);
      const plate = new THREE.Mesh(plateGeo, plateM); plate.position.copy(tc(x, y)).setY(0.25); plate.receiveShadow = true;
      plate.userData.idx = y * COLS + x;
      const pipe = buildPipe(m); plate.add(pipe); pipe.position.y = -0.25;
      const lbl = new CSS2DObject(h('div', { class: 'frac' })); lbl.position.set(0, 3.2, 0); plate.add(lbl);
      root.add(plate);
      tiles.push({ plate, pipe, lbl, spin: 0 });
    }
    S.flood = 0; S.state = 'play'; S.ok = 0; S.cine = 0; S.balls.forEach(b => root.remove(b)); S.balls = [];
    U3.doors.forEach(d => d.material.emissiveIntensity = 0); U3.lamps.forEach(l => l.material.emissiveIntensity = 0);
    retry.classList.add('hidden');
  }
  const at = (x, y) => grid[y * COLS + x];

  function compute() {
    const wet = new Map(), leaks = []; let clock = 0; const seen = new Set();
    function visit(x, y, from, f) {
      const m = at(x, y), key = x + ',' + y;
      if (!(m & from)) { leaks.push([x, y, from, f]); return; }
      if (seen.has(key)) { wet.set(key, (wet.get(key) || 0) + f); return; }
      seen.add(key); wet.set(key, f);
      const outs = DIRS.filter(([b]) => (m & b) && b !== from);
      if (!outs.length) return;
      const part = f / outs.length;
      outs.forEach(([b, dx, dy, opp]) => {
        const nx = x + dx, ny = y + dy;
        if (x === OUT.x && y === OUT.y && b === R) { clock += part; return; }
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) { leaks.push([x, y, b, part]); return; }
        visit(nx, ny, opp, part);
      });
    }
    visit(SRC.x, SRC.y, L, 1);
    return { wet, leaks, clock, leak: leaks.reduce((s, l) => s + l[3], 0) };
  }

  // رذاذ التسريب
  const NP = 300, spG = new THREE.BufferGeometry(), spP = new Float32Array(NP * 3), spV = [], spL = new Float32Array(NP);
  for (let i = 0; i < NP; i++) spV.push(new THREE.Vector3());
  spG.setAttribute('position', new THREE.BufferAttribute(spP, 3));
  const spray = new THREE.Points(spG, new THREE.PointsMaterial({ color: 0x8fdcff, size: 0.45, transparent: true, opacity: 0.85 }));
  spray.frustumCulled = false; root.add(spray); let spi = 0;

  // الفيضان
  const floodM = new THREE.MeshStandardMaterial({ color: 0x1a6fb0, transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.2, emissive: 0x0a3050, emissiveIntensity: 0.6 });
  const flood = new THREE.Mesh(new THREE.PlaneGeometry(122, 58, 40, 20), floodM); flood.rotation.x = -Math.PI / 2; root.add(flood);

  // ---------- الواجهة ----------
  const retry = h('button', { class: 'cta hidden', onclick: () => scramble() }, '↺ حاول من جديد');
  const ui = h('div', { class: 'hud ume-hud' },
    h('div', { class: 'hud-top' },
      h('div', { class: 'meter' }, h('div', { class: 'meter-lbl' }, 'ماء الساعة'), h('div', { class: 'meter-big', id: 'clk' }, '0'), h('div', { class: 'meter-sub' }, 'المطلوب ¼')),
      h('div', { class: 'hud-mid' }, h('div', { class: 'prog flood' }, h('i', { id: 'fl' })), h('div', { class: 'prog-lbl' }, '🌊 ارتفاع الماء في الصحن'))),
    h('div', { class: 'goal-chip' }, '👆 اضغط الأنابيب لتدويرها · كل تفرّع يقسم الماء نصفين · التسريب يسرّع الفيضان'),
    h('div', { class: 'banner hidden', id: 'banner' }),
    h('div', { class: 'center-start', id: 'startBox' },
      h('div', { class: 'brief' },
        h('h2', {}, 'ساعة باب جيرون'),
        h('p', {}, 'قبل 800 سنة بنى محمد الساعاتي عند باب جيرون ساعة مائية عجيبة: الماء يرفع عوّامة، فيُسقط صقران نحاسيان كرة في كأس مع كل ساعة.'),
        h('p', {}, 'نقش على الجدار: «حين تدق الساعة بميزانها الصحيح، يُفتح سر مئذنة عيسى». لكن System Zero خلط أنابيب الصحن، والبحرة بدأت تفيض.'),
        h('button', { class: 'cta', id: 'goBtn' }, '▶ ابدأ'))),
    h('div', { class: 'bottom-center' }, retry));
  hud.append(ui);
  const $ = id => ui.querySelector('#' + id);

  const S = { state: 'brief', flood: 0, ok: 0, cine: 0, balls: [], flow: null, noria: false };
  scramble(); S.state = 'brief';

  $('goBtn').addEventListener('click', () => { $('startBox').classList.add('hidden'); S.state = 'play'; S.flood = 0; setMusic('tense'); sfx('click'); });

  const onDown = e => {
    if (S.state !== 'play') return;
    const hit = E.pick(e, tiles.map(t => t.plate), true);
    if (!hit) return;
    let o = hit.object; while (o && o.userData.idx == null) o = o.parent;
    if (!o) return;
    const i = o.userData.idx, t = tiles[i];
    grid[i] = rot(grid[i]);
    t.plate.remove(t.pipe); t.pipe = buildPipe(grid[i]); t.pipe.position.y = -0.25; t.plate.add(t.pipe);
    t.spin = Math.PI / 2; t.pipe.rotation.y = t.spin;
    sfx('click', 0.5, 0.9 + Math.random() * 0.3);
  };
  E.dom.addEventListener('pointerdown', onDown);

  function banner(t, kind) { const b = $('banner'); b.textContent = t; b.className = 'banner ' + (kind || ''); }

  function step(dt, t) {
    flowTex.offset.y -= dt * 1.5;
    tiles.forEach(tl => { if (tl.spin > 0.001) { tl.spin *= Math.max(0, 1 - dt * 14); tl.pipe.rotation.y = tl.spin; } });
    jet.scale.y = 1 + Math.sin(t * 8) * 0.1;
    const F = S.flow = compute();
    // إظهار الماء
    tiles.forEach((tl, i) => {
      const x = i % COLS, y = Math.floor(i / COLS), f = F.wet.get(x + ',' + y) || 0;
      tl.pipe.children.forEach(c => { if (c.userData.water) { c.visible = f > 0; c.scale.set(0.4 + f * 0.8, 1, 0.4 + f * 0.8); } });
      tl.lbl.element.textContent = f > 0 && f < 1 ? frac(f) : '';
      tl.plate.material = S.noria && [7, 11, 13, 14].includes(grid[i]) ? plateHi : plateM;
    });
    outWater.visible = F.clock > 0;
    const c = $('clk'); c.textContent = F.clock ? frac(F.clock) : '0';
    c.className = 'meter-big ' + (F.clock === 0.25 ? 'ok' : F.clock > 0.25 ? 'bad' : '');
    // رذاذ
    F.leaks.forEach(([x, y, b, f]) => {
      const d = DIRS.find(q => q[0] === b), p = tc(x, y).add(new THREE.Vector3(d[1] * CS / 2, 1.2, d[2] * CS / 2));
      for (let k = 0; k < 2 + f * 6; k++) { const i = spi++ % NP; spL[i] = 1; spP[i * 3] = p.x; spP[i * 3 + 1] = p.y; spP[i * 3 + 2] = p.z; spV[i].set(d[1] * 4 + (Math.random() - 0.5) * 3, 3 + Math.random() * 3, d[2] * 4 + (Math.random() - 0.5) * 3); }
    });
    for (let i = 0; i < NP; i++) { if (spL[i] <= 0) { spP[i * 3 + 1] = -99; continue; } spL[i] -= dt * 1.2; spV[i].y -= 14 * dt; spP[i * 3] += spV[i].x * dt; spP[i * 3 + 1] = Math.max(0.1, spP[i * 3 + 1] + spV[i].y * dt); spP[i * 3 + 2] += spV[i].z * dt; }
    spG.attributes.position.needsUpdate = true;
    // الفيضان
    if (S.state === 'play') {
      S.flood += dt * (1 + F.leak * 2.2) / FLOOD_T;
      if (F.clock === 0.25) { S.ok += dt; if (S.ok > 1) { S.state = 'cine'; S.cine = 0; setMusic('calm'); sfx('ok'); banner('الميزان صحيح! الساعة تدق...', 'good'); } } else S.ok = 0;
      if (S.flood >= 1) { S.state = 'lost'; sfx('err'); setMusic('calm'); banner('غرق الصحن! التسريب سرّع الفيضان', 'bad'); retry.classList.remove('hidden'); }
    }
    if (S.state === 'cine') {
      S.cine += dt; S.flood = Math.max(0, S.flood - dt * 0.25);
      const n = Math.min(12, Math.floor((S.cine - 0.5) / 0.35) + 1);
      while (S.balls.length < n && S.cine > 0.5) {
        const i = S.balls.length; U3.doors[i].material.emissiveIntensity = 2.5; U3.lamps[i].material.emissiveIntensity = 3;
        const f = U3.falcons[i % 2]; const wp = new THREE.Vector3(); f.getWorldPosition(wp); root.worldToLocal(wp);
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.2 }));
        ball.position.copy(wp); ball.userData.v = 0; root.add(ball); S.balls.push(ball);
        sfx('drop', 0.7, 1 + (i % 2) * 0.2);
      }
      S.balls.forEach(b => { b.userData.v += 30 * dt; b.position.y = Math.max(1.6, b.position.y - b.userData.v * dt); });
      W.setLit('umayyad', Math.min(1, 0.12 + S.cine * 0.15));
      if (S.cine > 5) { U3.beam.material.opacity = Math.min(0.55, (S.cine - 5) * 0.4); banner('مئذنة عيسى تضيء!', 'good'); }
      if (S.cine > 4.5 && !S.cam) { S.cam = true; E.camTo([30, 30, 60], [66, 70, -92], 3).then(() => E.camTo([90, 60, 30], [120, 200, -720], 3)); }
      if (S.cine > 10.5 && !S.done) {
        S.done = true; S.state = 'won';
        complete(1 + (S.flood < 0.6 ? 1 : 0) + (F.leak <= 0.5 ? 1 : 0), 'دقّت الساعة اثنتي عشرة دقة، وانطلق من مئذنة عيسى عمود نور نحو السماء. تحت المئذنة لوحة نحاسية: «النواة صعدت إلى الجبل». الهدف التالي: قاسيون.');
      }
    }
    const fy = S.flood * 3.2; flood.position.y = fy; flood.visible = fy > 0.05;
    const pa = flood.geometry.attributes.position; for (let i = 0; i < pa.count; i++) pa.setZ(i, Math.sin(t * 2 + pa.getX(i) * 0.3) * 0.08 + Math.cos(t * 1.7 + pa.getY(i) * 0.4) * 0.08); pa.needsUpdate = true;
    $('fl').style.width = Math.min(100, S.flood * 100) + '%';
    $('fl').classList.toggle('hot', S.flood > 0.7);
  }
  E.on(step);
  window.__mission = { solve() { for (const k in SOLUTION) { const [x, y] = k.split(',').map(Number); const i = y * COLS + x; grid[i] = SOLUTION[k]; const t = tiles[i]; t.plate.remove(t.pipe); t.pipe = buildPipe(grid[i]); t.pipe.position.y = -0.25; t.plate.add(t.pipe); } }, S: () => S };
  const portrait = innerWidth < innerHeight;
  E.camTo(portrait ? [2, 80, -16] : [6, 62, 34], portrait ? [2, 0, -57] : [8, 0, -62], 2.5);

  return {
    onReward(id) {
      if (id === 'noria') { S.noria = true; return { ok: true, text: 'المخطط يضيء نقاط التفرّع بالذهبي: كل تفرّع يقسم الماء نصفين، فكم تفرّعاً تحتاج لتصل إلى الربع؟' }; }
      if (id === 'circkey') return { ok: false, text: 'المفتاح يبحث عن أسلاك وتيار، وهنا لا يوجد إلا الماء.' };
      return null;
    },
    stop() {
      E.off(step); E.dom.removeEventListener('pointerdown', onDown);
      tiles.forEach(t => t.lbl.element.remove());
      G.remove(root); U3.beam.material.opacity = 0; U3.bride.visible = true; setMusic('calm');
    }
  };
}
