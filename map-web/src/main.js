import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { GOV, RES, ROUTES, SKILL } from './data.js';
import { icon } from './icons.js';
import { initAudio, sfx, setMusic, holdMusic, CALM } from './audio.js';
import * as CLOUD from './cloud.js';
import { initGovMusic, loadSong, libOf, nextGovs, playLiberation, holdLiberation, onGesture, ROUTE } from './govmusic.js';
import { initAmbience, ambFile, hushAmbience } from './ambience.js';
import { initFilm, loadFilm, playFilm, canPlay, filmOpen, primeFilm } from './film.js';
import { startNet, replan } from './netload.js';
import './style.css';
import { initPWA } from './pwa.js';
import { createDirector } from './director.js';
import { initGames, loadRegistry, gameFor, gamesOf, worldOf, openGame, openWorld } from './games.js';
import { createIsland } from './island.js';
import { rewardSVG, govBackdrop } from './rewardArt.js';
import { TEAM, notify as teamNotify, initTeam, openLobby, leave as leaveTeam, setAt, sendDone, sendFinished, playersAt, elapsed, fmt, saved as teamSaved, urlRoom } from './team.js';
const DIRECTOR = location.hash === '#director';
// أزرار المطوّر (+5 خامات، أنهِ المحافظة، هجوم زيرو، أضِئ كل شيء) والخامات بالشريط: بس بخريطة المدير أو مع ?dev
const DEV = DIRECTOR || /[?&]dev\b/.test(location.search);
if (DEV) document.body.classList.add('dev');
// جودة تلقائية حسب قوة الجهاز (public/radaa-perf.js يُحمَّل قبل كل شيء)
const PERF = window.RADAA_PERF || { tier: 3, lite: false, bloom: true, fps: 60, particles: 1 };
addEventListener('hashchange', () => location.reload());
initPWA();

// ───────────────────────── أدوات عامة ─────────────────────────
const $ = (s) => document.querySelector(s);
const LON0 = 38.6, LAT0 = 34.85, K = 3.0, COSL = Math.cos((LAT0 * Math.PI) / 180);
const proj = (lon, lat) => [(lon - LON0) * COSL * K, -(lat - LAT0) * K]; // → [x, z]
const DEPTH = 0.22, TOP = DEPTH + 0.002;
const clock = new THREE.Clock();
let now = 0;
const tweens = [];
function tween(dur, fn, done, ease = easeInOut) {
  const t = { t0: now, dur, fn, done, ease }; tweens.push(t); return t;
}
function easeInOut(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
function easeOut(x) { return 1 - Math.pow(1 - x, 3); }
const wait = (s) => new Promise((r) => tween(s, () => {}, r));
const rand = (a, b) => a + Math.random() * (b - a);

// ───────────────────────── الحالة والحفظ ─────────────────────────
const SAVE = 'radaa.map.v1';
let S;
function freshState() {
  const s = { prov: {}, routes: {}, res: {}, sparks: 0, tools: [], seen: false };
  for (const k in GOV) s.prov[k] = { st: 0, m: [], hacked: false };
  s.prov['SYR-ID'].st = 1;
  return s;
}
const SOLO = 'radaa.map.solo';
// فوز محفوظ بعالم المحافظة نفسه (لو ما وصل radaa:done للخريطة، مثلاً لعبها من رابط العالم مباشرة): منقراه ومندخله بـ ex
const WORLD_SAVES = { 'SYR-DI': { key: 'chamjam.damascus.v3', ids: ['umayyad', 'gates', 'tunnels'] } };
function reconcileWorlds() {
  for (const iso in WORLD_SAVES) {
    try {
      const w = WORLD_SAVES[iso], v = JSON.parse(localStorage.getItem(w.key) || 'null'), pv = S.prov[iso];
      if (!v || !pv || !Array.isArray(v.done)) continue;
      w.ids.forEach((id, i) => { if (!v.done.includes(id)) return; const st = Math.max(1, Math.min(3, +(v.stars && v.stars[id]) || 3)); if (i < pv.m.length) pv.m[i] = Math.max(pv.m[i], st); else { pv.ex = pv.ex || {}; pv.ex[i] = Math.max(pv.ex[i] || 0, st); } });
    } catch (e) {}
  }
}
function drainEx(pv) { if (!pv || !pv.ex) return 0; let n = 0; while (pv.ex[pv.m.length] !== undefined) { pv.m.push(pv.ex[pv.m.length]); n++; } for (const i in pv.ex) if (+i < pv.m.length) { pv.m[i] = Math.max(pv.m[i], pv.ex[i]); delete pv.ex[i]; } return n; }
const OLD_TOOLS = new Set(['ترس إيبلا النحاسي', 'خلية الزيتون الشمسية', 'شريحة الملاحة', 'الترس الذهبي', 'ملفّ النحاس الحلبي', 'شريحة الأزقّة', 'ناظم سرعة الناعورة', 'مفتاح التوزيع المائي', 'ذاكرة روبوت أفاميا', 'مفتاح الدارة', 'بوصلة القوافل', 'فانوس الحميدية', 'خريطة الأبواب السبعة', 'شظية نواة الصفر']);
function load() {
  // اللعب الجماعي بيكتب حالته على نفس المفتاح (العوالم بتقراه)؛ الحفظ الفردي محفوظ جانباً ويرجع مع كل فتح للصفحة
  const solo = localStorage.getItem(SOLO);
  if (solo !== null) { if (solo) localStorage.setItem(SAVE, solo); else localStorage.removeItem(SAVE); localStorage.removeItem(SOLO); }
  try { S = JSON.parse(localStorage.getItem(SAVE)); } catch (e) { S = null; } if (!S || !S.prov) S = freshState();
  // تقليص الألعاب (خطة المسابقة): حلب شالت «روبوت القلعة» (كانت الأولى)، دمشق شالت «ساعة الأموي» وصارت قمة قاسيون آخر مهمة
  if (!S.cut1) { S.cut1 = 1; const remap = (k, keep) => { const pv = S.prov[k]; if (!pv) return; const out = []; for (const i of keep) { if (pv.m[i] === undefined) break; out.push(pv.m[i]); } pv.m = out; };
    remap('SYR-HL', [1, 2, 3]); remap('SYR-DI', [0, 2, 4, 3]);
    S.tools = (S.tools || []).filter((t) => !OLD_TOOLS.has(t.n)); }
  // الغاء تلغراف الحجاز (طلب المستخدم 20:50): دمشق = أنفاق، أبواب، قاسيون
  if (!S.cut2) { S.cut2 = 1; const pv = S.prov['SYR-DI']; if (pv && pv.m.length) pv.m = pv.m.slice(1); S.tools = (S.tools || []).filter((t) => t.n !== 'مفتاح التلغراف'); }
  S.tools = (S.tools || []).map((t) => (t.n === 'بت التحقق الذهبي' || t.n === 'مقصّ الجدار الناري') ? { ...t, n: 'قطعة بردى الذهبية' } : t);
  // دمشق (21/12 03:42): انضافت «لوحة بردى المزيّفة» قبل قاسيون، فقاسيون صارت رقم 3
  // 21/12 10:48 (المستخدم): انشالت قمة قاسيون وصار الترتيب بردى ← الأبواب ← الأنفاق. منصفّر تقدّم دمشق وreconcileWorlds بيرجّعه من حفظ دمشق نفسه
  // 21/12 10:50 (المستخدم): انشالت «الإنقاذ بالخيط» من حلب (صارت 3 مهام)؛ المهمة التالتة لو كانت منجزة بتنحط بـ ex فبتتحرر حلب عبر drainEx
  if (!S.cut5) { S.cut5 = 1; const pv = S.prov['SYR-HL']; if (pv) { pv.ex = pv.ex || {}; delete pv.ex[3]; if (pv.m.length > 3) pv.m.length = 3; if (pv.st !== 2 && pv.m.length === 3) { pv.ex[2] = pv.m[2]; pv.m.length = 2; } } S.tools = (S.tools || []).filter((t) => t.n !== 'بكرة الخيط الذكي' && t.n !== 'نواة زيرو المطفأة'); }
  if (!S.cut4) { S.cut4 = 1; S.cut3 = 1; const pv = S.prov['SYR-DI']; if (pv && pv.st !== 2) { pv.m = []; pv.ex = {}; } else if (pv) { pv.m = pv.m.slice(0, 3); while (pv.m.length < 3) pv.m.push(3); pv.ex = {}; } }
  if (!S.cut3) { S.cut3 = 1; const pv = S.prov['SYR-DI']; if (pv) { pv.ex = pv.ex || {}; if (pv.ex[2] !== undefined) { pv.ex[3] = pv.ex[2]; delete pv.ex[2]; } if (pv.m.length >= 3) { pv.ex[3] = Math.max(pv.ex[3] || 0, pv.m[2]); pv.m.length = 2; } } }
  // عدد مهام المحافظات يتغيّر مع تطوير الألعاب: نقصّ الزائد من الحفظ القديم
  // فوز مسجّل من عالم المحافظة بغير الترتيب (ex): بندخله بالترتيب
  reconcileWorlds();
  for (const k in S.prov) drainEx(S.prov[k]);
  for (const k in GOV) { const pv = S.prov[k] || (S.prov[k] = { st: 0, m: [], hacked: false }); if (pv.m.length > GOV[k].missions.length) pv.m.length = GOV[k].missions.length; pv.hacked = false; if (!GOV[k].main) { pv.st = 0; pv.m = []; } }
}
function save() { localStorage.setItem(SAVE, JSON.stringify(S)); replan(); if (!TEAM.on) CLOUD.later(); }
// شو بينزل بالخلفية وبأي ترتيب (netload.js): العالم الحالي واللعبة الجاية، بعدين أغنيتها وجوّها، بعدين المحافظة يلي بعدها
function netPlan({ page, voice, add }) {
  const song = (k) => k && add({ key: k, run: () => loadSong(k, true) }), film = (k) => !TEAM.on && add({ key: 'film:' + k, run: () => loadFilm(k, true) }), games = (iso) => gamesOf(iso).map((g) => g.path.split('#')[0]);
  const [cur, nxt] = nextGovs(ROUTE.find((k) => S.prov[k] && S.prov[k].st !== 2) || 'SYR-DI'), n = (S.prov[cur] && S.prov[cur].m.length) || 0, g = games(cur);
  page(worldOf(cur)); if (g[n]) page(g[n]); song(cur); if (g[n]) voice(g[n]); add(ambFile(cur)); add(CALM);
  g.slice(n + 1).forEach((x) => { page(x); voice(x); }); if (g.length - n <= 1) { film(cur); song(libOf(cur)); } add('assets/audio/sfx/zag.mp3'); add('assets/audio/sfx/crowd.mp3'); add(ambFile('map'));
  if (nxt) { page(worldOf(nxt)); const h = games(nxt); if (h[0]) page(h[0]); song(nxt); if (h[0]) voice(h[0]); add(ambFile(nxt)); }
  g.forEach(page); song(libOf(cur));
}
load();

// ───────────────────────── المشهد ─────────────────────────
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !PERF.lite, powerPreference: PERF.lite ? 'default' : 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020309);
scene.fog = new THREE.FogExp2(0x020309, 0.022);
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 200);
camera.position.set(0, 30, 22);

const labelRenderer = new CSS2DRenderer({ element: $('#labels') });
labelRenderer.setSize(innerWidth, innerHeight);

scene.add(new THREE.HemisphereLight(0x8fa8ff, 0x1a0f08, 0.9));
const sun = new THREE.DirectionalLight(0xffe2b8, 2.2); sun.position.set(-6, 12, 8); scene.add(sun);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.7, 0.5, 0.6);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// تحكّم الكاميرا: إصبع واحد للسحب، إصبعان للتقريب والتدوير
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
controls.screenSpacePanning = false;
controls.minDistance = 6; controls.maxDistance = 36;
controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.05;
controls.minAzimuthAngle = -0.7; controls.maxAzimuthAngle = 0.7;
controls.target.set(0, 0, 0.5);
controls.enabled = false;

// ───────────────────────── الأرضية الرقمية ─────────────────────────
const groundMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uLit: { value: 0 } },
  vertexShader: `varying vec2 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform float uTime; uniform float uLit; varying vec2 vP;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
    void main(){
      vec2 g=abs(fract(vP*1.0)-.5); float line=smoothstep(.48,.5,max(g.x,g.y));
      vec2 g2=abs(fract(vP*.25)-.5); float line2=smoothstep(.485,.5,max(g2.x,g2.y));
      float d=length(vP*vec2(.8,1.));
      float fade=exp(-d*.09);
      vec3 base=vec3(.008,.010,.022);
      vec3 grid=mix(vec3(.25,.06,.35),vec3(.05,.35,.3),uLit)*(line*.10+line2*.25);
      float scan=smoothstep(.0,.02,abs(fract(vP.y*.08-uTime*.05)-.5)-.48)*.03;
      float blink=0.;
      vec3 c=base+grid*fade+vec3(.4,.05,.5)*scan*fade*(1.-uLit)+vec3(.5,.1,.6)*blink*fade*(1.-uLit);
      gl_FragColor=vec4(c,1.);
    }`,
});
const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), groundMat);
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; scene.add(ground);

// ───────────────────────── مادة المحافظة ─────────────────────────
const provVS = `varying vec3 vW; varying vec3 vN;
  void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`;
const provFS = `
  uniform float uTime,uFrom,uTo,uMix,uR,uHover,uHack,uAvail,uSeed,uDim; uniform vec2 uCenter,uCity;
  varying vec3 vW; varying vec3 vN;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<${PERF.lite ? 2 : 4};i++){v+=a*n(p);p*=2.1;a*=.5;}return v;}
  float hexl(vec2 p){ p*=2.2; vec2 r=vec2(1.,1.732); vec2 hh=r*.5; vec2 a=mod(p,r)-hh; vec2 b=mod(p-hh,r)-hh; vec2 g=dot(a,a)<dot(b,b)?a:b; vec2 q=abs(g); float e=max(q.x*.866+q.y*.5,q.y); return smoothstep(.40,.47,e); }
  vec3 st(float s, vec2 p){
    if(s<.5){
      vec3 c=vec3(.006,.006,.010)+vec3(.018,.006,.03)*fbm(p*.7+uTime*.05);
      float gl=step(.965,n(vec2(floor(p.y*5.+uSeed),floor(uTime*7.))));
      c+=vec3(.45,.08,.75)*hexl(p+vec2(uTime*.02,0.))*(.012+.25*gl);
      float dead=step(.985,h(floor(p*12.)));
      c+=vec3(.25,.05,.35)*dead*step(.7,h(floor(p*12.)+floor(uTime*2.)))*.4;
      c+=vec3(1.,.75,.2)*uAvail*(.10+.10*sin(uTime*3.+length(p-uCity)*2.))*smoothstep(4.,0.,length(p-uCity));
      return c;
    } else if(s<1.5){
      float d=length(p-uCity);
      vec3 c=vec3(.16,.008,.025)+vec3(.12,.0,.02)*fbm(p*1.3);
      float beat=pow(max(sin(uTime*5.),0.),10.)+.6*pow(max(sin(uTime*5.-1.1),0.),10.);
      c+=vec3(1.,.08,.14)*pow(max(sin(d*3.2-uTime*3.5),0.),14.)*.9*exp(-d*.25);
      c+=vec3(.5,.02,.06)*beat*exp(-d*.6);
      c+=vec3(.9,.1,.15)*hexl(p)*.06;
      return c;
    } else {
      float f=fbm(p*1.6+uSeed);
      vec3 c=mix(vec3(.012,.07,.03),vec3(.06,.24,.08),f);
      c=mix(c,vec3(.26,.22,.08),smoothstep(.62,.8,fbm(p*3.1+7.))*.5);
      vec2 cell=floor(p*9.); float v=step(.965,h(cell+uSeed));
      float tw=.7+.3*sin(uTime*2.+h(cell)*40.);
      vec2 fc=fract(p*9.)-.5; float dotv=smoothstep(.18,.0,length(fc));
      c+=vec3(1.6,1.1,.45)*v*dotv*tw*1.4;
      float d=length(p-uCity); c+=vec3(.9,.8,.4)*exp(-d*2.2)*.25;
      return c;
    }
  }
  void main(){
    vec2 p=vW.xz;
    float d=length(p-uCenter); float edge=uMix*uR;
    float s=d<edge?uTo:uFrom;
    vec3 c=st(s,p);
    float top=step(.5,vN.y);
    if(top<.5){ if(s<.5) c=vec3(.008,.007,.014)+vec3(.04,.01,.07)*n(p*3.+uTime*.2); c*= .35+ .9*smoothstep(0.,${DEPTH.toFixed(3)},vW.y); c+= (s>1.5?vec3(.1,.9,.4):s>.5?vec3(1.,.1,.1):vec3(.25,.05,.4))*.10*smoothstep(.1,${DEPTH.toFixed(3)},vW.y); }
    if(uMix>0.001&&uMix<.999){ float ring=exp(-abs(d-edge)*7.); vec3 rc=uTo>1.5?vec3(.6,2.4,1.2):uTo>.5?vec3(2.5,.3,.35):vec3(1.6,.3,2.4); c+=rc*ring; }
    c+=vec3(.08,.08,.12)*uHover;
    if(uHack>0.){ float fl=step(.5,fract(uTime*6.+floor(p.y*4.)*.37)); c=mix(c,vec3(1.,.35,.0)*(.25+.6*fl),.45*uHack); }
    c*=1.-uDim;
    gl_FragColor=vec4(c,1.);
  }`;

// ───────────────────────── تحميل الخريطة ─────────────────────────
// إدلب لغرب مدينتها وحلب لشرقها: كان اسم إدلب فوق حلقة حلب واسمها (بالتكبير العادي)
const LABEL_OFF = { 'SYR-ID': [-0.5, 0.3], 'SYR-HL': [1.8, -0.4], 'SYR-HM': [0.2, 0.3], 'SYR-TA': [-0.6, 0.05], 'SYR-LA': [-0.5, -0.15], 'SYR-DI': [0, 0], 'SYR-RD': [0.7, -0.1], 'SYR-QU': [-0.35, 0], 'SYR-DR': [-0.25, 0.25], 'SYR-SU': [0.35, 0.05], 'SYR-HI': [0.3, 0.75] };
const P = {}; // iso → {group, mesh, mat, border, label, city, landmark, ...}
const provMeshes = [];
const mapRoot = new THREE.Group(); scene.add(mapRoot);
const polys = []; // للحبيبات: [iso, rings[]]

function pip(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

async function buildMap() {
  const gj = await (await fetch('assets/maps/syria_adm1_governorates.geojson')).json();
  for (const f of gj.features) {
    const iso = f.properties.shapeISO; const g = GOV[iso]; if (!g) continue;
    const polysCoords = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    const shapes = []; const outlines = []; const rings2d = [];
    for (const poly of polysCoords) {
      const outer = poly[0].map(([lo, la]) => proj(lo, la));
      rings2d.push(outer);
      const sh = new THREE.Shape(outer.map(([x, z]) => new THREE.Vector2(x, -z)));
      for (let i = 1; i < poly.length; i++) sh.holes.push(new THREE.Path(poly[i].map(([lo, la]) => { const [x, z] = proj(lo, la); return new THREE.Vector2(x, -z); })));
      shapes.push(sh); outlines.push(outer);
    }
    polys.push([iso, rings2d]);
    const geo = new THREE.ExtrudeGeometry(shapes, { depth: DEPTH, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const [cx, cz] = proj(...g.city);
    const mat = new THREE.ShaderMaterial({
      vertexShader: provVS, fragmentShader: provFS,
      uniforms: {
        uTime: { value: 0 }, uFrom: { value: 0 }, uTo: { value: 0 }, uMix: { value: 1 }, uR: { value: 10 },
        uCenter: { value: new THREE.Vector2(cx, cz) }, uCity: { value: new THREE.Vector2(cx, cz) },
        uHover: { value: 0 }, uHack: { value: 0 }, uAvail: { value: 0 }, uSeed: { value: Math.random() * 50 }, uDim: { value: 0 },
      },
    });
    const group = new THREE.Group(); mapRoot.add(group);
    const mesh = new THREE.Mesh(geo, mat); mesh.userData.iso = iso; group.add(mesh); provMeshes.push(mesh);
    // حدود متوهجة
    const borders = outlines.map((ol) => {
      const pos = []; for (const [x, z] of ol) pos.push(x, TOP + 0.004, z);
      const lg = new LineGeometry(); lg.setPositions(pos);
      const lm = new LineMaterial({ color: 0x5b2a86, linewidth: 1.6, transparent: true, opacity: 0.9 });
      lm.resolution.set(innerWidth, innerHeight);
      const l = new Line2(lg, lm); group.add(l); return l;
    });
    // عقدة المدينة
    const node = new THREE.Group(); node.position.set(cx, TOP, cz); group.add(node);
    const ringM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 40), ringM); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01; node.add(ring);
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.09, 24), new THREE.MeshBasicMaterial({ color: 0xffffff })); core.rotation.x = -Math.PI / 2; core.position.y = 0.012; node.add(core);
    const pick = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), new THREE.MeshBasicMaterial({ visible: false })); pick.userData.node = iso; node.add(pick);
    // تسمية
    const wrap = document.createElement('div'); const el = document.createElement('div'); wrap.appendChild(el);
    el.className = 'plabel dark' + (g.main ? ' main' : '');
    el.innerHTML = `<span class="st"></span><span>${g.name}</span>`;
    const label = new CSS2DObject(wrap); const lo = LABEL_OFF[iso] || [0, 0]; label.position.set(cx + lo[0], TOP + 0.05, cz + lo[1]); group.add(label);
    P[iso] = { iso, g, group, mesh, mat, borders, node, ring, core, pick, el, label, cx, cz, landmark: new THREE.Group(), pillar: null, bubble: null, nextProd: 0 };
    P[iso].landmark.position.set(0, TOP, 0); group.add(P[iso].landmark);
    // نصف قطر الانتقال
    const bb = new THREE.Box3().setFromObject(mesh); P[iso].bb = bb;
  }
}

// ───────────────────────── المعالم ثلاثية الأبعاد ─────────────────────────
const loader = new GLTFLoader();
const glbCache = {};
function loadGLB(path) {
  if (!glbCache[path]) glbCache[path] = new Promise((res) => loader.load('assets/models/' + path.replace(/\.glb$/, '.gltf.json'), (g) => res(g.scene), undefined, () => res(null)));
  return glbCache[path].then((s) => (s ? s.clone(true) : null));
}
function fitHeight(obj, h) {
  const b = new THREE.Box3().setFromObject(obj); const sz = b.getSize(new THREE.Vector3());
  const s = h / Math.max(sz.y, 0.0001); obj.scale.multiplyScalar(s);
  const b2 = new THREE.Box3().setFromObject(obj); const c = b2.getCenter(new THREE.Vector3());
  obj.position.x -= c.x; obj.position.z -= c.z; obj.position.y -= b2.min.y;
  const w = new THREE.Group(); w.add(obj); return w;
}
async function citadel() {
  const g = new THREE.Group();
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 0.22, 28), new THREE.MeshStandardMaterial({ color: 0x9c8661, roughness: 1 }));
  mound.position.y = 0.11; g.add(mound);
  const parts = [['castle/tower-square-base.glb', 0.22, 0, 0], ['castle/tower-square.glb', 0.3, 0, 0], ['castle/tower-square-top-roof.glb', 0.2, 0, 0]];
  let y = 0.22;
  const keep = new THREE.Group();
  for (const [f, h] of parts) { const m = await loadGLB(f); if (!m) continue; const w = fitHeight(m, h); w.position.y = y; y += h * 0.98; keep.add(w); }
  keep.scale.setScalar(1); g.add(keep);
  for (let i = 0; i < 6; i++) {
    const m = await loadGLB('castle/wall.glb'); if (!m) continue; const w = fitHeight(m, 0.13);
    const a = (i / 6) * Math.PI * 2; w.position.set(Math.cos(a) * 0.36, 0.2, Math.sin(a) * 0.36); w.rotation.y = -a + Math.PI / 2; w.scale.multiplyScalar(0.9); g.add(w);
  }
  return g;
}
async function hexcastle() {
  const g = new THREE.Group();
  for (const [f, h, y] of [['castle/tower-hexagon-base.glb', 0.3, 0], ['castle/tower-hexagon-top.glb', 0.2, 0.29]]) {
    const m = await loadGLB(f); if (!m) continue; const w = fitHeight(m, h); w.position.y = y; g.add(w);
  }
  return g;
}
async function bridge() {
  const g = new THREE.Group();
  for (let i = -1; i <= 1; i++) {
    const m = await loadGLB(i === 0 ? 'castle/bridge-straight.glb' : 'castle/bridge-straight-pillar.glb'); if (!m) continue;
    const w = fitHeight(m, 0.22); w.position.x = i * 0.3; g.add(w);
  }
  return g;
}
const spinners = []; const swords = [];
async function buildLandmarks() {
  await Promise.all(Object.values(P).map(async (p) => {
    p.landmark.visible = false; // بيطلع كامل وملوّن، مو قطعة قطعة
    for (const L of p.g.landmark) {
      let obj = null;
      if (L.kind === 'citadel') obj = await citadel();
      else if (L.kind === 'hexcastle') obj = await hexcastle();
      else if (L.kind === 'bridge') obj = await bridge();
      else { const m = await loadGLB(L.f); if (m) obj = fitHeight(m, L.h); }
      if (!obj) continue;
      if (L.at) { const [x, z] = proj(...L.at); obj.position.set(x - p.cx, 0, z - p.cz); }
      else obj.position.set(L.dx || 0, 0, L.dz || 0);
      if (L.ry) obj.rotation.y = L.ry;
      if (L.spin) spinners.push(obj.children[0]);
      if (L.sword) { obj.children[0].rotation.z = Math.PI; const b = new THREE.Box3().setFromObject(obj.children[0]); obj.children[0].position.y -= b.min.y; swords.push(obj); }
      p.landmark.add(obj);
    }
    p.landmark.traverse((o) => {
      if (o.isMesh) {
        o.material = o.material.clone();
        o.userData.base = { color: o.material.color.clone(), em: o.material.emissive ? o.material.emissive.clone() : null };
      }
    });
    p.landmark.position.set(p.cx, TOP, p.cz);  p.landmark.visible = true;
    applyLandmark(p);
  }));
}
const DARKC = new THREE.Color(0x07060c), PURP = new THREE.Color(0x2a0a40), REDE = new THREE.Color(0x3a0008);
function applyLandmark(p) {
  const s = S.prov[p.iso].st;
  p.landmark.traverse((o) => {
    if (!o.isMesh || !o.userData.base) return;
    const m = o.material, b = o.userData.base;
    if (s === 0) { m.color.copy(DARKC); m.emissive && m.emissive.copy(PURP).multiplyScalar(0.6); }
    else if (s === 1) { m.color.copy(b.color).multiplyScalar(0.45); m.emissive && m.emissive.copy(REDE); }
    else { m.color.copy(b.color); m.emissive && (b.em ? m.emissive.copy(b.em) : m.emissive.setRGB(0, 0, 0)); }
  });
}

// ───────────────────────── أعمدة النور والموجات ─────────────────────────
const pillarMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0.4, 1.6, 0.8) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uTime; uniform vec3 uColor; varying vec2 vUv;
    void main(){ float a=pow(1.-vUv.y,2.2); float s=.6+.4*sin(vUv.y*30.-uTime*6.); gl_FragColor=vec4(uColor*a*s*.22,1.); }`,
});
function addPillar(p) {
  if (p.pillar) return;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.16, 5, 24, 1, true), pillarMat);
  m.position.set(p.cx, TOP + 2.5, p.cz); m.scale.set(1, 0.001, 1); mapRoot.add(m); p.pillar = m;
  tween(1.6, (e) => { m.scale.y = e; m.position.y = TOP + 2.5 * e; }, null, easeOut);
}
function shockwave(x, z, color = 0x3dff9a, maxR = 9, dur = 2) {
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 96), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, TOP + 0.05, z); scene.add(m);
  tween(dur, (e) => { const r = 0.1 + e * maxR; m.scale.set(r, r, r); mat.opacity = (1 - e) * 1.4; }, () => { scene.remove(m); m.geometry.dispose(); mat.dispose(); }, easeOut);
}
let shake = 0;

// ───────────────────────── الحبيبات: رماد الصفر ويراعات النور ─────────────────────────
let motes;
function buildMotes() {
  const N = Math.round(1400 * PERF.particles); const pos = new Float32Array(N * 3), seed = new Float32Array(N), state = new Float32Array(N), own = [];
  let i = 0, guard = 0;
  while (i < N && guard < N * 30) {
    guard++;
    const x = rand(-10, 10), z = rand(-9, 9);
    let hit = null;
    for (const [iso, rings] of polys) { if (rings.some((r) => pip(x, z, r))) { hit = iso; break; } }
    if (!hit) continue;
    pos[i * 3] = x; pos[i * 3 + 1] = rand(0.3, 2.5); pos[i * 3 + 2] = z; seed[i] = Math.random(); own.push(hit); i++;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  g.setAttribute('aState', new THREE.BufferAttribute(state, 1));
  g.setDrawRange(0, i);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPix: { value: renderer.getPixelRatio() } },
    vertexShader: `attribute float aSeed; attribute float aState; uniform float uTime; uniform float uPix; varying float vS; varying float vA;
      void main(){ vec3 p=position; vS=aState;
        float t=fract(uTime*(.03+aSeed*.05)+aSeed);
        if(aState<.5){ p.y=.25+t*3.; p.x+=sin(uTime*.7+aSeed*30.)*.15; vA=sin(t*3.1416)*.8; }
        else if(aState<1.5){ p.y=.3+t*2.; vA=sin(t*3.1416)*.9; }
        else { p.y=.35+aSeed*1.2+sin(uTime*1.3+aSeed*20.)*.12; p.x+=sin(uTime*.5+aSeed*10.)*.25; p.z+=cos(uTime*.4+aSeed*13.)*.25; vA=(.5+.5*sin(uTime*3.+aSeed*50.)); }
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=min((aState>1.5?7.:5.)*uPix*(8./-mv.z), 7.*uPix); }`,
    fragmentShader: `varying float vS; varying float vA; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.0,d)*vA;
      vec3 c=vS<.5?vec3(.6,.15,1.):vS<1.5?vec3(1.4,.2,.25):vec3(1.6,1.3,.5); gl_FragColor=vec4(c*a,1.); }`,
  });
  motes = new THREE.Points(g, m); motes.userData.own = own; scene.add(motes);
}
function syncMotes() {
  if (!motes) return;
  const a = motes.geometry.attributes.aState; const own = motes.userData.own;
  for (let i = 0; i < own.length; i++) a.array[i] = S.prov[own[i]].st;
  a.needsUpdate = true;
}

// ───────────────────────── خطوط النور ─────────────────────────
const routeObjs = [];
const routeVS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const routeFS = `uniform float uTime,uState,uProg; uniform vec3 uCol; varying vec2 vUv;
  void main(){ float x=vUv.x; vec3 c=vec3(0.); float a=0.;
    if(uState<1.5){ float dash=step(.5,fract(x*18.-uTime*1.5)); c=vec3(1.,.8,.35); a=dash*.55*(.6+.4*sin(uTime*4.)); }
    else if(uState<2.5){ float on=step(x,uProg); float head=exp(-abs(x-uProg)*40.); c=uCol*1.6+vec3(2.)*head; a=on*.9+head; }
    else { float pulse=pow(fract(x*4.-uTime*.9),6.); c=uCol*(.9+2.4*pulse); a=.85; }
    gl_FragColor=vec4(c*a,1.); }`;
function curveFor(a, b, lift = 1) {
  const A = new THREE.Vector3(P[a].cx, TOP + 0.05, P[a].cz), B = new THREE.Vector3(P[b].cx, TOP + 0.05, P[b].cz);
  const M = A.clone().add(B).multiplyScalar(0.5); M.y += (0.6 + A.distanceTo(B) * 0.22) * lift;
  return new THREE.QuadraticBezierCurve3(A, M, B);
}
function buildRoutes() {
  ROUTES.forEach((r, i) => {
    const curve = curveFor(r.a, r.b);
    const mat = new THREE.ShaderMaterial({
      vertexShader: routeVS, fragmentShader: routeFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uState: { value: 0 }, uProg: { value: 0 }, uCol: { value: new THREE.Color(r.main ? 0x66ffd0 : 0xffc96b) } },
    });
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, r.main ? 0.055 : 0.04, 8, false), mat);
    m.visible = false; scene.add(m);
    routeObjs[i] = { r, i, mesh: m, mat, curve };
  });
}
// الحملة الآن: إدلب ← حلب ← حماة ← حمص ← دمشق فقط (بلا فروع)
function routeAvailable(i) { const r = ROUTES[i]; return r.main && !S.routes[i] && S.prov[r.a].st === 2 && S.prov[r.b].st === 0; }
function syncRoutes() {
  routeObjs.forEach((o) => {
    if (!o.r.main) o.mesh.visible = false;
    else if (S.routes[o.i]) { o.mesh.visible = true; o.mat.uniforms.uState.value = 3; }
    else if (routeAvailable(o.i)) { o.mesh.visible = true; o.mat.uniforms.uState.value = 1; }
    else if (routeFrac(o) > 0) { o.mesh.visible = true; o.mat.uniforms.uState.value = 2; o.mat.uniforms.uProg.value = routeFrac(o); }
    else o.mesh.visible = false;
  });
}

// ───────────────────────── تطبيق حالة المحافظة ─────────────────────────
const STC = [0x2a1a40, 0xff3b4e, 0x22c070];
function availTarget(iso) { return ROUTES.some((r, i) => r.b === iso && routeAvailable(i)); }
function syncProv(p, instant = true) {
  const s = S.prov[p.iso];
  if (instant) { p.mat.uniforms.uFrom.value = s.st; p.mat.uniforms.uTo.value = s.st; p.mat.uniforms.uMix.value = 1; }
  const av = s.st === 0 && availTarget(p.iso);
  p.mat.uniforms.uAvail.value = av ? 1 : 0;
  p.mat.uniforms.uHack.value = s.hacked ? 1 : 0;
  for (const b of p.borders) { b.material.color.set(av ? 0xb08a3a : STC[s.st]); b.material.linewidth = s.st === 0 ? (av ? 2 : 1.4) : 2.6; }
  const cls = s.hacked ? 'hacked' : s.st === 2 ? 'green' : s.st === 1 ? 'red' : av ? 'avail' : 'dark';
  p.el.className = 'plabel ' + cls + (p.g.main ? ' main' : '');
  if (!DIRECTOR) { p.label.visible = !!p.g.main && !(isl && isl.active); p.ring.visible = p.core.visible = !!p.g.main; }
  if (!DIRECTOR && p.g.main && !p.el.onclick) { p.el.style.cursor = 'pointer'; p.el.onclick = (e) => { e.stopPropagation(); if (started && !anyOverlay() && !(isl && isl.active)) onProvince(p.iso); }; }
  // اسم المحافظة المحرّرة ما بياخد اللمس: كان «✓إدلب» يغطّي حلقة حلب فتنفتح إدلب بدل حلب (اللمسة بتنزل للخريطة تحتها)
  if (!DIRECTOR && p.g.main) p.el.style.pointerEvents = s.st === 2 ? 'none' : 'auto';
  const stIcon = s.hacked ? '⚠' : s.st === 2 ? '✓' : s.st === 1 ? '!' : av ? '+' : '🔒';
  p.el.querySelector('.st').textContent = stIcon;
  p.ring.material.color.set(s.st === 2 ? 0x7dffc0 : s.st === 1 ? 0xff6b7a : av ? 0xffd36b : 0x3a2a55);
  p.core.material.color.set(s.st === 2 ? 0xd8ffe9 : s.st === 1 ? 0xffd0d5 : av ? 0xffe9a6 : 0x1c1430);
  p.group.position.y = s.st === 2 ? 0.1 : 0;
  if (s.st === 2) addPillar(p);
  applyLandmark(p);
}
function syncAll(instant = true) {
  for (const p of Object.values(P)) syncProv(p, instant);
  syncRoutes(); syncMotes(); renderHUD();
  groundMat.uniforms.uLit.value = litCount() / 14;
}
const iconChar = (n) => n.replace(/^ال/, '').trim()[0] || n[0];
// صورة الجائزة (SVG مرسوم بالكود) أو الحرف الأول إذا ما إلها صورة
const iconHTML = (n) => rewardSVG(n) || iconChar(n);
const litCount = () => Object.entries(S.prov).filter(([k, x]) => x.st === 2 && GOV[k].main).length;

// انتقال بصري شعاعي من نقطة
function transition(iso, to, cx, cz, dur = 1.6) {
  const p = P[iso]; const u = p.mat.uniforms;
  const b = p.bb; let R = 0;
  for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) R = Math.max(R, Math.hypot(x - cx, z - cz));
  u.uFrom.value = u.uTo.value; u.uTo.value = to; u.uCenter.value.set(cx, cz); u.uR.value = R + 0.5; u.uMix.value = 0;
  return new Promise((res) => tween(dur, (e) => { u.uMix.value = e; }, () => { u.uFrom.value = to; u.uMix.value = 1; res(); }, easeOut));
}

// ───────────────────────── واجهة HUD ─────────────────────────
function renderHUD() {
  const bar = $('#res-bar'); bar.innerHTML = '';
  const sp = document.createElement('div'); sp.className = 'res-chip sparks'; sp.dataset.k = 'sparks';
  sp.innerHTML = icon('sparks') + `<span>${S.sparks}</span>`; sp.title = 'شرارات (نجوم المهام)'; bar.appendChild(sp);
  for (const k in RES) {
    if (S.res[k] === undefined || !DEV) continue;
    const c = document.createElement('div'); c.className = 'res-chip'; c.dataset.k = k; c.title = RES[k].name;
    c.innerHTML = icon(k) + `<span>${S.res[k]}</span>`; bar.appendChild(c);
  }
  $('#bag-count').textContent = S.tools.length;
  $('#lit-count').textContent = litCount();
}
function chip(k) { return document.querySelector(`.res-chip[data-k="${k}"]`); }
function bumpChip(k) { const c = chip(k); if (c) { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); } }
function toast(msg, t = 2600) { const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), t); }
let hintTimer;
function hint(msg, t = 0) { const el = $('#hint'); el.textContent = msg; el.classList.add('show'); clearTimeout(hintTimer); if (t) hintTimer = setTimeout(() => el.classList.remove('show'), t); }
function hideHint() { $('#hint').classList.remove('show'); }
function screenOf(v3) { const v = v3.clone().project(camera); return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight]; }
function cityScreen(iso) { const p = P[iso]; return screenOf(new THREE.Vector3(p.cx, TOP + p.group.position.y + 0.3, p.cz)); }

// أيقونات تطير من الخريطة إلى الشريط
function flyRes(k, n, from) {
  if (S.res[k] === undefined && k !== 'sparks') { S.res[k] = 0; renderHUD(); }
  for (let i = 0; i < n; i++) {
    setTimeout(() => {
      const el = document.createElement('div'); el.className = 'fly'; el.style.setProperty('--c', k === 'sparks' ? '#ffd36b' : RES[k].color);
      el.innerHTML = icon(k);
      const [sx, sy] = from; el.style.left = sx - 17 + rand(-20, 20) + 'px'; el.style.top = sy - 17 + rand(-20, 20) + 'px';
      document.body.appendChild(el);
      const target = chip(k) || chip('sparks'); const tr = target ? target.getBoundingClientRect() : { left: innerWidth - 60, top: 20, width: 30, height: 30 };
      requestAnimationFrame(() => {
        el.style.transform = `translate(${tr.left + tr.width / 2 - sx}px, ${tr.top + tr.height / 2 - sy}px) scale(.7)`;
      });
      setTimeout(() => {
        el.remove();
        if (k === 'sparks') S.sparks++; else S.res[k] = (S.res[k] || 0) + 1;
        save(); renderHUD(); bumpChip(k); sfx('drop', 0.35, 1 + Math.random() * 0.3);
      }, 900);
    }, i * 140);
  }
}

// ───────────────────────── لوحة المحافظة ─────────────────────────
let openIso = null;
function costHTML(cost) {
  return Object.entries(cost).map(([k, v]) => `<span class="cost ${(S.res[k] || 0) < v ? 'miss' : ''}">${icon(k)}${S.res[k] || 0}/${v}</span>`).join('');
}
function canAfford(cost) { return Object.entries(cost).every(([k, v]) => (S.res[k] || 0) >= v); }
function openPanel(iso) {
  openIso = iso; const p = P[iso], g = p.g, s = S.prov[iso];
  const body = $('#panel-body');
  const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
  let html = `<div class="p-head"><h2>${g.name}</h2>${g.main ? `<span class="chip">المرحلة ${g.main}/5</span>` : '<span class="chip">فرع اختياري</span>'}</div>
    <p class="p-tag">${g.tagline}</p>
    <div class="chip p-res">${icon(g.res)} تنتج: ${RES[g.res].name}</div>`;
  if (s.hacked) {
    html += `<div class="p-section"><h3>⚠ زيرو اخترقها</h3><p class="muted">وقف الإنتاج. رجّع شغّل المحطة.</p><button class="btn primary" id="repair">رجّع شغّلها</button></div>`;
  }
  if (s.st === 0) {
    const ri = ROUTES.findIndex((r, i) => r.b === iso && routeAvailable(i));
    if (ri >= 0) {
      const r = ROUTES[ri];
      html += `<div class="p-section"><h3>مطفية. فيك تمدّلها خط نور من ${GOV[r.a].name}</h3>
        <div class="cost-row">${costHTML(r.cost)}</div>
        <button class="btn primary" id="build" ${canAfford(r.cost) ? '' : 'disabled style="opacity:.5"'}>مدّ خط النور</button>
        <p class="muted" style="font-size:13px">أو اسحب بإصبعك من ${GOV[r.a].name} إلى ${g.name}.</p></div>`;
    } else {
      html += `<div class="p-section"><h3>🔒 غرقانة بالعتمة</h3><p class="muted">حرّر المحافظة اللي جنبها بالأول.</p></div>`;
    }
  } else {
    // المهام صارت محطات داخل الجزيرة ثلاثية الأبعاد؛ اللوحة للإصلاح وخطوط النور فقط
    if (!s.hacked && s.st === 1) html += `<button class="btn primary" id="to-island">ادخل ${g.name}</button>`;
    if (s.st === 2) {
      const outs = ROUTES.map((r, i) => [r, i]).filter(([r, i]) => r.a === iso && routeAvailable(i));
      if (outs.length) {
        html += `<div class="p-section"><h3>مدّ خط نور من هنا</h3>`;
        for (const [r, i] of outs) html += `<div class="rrow"><b>← ${GOV[r.b].name}${r.main ? ' ★' : ''}</b><span class="cost-row">${costHTML(r.cost)}</span><button class="btn small ${canAfford(r.cost) ? 'primary' : ''}" data-route="${i}">مدّ</button></div>`;
        html += `</div>`;
      }
    }
  }
  body.innerHTML = html;
  $('#panel').classList.add('show');
  body.querySelectorAll('[data-play]').forEach((b) => b.onclick = () => startArena(iso, +b.dataset.play));
  body.querySelectorAll('[data-route]').forEach((b) => b.onclick = () => tryBuild(+b.dataset.route));
  const bb = $('#build'); if (bb) bb.onclick = () => tryBuild(ROUTES.findIndex((r, i) => r.b === iso && routeAvailable(i)));
  const rp = $('#repair'); if (rp) rp.onclick = () => repair(iso);
  const ti = $('#to-island'); if (ti) ti.onclick = () => enterIsland(iso);
  sfx('click', 0.4);
}
function closePanel() { $('#panel').classList.remove('show'); openIso = null; }
function refreshPanel() { if (openIso) openPanel(openIso); }

// ───────────────────────── تحريك الكاميرا ─────────────────────────
function flyTo(x, z, dist = 12, dur = 1.4, yaw = 0, pol = 0.85) {
  const t0 = controls.target.clone(); const c0 = camera.position.clone();
  const t1 = new THREE.Vector3(x, targetY, z);
  const c1 = new THREE.Vector3(x + Math.sin(yaw) * Math.sin(pol) * dist, targetY + Math.cos(pol) * dist, z + Math.cos(yaw) * Math.sin(pol) * dist);
  return new Promise((res) => tween(dur, (e) => { controls.target.lerpVectors(t0, t1, e); camera.position.lerpVectors(c0, c1, e); }, res));
}

// ───────────────────────── ساحة التحدي (نموذج مؤقت) ─────────────────────────
const AR = { on: false, iso: null, idx: 0, ang: 0, speed: 2, zone: 0, w: 0.9, inner: 0.25, stopped: false, res: 0 };
function startArena(iso, idx) {
  const m = P[iso].g.missions[idx];
  const real = gameFor(iso, idx);
  if (real) {
    closePanel();
    if (TEAM.on) { setAt({ gov: iso, mission: idx }); const others = playersAt(iso, idx).filter((x) => x.pid !== TEAM.pid); if (others.length) toast('👥 ' + others.map((x) => x.name).join('، ') + ' داخل هون كمان'); }
    openGame(real, `${P[iso].g.name} · ${m.t}`, (stars) => { finishMission(iso, idx, stars); if (!TEAM.on && (!isl || !isl.active)) openPanel(iso); }, { replay: TEAM.on ? !!teamDone(iso)[idx] : idx < S.prov[iso].m.length, onWin: TEAM.on ? (stars) => teamFinish(iso, idx, stars) : null });
    return;
  }
  Object.assign(AR, { on: true, iso, idx, ang: Math.random() * 6, speed: 2.2 + idx * 0.5 + (P[iso].g.main || 3) * 0.25, zone: Math.random() * Math.PI * 2, w: 0.95 - idx * 0.08, inner: 0.26, stopped: false });
  $('#arena-title').textContent = m.t; $('#arena-skill').textContent = SKILL[m.s];
  $('#arena').classList.add('show'); $('#arena-stop').disabled = false;
  sfx('field', 0.5);
}
function drawArena(dt) {
  const c = $('#arena-canvas'), x = c.getContext('2d'); const W = c.width, R = W / 2;
  if (!AR.stopped) AR.ang += AR.speed * dt;
  x.clearRect(0, 0, W, W); x.save(); x.translate(R, R);
  // ترس خلفي
  x.save(); x.rotate(now * 0.3);
  x.fillStyle = '#1b2034'; x.beginPath();
  const teeth = 24; for (let i = 0; i < teeth * 2; i++) { const a = (i / (teeth * 2)) * Math.PI * 2; const rr = i % 2 ? R * 0.9 : R * 0.97; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  x.closePath(); x.fill(); x.restore();
  x.fillStyle = '#0b0e1a'; x.beginPath(); x.arc(0, 0, R * 0.8, 0, 7); x.fill();
  // المنطقة الذهبية
  x.lineCap = 'round';
  x.strokeStyle = 'rgba(255,211,107,.45)'; x.lineWidth = 30; x.beginPath(); x.arc(0, 0, R * 0.66, AR.zone - AR.w / 2, AR.zone + AR.w / 2); x.stroke();
  x.strokeStyle = '#ffd36b'; x.shadowColor = '#ffd36b'; x.shadowBlur = 25; x.lineWidth = 30; x.beginPath(); x.arc(0, 0, R * 0.66, AR.zone - AR.inner / 2, AR.zone + AR.inner / 2); x.stroke(); x.shadowBlur = 0;
  // المؤشر
  x.rotate(AR.ang); x.strokeStyle = AR.stopped ? (AR.res === 3 ? '#3dff9a' : AR.res === 2 ? '#ffd36b' : '#ff6b7a') : '#ff3b4e';
  x.lineWidth = 10; x.shadowColor = x.strokeStyle; x.shadowBlur = 20; x.beginPath(); x.moveTo(0, 0); x.lineTo(R * 0.78, 0); x.stroke();
  x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 16, 0, 7); x.fill();
  x.restore();
  if (AR.stopped) {
    x.fillStyle = '#fff'; x.font = '900 64px Lalezar, Cairo'; x.textAlign = 'center'; x.fillText('★'.repeat(AR.res) + '☆'.repeat(3 - AR.res), R, R + 130);
  }
}
function stopArena(force) {
  if (AR.stopped) return;
  AR.stopped = true; $('#arena-stop').disabled = true;
  let d = Math.abs(((AR.ang - AR.zone) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
  AR.res = force ? 3 : d < AR.inner / 2 ? 3 : d < AR.w / 2 ? 2 : 1;
  sfx(AR.res === 3 ? 'win' : AR.res === 2 ? 'ok' : 'err', 0.6);
  setTimeout(() => finishMission(AR.iso, AR.idx, AR.res), 1100);
}
// لحظات القصة (بطاقات الاكتشاف، التحرير، الخاتمة، الطيران نحو العالم): التحديث التلقائي (pwa.js) بيستنى لتخلص
let busyN = 0;
async function busyRun(fn) { busyN++; try { return await fn(); } finally { busyN--; } }
function finishMission(iso, idx, stars) { return busyRun(() => finishMission0(iso, idx, stars)); }
async function finishMission0(iso, idx, stars) {
  $('#arena').classList.remove('show'); AR.on = false;
  if (TEAM.on) return teamFinish(iso, idx, stars);
  const s = S.prov[iso], g = GOV[iso];
  const first = idx >= s.m.length;
  const prev = first ? 0 : s.m[idx];
  if (first) s.m.push(stars); else s.m[idx] = Math.max(prev, stars);
  save(); HIT.win(iso, idx);
  const from = cityScreen(iso);
  flyRes(g.res, stars, from);
  const gained = Math.max(0, stars - prev); if (gained) setTimeout(() => flyRes('sparks', gained, from), 300);
  if (first) { growRoute(iso, idx); await showLearn(iso, idx); }
  refreshPanel();
  if (isl && isl.active === iso) { isl.refresh(campaignStations(iso)); isl.setTitle(g.name + ' · ' + s.m.length + '/' + g.missions.length); const sp = isl.stationPos(idx); if (sp) { burst(sp.clone().setY(sp.y + 0.4), 0xffd36b, 50); } }
  if (s.m.length >= g.missions.length && s.st === 1) {
    await wait(1.6);
    closePanel();
    if (isl && isl.active) await leaveIsland(true);
    await revealRewards(iso);
    await liberate(iso);
  }
}

// ───────────────────────── لحظة الاكتشاف + أداة اللعبة ─────────────────────────
// كل لعبة تعطي أداة واحدة (games.json gives → tools) وتسمّي المفهوم الذي اكتشفه اللاعب بسطرين (learn)
async function showLearn(iso, idx) {
  const reg = islRegistry || (islRegistry = await loadRegistry());
  const g = reg && reg.games.find((x) => x.gov === iso && x.mission === idx);
  if (!g || !g.learn) return;
  const tool = g.gives && reg.tools && reg.tools[g.gives];
  if (tool && !S.tools.find((t) => t.n === tool.n)) { S.tools.push({ n: tool.n, d: tool.d, from: g.title }); save(); renderHUD(); }
  $('#learn-silk').textContent = g.silk || ''; $('#learn-silk').hidden = !g.silk;
  $('#learn-1').textContent = g.learn[0] || ''; $('#learn-2').textContent = g.learn[1] || '';
  const zl = (g.zero && g.zero[1]) || 'هذه المرة فقط.', ZV = window.RADAA_VOICE; $('#learn-z').textContent = 'زيرو: «' + zl + '»'; if (ZV && ZV.load) ZV.load([zl]); // .load ناقصة = نسخة قديمة مخزّنة من radaa-audio.js لحظة التحديث
  const tl = $('#learn-tool'); tl.hidden = !tool;
  if (tool) { const ti = tl.querySelector('.ti'); ti.innerHTML = iconHTML(tool.n); ti.classList.toggle('art', !!rewardSVG(tool.n)); tl.querySelector('b').textContent = '🎒 ' + tool.n; tl.querySelector('small').textContent = tool.d; }
  return new Promise((res) => { $('#learn').classList.add('show'); sfx('ok', 0.6); const vt = setTimeout(() => ZV && ZV.say(zl), 900); $('#learn-ok').onclick = () => { clearTimeout(vt); if (ZV && ZV.stop) ZV.stop(); $('#learn').classList.remove('show'); sfx('click', 0.4); res(); }; });
}
// خط الضوء يكبر مع كل لعبة: من المحافظة الحالية نحو التالية بنسبة المهام المنجزة
function routeFrac(o) { const pa = S.prov[o.r.a]; return pa && pa.st === 1 && pa.m.length ? pa.m.length / GOV[o.r.a].missions.length : 0; }
function growRoute(iso) {
  const o = routeObjs.find((x) => x && x.r.main && x.r.a === iso); if (!o) return;
  const s = S.prov[iso], n = GOV[iso].missions.length, to = Math.min(1, s.m.length / n), fromP = Math.min(1, (s.m.length - 1) / n);
  if (s.st !== 1) return;
  o.mesh.visible = true; o.mat.uniforms.uState.value = 2;
  tween(1.6, (e) => { o.mat.uniforms.uProg.value = fromP + (to - fromP) * e; });
}

// ───────────────────────── كشف المكافآت ─────────────────────────
const toolsCount = (n) => (n === 1 ? 'أداة' : n === 2 ? 'أداتين' : n <= 10 ? n + ' أدوات' : n + ' أداة');
function revealRewards(iso) {
  const g = GOV[iso];
  // دمشق: أدواتها وصلت مع بطاقات الاكتشاف، وما عاد في معركة بعدها؛ منروح فوراً للتحرير والخاتمة
  if (iso === 'SYR-DI') { for (const r of g.rewards) if (!S.tools.find((t) => t.n === r.n)) S.tools.push({ ...r, from: g.name }); save(); renderHUD(); return Promise.resolve(); }
  return new Promise((res) => {
    $('#reveal-title').textContent = `${g.name}: صار معك ${toolsCount(g.rewards.length)}`;
    const wrap = $('#reveal-cards'); wrap.innerHTML = '';
    g.rewards.forEach((r, i) => {
      const c = document.createElement('div'); c.className = 'rcard';
      c.innerHTML = `<div class="back">؟</div><div class="front"><div class="ti${rewardSVG(r.n) ? ' art' : ''}">${iconHTML(r.n)}</div><b>${r.n}</b><small>${r.d}</small></div>`;
      c.onclick = () => { c.classList.add('flip'); sfx('ok', 0.4, 1 + i * 0.1); };
      setTimeout(() => { c.classList.add('flip'); sfx('ok', 0.4, 1 + i * 0.12); }, 600 + i * 450);
      wrap.appendChild(c);
      if (!S.tools.find((t) => t.n === r.n)) S.tools.push({ ...r, from: g.name });
    });
    save(); renderHUD();
    const rv = $('#reveal'); const bd = govBackdrop(iso);
    const own = { 'SYR-HI': 'games/homs/rewards/bg.svg', 'SYR-ID': 'games/idlib/rewards/bg.svg' }[iso];
    rv.style.backgroundImage = bd ? 'linear-gradient(rgba(2,3,8,.35), rgba(2,3,8,.7)), ' + (own ? `url(${own}), ` : '') + bd : ''; rv.classList.toggle('gov-bg', !!bd);
    rv.classList.add('show'); sfx('win', 0.7);
    $('#reveal-ok').onclick = () => { $('#reveal').classList.remove('show'); res(); };
  });
}

// ───────────────────────── تحرير محافظة ─────────────────────────
function liberate(iso) { return busyRun(() => liberate0(iso)); }
async function liberate0(iso) {
  const p = P[iso];
  await flyTo(p.cx, p.cz, 13, 1.2);
  // المشهد الوسيط بعد ما تخضرّ المحافظة، وأغنية التحرير بعده. بالجماعي بلا مشاهد: الوقت محسوب ع الفريق (بيضلوا بالإعدادات)
  const film = !TEAM.on && canPlay(iso), song = () => { try { playLiberation(iso); } catch (e) {} };
  S.prov[iso].st = 2; S.prov[iso].hacked = false; save(); HIT.free(iso); if (litCount() >= 5) HIT.end(); if (!film) song();
  sfx('field', 0.8, 0.8); sfx('boom', 0.5, 0.7);
  shockwave(p.cx, p.cz, 0x3dff9a, 12, 2.4); shake = 0.25;
  const [sx, sy] = cityScreen(iso); const f = document.createElement('div'); f.className = 'flash'; f.style.setProperty('--x', sx + 'px'); f.style.setProperty('--y', sy + 'px'); document.body.appendChild(f); setTimeout(() => f.remove(), 1300);
  const t = transition(iso, 2, p.cx, p.cz, 2.0);
  tween(0.8, (e) => { p.group.position.y = 0.1 * e; });
  setTimeout(() => { applyLandmark(p); addPillar(p); }, 500);
  await t;
  syncAll(false); p.nextProd = now + 4;
  if (film) { await wait(0.5); await playFilm(iso); song(); }
  if (iso === 'SYR-DI') { await finale(); return; }
  if (TEAM.on) { const ri = ROUTES.findIndex((r) => r.main && r.a === iso); if (ri >= 0 && !S.routes[ri] && S.prov[ROUTES[ri].b].st >= 1) { S.routes[ri] = true; save(); syncRoutes(); const o = routeObjs[ri]; o.mesh.visible = true; o.mat.uniforms.uState.value = 2; await new Promise((res) => tween(1.4, (e) => { o.mat.uniforms.uProg.value = e; }, res, (x) => x)); o.mat.uniforms.uState.value = 3; await wait(0.5); if (!anyOverlay() && !gameShown()) { const go = await nextOrReplay(iso, ROUTES[ri].b); enterIsland(go); } return; } }
  // خط النور بينمدّ لحاله للمحافظة الجاية (مسار واحد، بلا سحب ولا تكلفة)، وبعدين منفوت عليها
  const nextMain = ROUTES.findIndex((r, i) => r.main && r.a === iso && routeAvailable(i));
  if (nextMain >= 0) {
    await wait(0.8);
    const nb = ROUTES[nextMain].b;
    await tryBuild(nextMain, true);
    await wait(0.6);
    // طلب المستخدم (21/12 05:47): دايماً في زر يرجعك تلعب بنفس المدينة
    if (!anyOverlay()) { const go = await nextOrReplay(iso, nb); enterIsland(go); }
  }
}
function nextOrReplay(iso, nb) {
  return new Promise((res) => {
    const ov = document.createElement('section'); ov.className = 'overlay show'; ov.id = 'next-or-replay';
    ov.innerHTML = `<div class="glass sheet" style="text-align:center;max-width:420px"><h2 style="margin:0 0 6px">رجع النور على ${GOV[iso].name}</h2><p style="margin:0 0 14px;color:#c9cfe6">${GOV[nb].name} صارت فاتحة.</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button class="btn primary big" data-go="next">إلى ${GOV[nb].name} ←</button><button class="btn big" data-go="replay">↺ العب ${GOV[iso].name} من جديد</button></div></div>`;
    ov.onclick = (e) => { const b = e.target.closest('[data-go]'); if (!b) return; sfx('click', 0.5); ov.remove(); res(b.dataset.go === 'next' ? nb : iso); };
    document.body.appendChild(ov);
  });
}

let handEl = null;
function showDragHand(a, b) {
  hideDragHand(); handEl = document.createElement('div'); handEl.className = 'drag-hand'; handEl.textContent = '👆'; document.body.appendChild(handEl);
  const loop = () => {
    if (!handEl) return;
    tween(1.8, (e) => {
      if (!handEl) return; const [ax, ay] = cityScreen(a), [bx, by] = cityScreen(b);
      handEl.style.left = ax + (bx - ax) * e - 10 + 'px'; handEl.style.top = ay + (by - ay) * e + 'px'; handEl.style.opacity = e < 0.1 ? e * 10 : e > 0.9 ? (1 - e) * 10 : 1;
    }, () => setTimeout(loop, 300));
  };
  loop();
}
function hideDragHand() { if (handEl) { handEl.remove(); handEl = null; } }

// ───────────────────────── بناء خط ─────────────────────────
let building = false;
async function tryBuild(i, free) {
  if (i < 0 || building) return;
  const r = ROUTES[i];
  if (!routeAvailable(i)) return;
  if (!free && !canAfford(r.cost)) {
    sfx('err', 0.5);
    for (const [k, v] of Object.entries(r.cost)) if ((S.res[k] || 0) < v) { const c = chip(k); if (c) { c.classList.remove('short'); void c.offsetWidth; c.classList.add('short'); } }
    const miss = Object.entries(r.cost).filter(([k, v]) => (S.res[k] || 0) < v).map(([k, v]) => `${v - (S.res[k] || 0)} ${RES[k].name}`).join(' و');
    toast(`ناقصك ${miss}. عيد المهمات أو لمّ فقاعات الإنتاج.`);
    return;
  }
  building = true; closePanel(); hideHint(); hideDragHand();
  if (!free) for (const [k, v] of Object.entries(r.cost)) S.res[k] -= v;
  S.routes[i] = true; save(); renderHUD();
  const o = routeObjs[i]; o.mesh.visible = true; o.mat.uniforms.uState.value = 2; o.mat.uniforms.uProg.value = 0;
  const mid = o.curve.getPoint(0.5); flyTo(mid.x, mid.z, 14, 1.0);
  sfx('zap', 0.5, 0.7);
  await new Promise((res) => tween(1.6, (e) => { o.mat.uniforms.uProg.value = e; }, res, (x) => x));
  o.mat.uniforms.uState.value = 3;
  const p = P[r.b];
  S.prov[r.b].st = 1; save();
  sfx('boom', 0.6); shockwave(p.cx, p.cz, 0xff3b4e, 4, 1.2); shake = 0.15;
  await transition(r.b, 1, p.cx, p.cz, 1.3);
  syncAll(false); building = false;
  if (!free) hint(`${p.g.name} فتحت! اضغط عليها لتبلّش`, 5000);
}

// ───────────────────────── الإنتاج: فقاعات تُجمع ─────────────────────────
function tickProduction() {
  return; // فقاعات الإنتاج معطّلة (كانت تغطي أسماء المحافظات)
  for (const p of Object.values(P)) {
    const s = S.prov[p.iso];
    if (s.st !== 2 || s.hacked || p.bubble) continue;
    if (!p.nextProd) p.nextProd = now + rand(6, 14);
    if (now < p.nextProd) continue;
    const el = document.createElement('div'); el.className = 'bubble'; el.style.setProperty('--c', RES[p.g.res].color); el.innerHTML = icon(p.g.res);
    const bw = document.createElement('div'); bw.appendChild(el); const ob = new CSS2DObject(bw); ob.position.set(p.cx, TOP + 0.3, p.cz); p.group.add(ob); p.bubble = ob;
    el.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation(); const r = el.getBoundingClientRect();
      p.group.remove(ob); bw.remove(); p.bubble = null; p.nextProd = now + rand(14, 22);
      flyRes(p.g.res, 1, [r.left + r.width / 2, r.top + r.height / 2]); sfx('click', 0.4, 1.3);
    });
  }
}

// ───────────────────────── هجوم زيرو ─────────────────────────
const raid = { on: false, next: 0, t: 0, dur: 16, hp: 3, target: null, curve: null, segs: [], head: null, slow: 0 };
const wormMat = new THREE.MeshStandardMaterial({ color: 0x150010, emissive: 0xb0106a, emissiveIntensity: 2.2, roughness: 0.3 });
// هجمات الفيروس موقوفة: سهولة اللعب أولاً (تقرير التدقيق 11)
function scheduleRaid() { raid.next = Infinity; }
function startRaid(forceTarget) {
  const greens = Object.keys(S.prov).filter((k) => S.prov[k].st === 2 && !S.prov[k].hacked);
  if (!greens.length || raid.on) return;
  const target = forceTarget || greens[Math.floor(Math.random() * greens.length)];
  const darks = Object.keys(S.prov).filter((k) => S.prov[k].st === 0);
  let sx, sz;
  if (darks.length) { const d = P[darks[Math.floor(Math.random() * darks.length)]]; sx = d.cx; sz = d.cz; } else { sx = 12; sz = -4; }
  const A = new THREE.Vector3(sx, 0.4, sz), B = new THREE.Vector3(P[target].cx, TOP + 0.15, P[target].cz);
  const M = A.clone().add(B).multiplyScalar(0.5); M.y += 1.4;
  raid.curve = new THREE.QuadraticBezierCurve3(A, M, B);
  raid.segs = [];
  for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26 * (1 - i * 0.055), 1), wormMat); scene.add(m); raid.segs.push(m); }
  raid.head = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 8), new THREE.MeshBasicMaterial({ visible: false })); raid.head.userData.worm = true; scene.add(raid.head);
  Object.assign(raid, { on: true, t: 0, hp: 3, target, dur: 15 });
  $('.raid-vignette').classList.add('on'); setMusic('tense'); sfx('glitch', 0.7);
  toast(`⚠ زيرو عم يقرّب على ${GOV[target].name}! اضغط عليه 3 مرات`, 3500);
}
function endRaid() {
  for (const m of raid.segs) scene.remove(m); scene.remove(raid.head); raid.segs = []; raid.on = false;
  $('.raid-vignette').classList.remove('on'); setMusic('calm'); scheduleRaid();
}
function hitWorm() {
  raid.hp--; raid.t = Math.max(0, raid.t - 0.1); sfx('zap', 0.6, 1.2 + (3 - raid.hp) * 0.15);
  const hp = raid.segs[0].position; burst(hp, 0xff40c0, 18); shake = 0.08;
  wormMat.emissive.set(0xffffff); setTimeout(() => wormMat.emissive.set(0xb0106a), 90);
  if (raid.hp <= 0) {
    const pos = raid.segs[0].position.clone(); burst(pos, 0xffd36b, 60); sfx('boom', 0.7, 1.2);
    const [x, y] = screenOf(pos); flyRes('sparks', 2, [x, y]);
    toast('عقلك أسرع من الآلة! +2 ⭐'); endRaid();
  }
}
function updateRaid(dt) {
  if (!raid.on) { if (raid.next && now > raid.next && litCount() >= 2 && !anyOverlay()) startRaid(); return; }
  raid.t += dt / raid.dur;
  for (let i = 0; i < raid.segs.length; i++) {
    const tt = Math.max(0, raid.t - i * 0.012); const pnt = raid.curve.getPoint(Math.min(tt, 1));
    raid.segs[i].position.copy(pnt).add(new THREE.Vector3(Math.sin(now * 9 + i) * 0.04, Math.cos(now * 11 + i) * 0.04, 0));
    raid.segs[i].rotation.set(now * 3 + i, now * 2, 0);
    const sc = 1 + 0.15 * Math.sin(now * 20 + i); raid.segs[i].scale.setScalar(sc);
  }
  raid.head.position.copy(raid.segs[0].position);
  if (raid.t >= 1) {
    const iso = raid.target; S.prov[iso].hacked = true; save();
    sfx('err', 0.7); sfx('glitch', 0.8); shake = 0.3; burst(raid.segs[0].position, 0xff6a00, 40);
    toast(`زيرو اخترق ${GOV[iso].name}! وقف إنتاجها. اضغط عليها لتصلّحها`, 4000);
    endRaid(); syncAll(false);
    const p = P[iso]; if (p.bubble) { p.group.remove(p.bubble); p.bubble.element.remove(); p.bubble = null; }
  }
}
function repair(iso) {
  S.prov[iso].hacked = false; save(); sfx('ok', 0.6); shockwave(P[iso].cx, P[iso].cz, 0x3dff9a, 3, 1);
  P[iso].nextProd = now + 3; syncAll(false); refreshPanel(); toast(`عادت ${GOV[iso].name} للعمل`);
}
// شظايا
const bursts = [];
function burst(pos, color, n) {
  const g = new THREE.BufferGeometry(); const arr = new Float32Array(n * 3); const vel = [];
  for (let i = 0; i < n; i++) { arr.set([pos.x, pos.y, pos.z], i * 3); vel.push(new THREE.Vector3(rand(-1, 1), rand(0, 1.5), rand(-1, 1)).multiplyScalar(rand(1, 3))); }
  g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const m = new THREE.PointsMaterial({ color, size: 0.12, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const pts = new THREE.Points(g, m); scene.add(pts); bursts.push({ pts, vel, life: 1 });
}
function updateBursts(dt) {
  for (let j = bursts.length - 1; j >= 0; j--) {
    const b = bursts[j]; b.life -= dt * 1.2; const a = b.pts.geometry.attributes.position;
    for (let i = 0; i < b.vel.length; i++) { b.vel[i].y -= dt * 3; a.array[i * 3] += b.vel[i].x * dt; a.array[i * 3 + 1] += b.vel[i].y * dt; a.array[i * 3 + 2] += b.vel[i].z * dt; }
    a.needsUpdate = true; b.pts.material.opacity = Math.max(0, b.life);
    if (b.life <= 0) { scene.remove(b.pts); b.pts.geometry.dispose(); bursts.splice(j, 1); }
  }
}

// ───────────────────────── التفاعل ─────────────────────────
const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(TOP + 0.1));
let down = null, drag = null, hoverIso = null;
const dragLineMat = new LineMaterial({ color: 0xffe08a, linewidth: 5, transparent: true, opacity: 0.95 });
dragLineMat.resolution.set(innerWidth, innerHeight);
let dragLine = null;
function setRay(e) { ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); }
function anyOverlay() { return document.querySelector('.overlay.show') || building; }

let early = null; // لمسة على محافظة والكاميرا لسا عم توصل: منتذكّرها ومنفتحها أول ما توصل
canvas.addEventListener('pointerdown', (e) => {
  if (!started && !DIRECTOR && !anyOverlay()) { setRay(e); const h = ray.intersectObjects(provMeshes)[0]; early = h ? h.object.userData.iso : null; }
  if (!started || anyOverlay()) return;
  if (DIRECTOR) { down = { x: e.clientX, y: e.clientY, t: e.timeStamp }; return; }
  setRay(e);
  if (raid.on) { if (ray.intersectObject(raid.head).length) { hitWorm(); controls.enabled = false; down = { x: e.clientX, y: e.clientY, t: e.timeStamp, worm: true }; return; } }
  const picks = Object.values(P).map((p) => p.pick);
  const hit = ray.intersectObjects(picks)[0];
  if (hit) {
    const iso = hit.object.userData.node;
    const outs = ROUTES.map((r, i) => i).filter((i) => ROUTES[i].a === iso && routeAvailable(i));
    if (S.prov[iso].st === 2 && outs.length && !(isl && isl.active)) {
      controls.enabled = false;
      drag = { from: iso, outs, snap: -1 };
      down = { x: e.clientX, y: e.clientY, t: e.timeStamp, node: iso };
      sfx('click', 0.4, 0.8); return;
    }
  }
  down = { x: e.clientX, y: e.clientY, t: e.timeStamp };
});
canvas.addEventListener('pointermove', (e) => {
  if (drag) {
    setRay(e); const pt = new THREE.Vector3(); ray.ray.intersectPlane(plane, pt);
    // التقاط الهدف الأقرب
    let best = -1, bd = 70;
    for (const i of drag.outs) { const [sx, sy] = cityScreen(ROUTES[i].b); const d = Math.hypot(sx - e.clientX, sy - e.clientY); if (d < bd) { bd = d; best = i; } }
    if (best !== drag.snap) { drag.snap = best; if (best >= 0) sfx('click', 0.3, 1.5); }
    const A = new THREE.Vector3(P[drag.from].cx, TOP + 0.15, P[drag.from].cz);
    const B = best >= 0 ? new THREE.Vector3(P[ROUTES[best].b].cx, TOP + 0.15, P[ROUTES[best].b].cz) : pt;
    const M = A.clone().add(B).multiplyScalar(0.5); M.y += 0.3 + A.distanceTo(B) * 0.2;
    const pts = new THREE.QuadraticBezierCurve3(A, M, B).getPoints(30); const arr = []; for (const q of pts) arr.push(q.x, q.y, q.z);
    if (dragLine) { scene.remove(dragLine); dragLine.geometry.dispose(); }
    const lg = new LineGeometry(); lg.setPositions(arr); dragLine = new Line2(lg, dragLineMat); scene.add(dragLine);
    dragLineMat.color.set(best >= 0 ? (canAfford(ROUTES[best].cost) ? 0x7dffc0 : 0xff6b7a) : 0xffe08a);
    return;
  }
  if (e.pointerType === 'mouse' && started) {
    setRay(e); const h = ray.intersectObjects(provMeshes)[0]; const iso = h ? h.object.userData.iso : null;
    if (iso !== hoverIso) { hoverIso = iso; canvas.style.cursor = iso ? 'pointer' : 'grab'; }
  }
});
window.addEventListener('pointerup', (e) => {
  if (drag) {
    if (dragLine) { scene.remove(dragLine); dragLine.geometry.dispose(); dragLine = null; }
    const moved = down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10;
    const snap = drag.snap; const from = drag.from; drag = null; controls.enabled = true;
    if (snap >= 0) { tryBuild(snap); return; }
    if (!moved) onProvince(from);
    down = null; return;
  }
  if (!down) return;
  controls.enabled = started;
  if (down.worm) { down = null; return; }
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  if (moved < 10 && e.timeStamp - down.t < 600 && e.target === canvas) {
    setRay(e); const h = ray.intersectObjects(provMeshes)[0];
    if (DIRECTOR) { if (h) director.click(h.object.userData.iso); }
    else if (isl && isl.active) { /* داخل الجزيرة: المحطات هي الأزرار */ }
    else if (h) onProvince(h.object.userData.iso); else closePanel();
  }
  down = null;
});
// طلب المستخدم (21/12 02:51): ألعاب دمشق مفتوحة للّعب حالياً حتى قبل دورها بالسلسلة
const OPEN_NOW = new Set(); // كانت دمشق مفتوحة مؤقتاً وقت التجربة؛ هلق الترتيب إجباري متل باقي المحافظات
function onProvince(iso) {
  const p = P[iso]; const s = S.prov[iso];
  if (!p.g.main) return;
  if (s.hacked) { openPanel(iso); flyTo(p.cx - 1.2, p.cz, 11, 1.1); hideHint(); }
  else if (s.st === 1 || s.st === 2 || OPEN_NOW.has(iso)) { hideHint(); enterIsland(iso); }
  else if (availTarget(iso)) { openPanel(iso); }
  else { const prev = GOV[CHAIN[CHAIN.indexOf(iso) - 1]]; toast(prev ? `🔒 ${p.g.name} بتنفتح بعد ما تحرّر ${prev.name}` : `🔒 ${p.g.name} مقفلة`); sfx('err', 0.3); shockwave(p.cx, p.cz, 0x8a2be2, 1.5, 0.7); }
}

// أزرار
document.querySelectorAll('[data-close]').forEach((b) => b.onclick = () => { const id = b.dataset.close; if (id === 'panel') closePanel(); else $('#' + id).classList.remove('show'); sfx('click', 0.3); });
$('#arena-stop').onclick = () => stopArena(false);
$('#arena-skip').onclick = () => stopArena(true);
$('#btn-bag').onclick = () => {
  const L = $('#bag-list');
  L.innerHTML = S.tools.length ? S.tools.map((t, i) => `<button class="tool" data-i="${i}"><div class="ti${rewardSVG(t.n) ? ' art' : ''}">${iconHTML(t.n)}</div><b>${t.n}</b></button>`).join('') : '<p class="muted">الحقيبة فاضية. خلّص أول لعبة ليصير معك أول أداة.</p>';
  const D = $('#bag-desc'); D.innerHTML = S.tools.length ? '<span class="muted">اضغط على أداة لتعرف شو بتعمل.</span>' : '';
  L.querySelectorAll('.tool').forEach((b) => b.onclick = () => { const t = S.tools[+b.dataset.i]; L.querySelectorAll('.tool').forEach((x) => x.classList.toggle('sel', x === b)); D.innerHTML = `<b>${t.n}</b> <span class="from">من ${t.from}</span><br><span>«${t.d}»</span>`; sfx('click', 0.3); });
  $('#toast').classList.remove('show'); $('#bag').classList.add('show'); sfx('click', 0.4);
};
const VOL = window.RADAA_VOL, HIT = window.RADAA_HIT;
if (window.RADAA_VOICE) window.RADAA_VOICE.ready(() => { $('#v-voice').hidden = false; }); // بيبيّن بس لما يصير في جمل مسجّلة
const soundBtn = () => $('#btn-sound').classList.toggle('off', VOL.get('off')); soundBtn(); VOL.on(soundBtn);
$('#btn-sound').onclick = () => { VOL.set('off', !VOL.get('off')); sfx('click', 0.4); };
$('#btn-dir').onclick = () => { $('#toast').classList.remove('show'); $('#d-team').textContent = TEAM.on || teamSaved() ? '🚪 خروج من الفريق' : '👥 لعب جماعي'; renderCode(); $('#dir').classList.add('show'); sfx('click', 0.4); };
// الانترو ومشاهد المحافظات يلي تحرّرت: فيك تحضرهن بأي وقت
$('#d-films').hidden = DIRECTOR;
$('#d-films').onclick = () => {
  const el = $('#films .film-list'), ids = ['intro', ...FIVE_GOV.filter((k) => S.prov[k].st === 2)];
  el.innerHTML = ids.map((k) => `<button class="btn" data-film="${k}">▶ ${k === 'intro' ? 'الانترو' : GOV[k].name}</button>`).join('');
  el.onclick = async (e) => { const b = e.target.closest('[data-film]'); if (b && (await playFilm(b.dataset.film, 25000)) === 'none') toast('ما قدرنا نشغّل الفيديو. تأكد من النت وجرّب كمان مرة'); };
  $('#dir').classList.remove('show'); $('#films').classList.add('show'); sfx('click', 0.4);
};
// اللعب الجماعي صار من الإعدادات (طلب المستخدم): دخول/خروج من الفريق
$('#d-team').onclick = async () => { $('#dir').classList.remove('show'); sfx('click', 0.4); if (TEAM.on || teamSaved()) { leaveTeam(); location.reload(); } else { await initAudio().catch(() => {}); openLobby(urlRoom()); } };
$('#d-res').onclick = () => { for (const k in RES) S.res[k] = (S.res[k] || 0) + 5; save(); renderHUD(); refreshPanel(); toast('+5 من كل خامة'); };
$('#d-win').onclick = async () => {
  $('#dir').classList.remove('show');
  const cur = Object.keys(S.prov).find((k) => S.prov[k].st === 1); if (!cur) { toast('ما في محافظة حمرا هلأ'); return; }
  if (TEAM.on) { GOV[cur].missions.forEach((m, i) => { if (!teamDone(cur)[i]) teamFinish(cur, i, 3); }); return; }
  const g = GOV[cur]; while (S.prov[cur].m.length < g.missions.length - 1) S.prov[cur].m.push(3);
  save(); finishMission(cur, S.prov[cur].m.length, 3);
};
$('#d-raid').onclick = () => { $('#dir').classList.remove('show'); if (litCount() < 1) { toast('حرّر محافظة وحدة بالأول'); return; } startRaid(); };
$('#d-all').onclick = () => { for (const k in S.prov) { S.prov[k].st = 2; S.prov[k].m = GOV[k].missions.map(() => 3); } ROUTES.forEach((r, i) => S.routes[i] = true); save(); syncAll(); $('#dir').classList.remove('show'); };
$('#d-map').onclick = () => { location.hash = '#director'; };
// المسح بضغطتين على نفس الزر (بلا نافذة): الأولى بتسأل، والتانية خلال 4 ثواني بتمسح
// كل محافظة حافظة تقدّمها بمفتاح خاص، فلازم تنمسح كلها، وإلا reconcileWorlds بترجّع دمشق محرّرة
function wipeProgress() {
  if (TEAM.on) { localStorage.removeItem(SAVE); return; } // بالفريق: التقدّم الفردي محفوظ بـ SOLO وما منلمسه
  CLOUD.pause(true); CLOUD.forget(); // الرمز القديم بيضل صالح لمين حافظه؛ هالجهاز بيبلّش جديد
  for (const k of Object.keys(localStorage)) if (CLOUD.PROGRESS_KEYS.test(k)) localStorage.removeItem(k);
}
function armReset(b, ask) {
  let armed = 0; const label = b.textContent;
  b.onclick = () => {
    if (armed) { clearTimeout(armed); wipeProgress(); location.reload(); return; }
    b.textContent = ask; b.classList.add('armed');
    armed = setTimeout(() => { armed = 0; b.textContent = label; b.classList.remove('armed'); }, 4000);
  };
}
armReset($('#d-reset'), 'متأكد؟ اكبس مرة تانية لينمسح كل شي');
armReset($('#freed-again'), 'اكبس مرة تانية لنبلّش من الأول');

// ── الإعدادات: مستويات الصوت + رمز الحفظ
document.querySelectorAll('#dir input[type=range]').forEach((r) => {
  const k = r.dataset.vol; r.value = Math.round(VOL.raw(k) * 100); r.style.setProperty('--v', r.value + '%');
  r.oninput = () => { r.style.setProperty('--v', r.value + '%'); VOL.set(k, r.value / 100); if (VOL.get('off')) VOL.set('off', 0); };
  r.onchange = () => { if (k === 'sfx') sfx('ok', 0.5); };
});
function renderCode(msg) {
  const c = CLOUD.code(), box = $('#d-cloud');
  box.innerHTML = c
    ? `<b class="code" dir="ltr">${CLOUD.pretty(c)}</b><button class="btn small" id="cl-copy">انسخ</button><small>${msg || 'اكتب هالرمز على أي جهاز وكمّل من نفس المكان.'}</small>`
    : `<button class="btn small" id="cl-new">اعمل رمز</button><input id="cl-in" dir="ltr" maxlength="9" placeholder="ABCD-2345" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="رمز الحفظ"><button class="btn small" id="cl-go">كمّل</button><small>${msg || 'الرمز بيحفظ تقدّمك أونلاين. إذا عندك رمز اكتبه وكمّل.'}</small>`;
  if (c) $('#cl-copy').onclick = async () => { sfx('click', 0.4); try { await navigator.clipboard.writeText(CLOUD.pretty(c)); renderCode('انتسخ ✓'); } catch (e) { renderCode('اكتبه عندك: ' + CLOUD.pretty(c)); } };
  else {
    $('#cl-new').onclick = async () => { sfx('click', 0.4); try { await CLOUD.create(); renderCode(); } catch (e) { renderCode('ما في نت هلأ. جرّب بعد شوي.'); } };
    $('#cl-go').onclick = async () => { sfx('click', 0.4); try { await CLOUD.restore($('#cl-in').value); location.reload(); } catch (e) { renderCode(e.message === 'not_found' ? 'هالرمز مو موجود. تأكّد من الأحرف.' : 'ما في نت هلأ. جرّب بعد شوي.'); } };
  }
}

// ───────────────────────── دخول المحافظة 3D (نفس كود خريطة المدير) ─────────────────────────
let isl = null; let islRegistry = null;
const routeBtn = document.createElement('button'); routeBtn.className = 'btn small'; routeBtn.textContent = '✨ خط نور'; routeBtn.hidden = true;
routeBtn.onclick = async () => { const iso = isl && isl.active; if (!iso) return; await leaveIsland(); openPanel(iso); };
function campaignStations(iso) {
  const p = P[iso], g = p.g, s = S.prov[iso]; const n = g.missions.length;
  const ang0 = Math.atan2(p.cz, p.cx) + Math.PI;
  return g.missions.map((m, i) => {
    const real = islRegistry && islRegistry.games.find((x) => x.gov === iso && x.mission === i);
    let x, z;
    if (real && real.at) [x, z] = proj(...real.at);
    else { const a = ang0 + (i / n) * Math.PI * 2; const r = 0.5 + 0.08 * (i % 2); x = p.cx + Math.cos(a) * r; z = p.cz + Math.sin(a) * r; }
    let done = i < s.m.length, cur = i === s.m.length && s.st === 1, stars = done ? s.m[i] : 0, who;
    // جماعي: أي مهمة غير منجزة بمحافظة مفتوحة بتنلعب، وبنشوف مين داخل عليها
    if (TEAM.on) { const d = teamDone(iso)[i]; done = !!d; stars = d ? d.s : 0; cur = !done && s.st >= 1; who = playersAt(iso, i).filter((x) => x.pid !== TEAM.pid); }
    const state = done ? 'done' : cur ? 'cur' : 'lock';
    return { x, z, num: i + 1, title: m.t, sub: SKILL[m.s], skill: SKILL[m.s], state, stars, who,
      onClick: () => {
        if (state === 'lock') { sfx('err', 0.4); toast(TEAM.on ? '🔒 بتنفتح لما الفريق يقرّب منها' : '🔒 خلّص المهمة ' + (s.m.length + 1) + ' أولاً'); return; }
        startArena(iso, i);
      } };
  });
}
async function enterIsland(iso) {
  if (!isl || isl.active) return;
  closePanel(); hideDragHand(); document.body.classList.add('on-island');
  islRegistry = await loadRegistry();
  const s = S.prov[iso];
  routeBtn.hidden = !(s.st === 2 && ROUTES.some((r, i) => r.a === iso && routeAvailable(i)));
  const world = islRegistry.worlds && islRegistry.worlds[iso];
  // طلب المستخدم 21:35: الضغط على محافظة بيفوّتك على عالمها مباشرة (بلا محطات الجزيرة)
  // جماعي: منبيّن محطات الجزيرة (مين داخل وين + أي لعبة بأي ترتيب)، والعالم من زر 🌐
  if (world) { document.body.classList.remove('on-island'); return enterCampaignWorld(iso, world); }
  const st = campaignStations(iso);
  if (TEAM.on) setAt({ gov: iso, mission: null });
  await isl.enter(iso, st, { title: P[iso].g.name + ' · ' + (TEAM.on ? Object.keys(teamDone(iso)).length : s.m.length) + '/' + st.length, onWorld: world ? () => enterCampaignWorld(iso, world) : null });
}
async function leaveIsland(quick) {
  if (!isl || !isl.active) return;
  const iso = isl.active; await isl.exit(quick); isl.setVisible(false); document.body.classList.remove('on-island'); syncAll(false);
  if (TEAM.on) setAt(null);
  if (!quick) { const p = P[iso]; flyTo(p.cx, p.cz, 14, 1.1); }
}
function enterCampaignWorld(iso, path) {
  const p = P[iso]; try { localStorage.setItem('radaa.introSeen', '1'); } catch (e) {}
  sfx('field', 0.8, 0.8); busyN++;
  flyTo(p.cx, p.cz, 1.2, 1.1, 0.6, 1.1).then(() => {
    busyN--;
    if (TEAM.on) { setAt({ gov: iso, mission: null, world: true }); watchWorld(iso); }
    openWorld(path, 'عالم ' + p.g.name, (d) => {
      const g = islRegistry.games.find((x) => x.gov === iso && x.mid !== undefined && String(x.mid) === String(d.mission)) || islRegistry.games.find((x) => x.gov === iso && x.mission === d.mission);
      const idx = g && typeof g.mission === 'number' ? g.mission : -1;
      const stars = Math.max(1, Math.min(3, +d.stars || 3));
      if (idx < 0 || idx >= p.g.missions.length) return;
      if (TEAM.on) { teamFinish(iso, idx, stars); return; }
      // نحفظ الفوز فوراً (حتى لو اللاعب سكّر التطبيق جوّا العالم)، ونطبّقه بالترتيب لما يطلع
      const s = S.prov[iso]; s.ex = s.ex || {}; s.ex[idx] = Math.max(s.ex[idx] || 0, stars); save();
    }, () => busyRun(async () => {
      clearInterval(worldWatch);
      if (isl && isl.active) { await isl.exit(true); isl.setVisible(false); }
      document.body.classList.remove('on-island'); syncAll(false);
      if (TEAM.on) setAt(null);
      await flyTo(p.cx, p.cz, 14, 1.1);
      reconcileWorlds();
      const s = S.prov[iso], ex = (S.prov[iso].ex = S.prov[iso].ex || {});
      // كل فوز جديد بالترتيب بيمرّ على finishMission (بطاقة الاكتشاف + التحرير)
      while (ex[s.m.length] !== undefined && s.st >= 1 && s.m.length < p.g.missions.length) { const i = s.m.length, st = ex[i]; delete ex[i]; await finishMission(iso, i, st); }
      for (const i in ex) if (+i < s.m.length) { s.m[i] = Math.max(s.m[i], ex[i]); delete ex[i]; }
      save();
    }));
  });
}

// ───────────────────────── اللعب الجماعي ─────────────────────────
// الفوز مشترك: أي مهمة يخلّصها أي لاعب بتنحسب للفريق. المحافظة بتتحرر لما تخلص كل مهامها وتكون اللي قبلها محررة.
// إذا اللاعبين أكتر من الألعاب المفتوحة بالمحافظة الحالية، بتنفتح ألعاب المحافظة اللي بعدها كمان.
const CHAIN = ['SYR-ID', 'SYR-HL', 'SYR-HM', 'SYR-HI', 'SYR-DI'];
const teamDone = (iso) => (TEAM.state && TEAM.state.done && TEAM.state.done[iso]) || {};
const doneCount = (iso) => Object.keys(teamDone(iso)).filter((k) => +k < GOV[iso].missions.length).length;
function teamTargets(st) {
  const n = Math.max(1, st.players.length); const out = {}; let prevLib = true, open = 0, opened = 0;
  for (const iso of CHAIN) {
    const total = GOV[iso].missions.length, cnt = doneCount(iso);
    let v;
    if (cnt >= total && prevLib) v = 2;
    else { v = open === 0 || open < n || cnt > 0 || (n > 1 && opened < 2) ? 1 : 0; prevLib = false; if (v === 1) { open += total - cnt; opened++; } }
    out[iso] = v;
  }
  return out;
}
const libQ = []; let libBusy = false;
const until = (f) => new Promise((r) => { const t = () => (f() ? r() : setTimeout(t, 600)); t(); });
async function runLibQueue() {
  if (libBusy) return; libBusy = true;
  while (libQ.length) {
    await until(() => started && !gameShown() && !anyOverlay());
    const iso = libQ.shift();
    if (S.prov[iso].st === 2) continue;
    if (isl && isl.active) await leaveIsland(true);
    await revealRewards(iso);
    await liberate(iso);
  }
  libBusy = false;
  if (TEAM.state) teamApply(TEAM.state);
}
let teamReady = false;
function teamApply(st) {
  if (!TEAM.on || !teamReady) return;
  const tg = teamTargets(st);
  let changed = false;
  CHAIN.forEach((iso, ci) => {
    const pv = S.prov[iso], g = GOV[iso], d = teamDone(iso);
    const m = []; for (let i = 0; i < g.missions.length && d[i]; i++) m.push(d[i].s);
    if (m.length !== pv.m.length) changed = true; pv.m = m;
    const prevIso = CHAIN[ci - 1];
    const prevPending = prevIso && tg[prevIso] === 2 && S.prov[prevIso].st < 2;
    if (tg[iso] === 2 && pv.st < 2) { if (!libQ.includes(iso)) libQ.push(iso); }
    else if (tg[iso] === 1 && pv.st === 0 && !prevPending && !libQ.length && !libBusy) {
      pv.st = 1; const p = P[iso]; if (p) { shockwave(p.cx, p.cz, 0xff3b4e, 3, 1); transition(iso, 1, p.cx, p.cz, 1.2).then(() => syncAll(false)); }
      if (started) hint(`👥 ${g.name} انفتحت للفريق`, 3500);
    }
  });
  // للعوالم: prov[iso].team = { done: {رقم المهمة: نجوم} } بالجماعي فقط (أي ترتيب + المخلّص بينعاد)
  for (const iso of CHAIN) { const d = teamDone(iso), o = {}; for (const k in d) o[k] = d[k].s; S.prov[iso].team = { done: o }; }
  S.sparks = CHAIN.reduce((a, iso) => a + Object.values(teamDone(iso)).reduce((b, x) => b + (x.s || 0), 0), 0);
  save(); renderHUD();
  if (isl && isl.active) { const sts = campaignStations(isl.active); if (changed || isl._sig !== sigOf(sts)) { isl._sig = sigOf(sts); isl.refresh(sts); } else isl.updateWho(sts.map((x) => x.who)); isl.setTitle(GOV[isl.active].name + ' · ' + doneCount(isl.active) + '/' + GOV[isl.active].missions.length); }
  // نقاط اللاعبين فوق أسماء المحافظات
  for (const iso of CHAIN) { const p = P[iso]; if (!p) continue; let w = p.el.querySelector('.who'); const ps = playersAt(iso).filter((x) => x.pid !== TEAM.pid); if (!ps.length) { w && w.remove(); continue; } if (!w) { w = document.createElement('span'); w.className = 'who'; p.el.appendChild(w); } w.innerHTML = ps.map((x) => `<i style="background:${x.color}" title="${x.name.replace(/"/g, '')}"></i>`).join(''); }
  if (libQ.length) runLibQueue();
}
const sigOf = (sts) => sts.map((x) => x.state + x.stars).join(',');
function teamFinish(iso, idx, stars) {
  const st = TEAM.state; if (!st) return;
  const d = st.done[iso] || (st.done[iso] = {});
  const first = !d[idx];
  if (first) d[idx] = { s: stars, by: TEAM.pid }; else d[idx].s = Math.max(d[idx].s, stars);
  const all = CHAIN.every((k) => doneCount(k) >= GOV[k].missions.length);
  sendDone(iso, idx, stars, all);
  if (first) { const from = cityScreen(iso); flyRes(GOV[iso].res, stars, from); if (isl && isl.active === iso) { const sp = isl.stationPos(idx); if (sp) burst(sp.clone().setY(sp.y + 0.4), 0xffd36b, 50); } }
  teamApply(st);
}
function teamWinToast(d) {
  if (d.pid === TEAM.pid || !TEAM.state) return;
  const p = TEAM.state.players.find((x) => x.pid === d.pid); if (!p) return;
  teamNotify(p, `${p.name} ✓ ${GOV[d.gov].name} ${d.mission + 1} ${'★'.repeat(d.stars)}`);
}
async function teamStart(st) {
  // نحفظ اللعب الفردي جانباً، والفريق بيبلّش من خريطة جديدة
  if (localStorage.getItem(SOLO) === null) localStorage.setItem(SOLO, localStorage.getItem(SAVE) || '');
  const fresh = !Object.values(st.done || {}).some((x) => Object.keys(x).length);
  S = freshState(); S.seen = !fresh;
  for (const p of Object.values(P)) if (p.pillar) { mapRoot.remove(p.pillar); p.pillar = null; }
  await initAudio().catch(() => {});
  $('#intro').classList.remove('show'); closePanel();
  if (isl && isl.active) await leaveIsland(true);
  await mapReady;
  if (fresh) await fall();
  else {
    const tg = teamTargets(st);
    for (const iso of CHAIN) { S.prov[iso].st = tg[iso]; }
    ROUTES.forEach((r, i) => { if (r.main && S.prov[r.a].st === 2) S.routes[i] = true; });
    for (const iso of CHAIN) if (S.prov[iso].st === 2) for (const r of GOV[iso].rewards) if (!S.tools.find((t) => t.n === r.n)) S.tools.push({ ...r, from: GOV[iso].name });
    syncAll(); await flyTo(-1.5, -0.5, innerHeight > innerWidth ? 30 : 22, 1.4);
  }
  started = true; controls.enabled = true; teamReady = true;
  teamApply(st);
  hint('👥 العبوا سوا: كل واحد بياخد لعبة', 5000);
}
let worldWatch = 0;
function watchWorld(iso) {
  clearInterval(worldWatch);
  const norm = (p) => decodeURIComponent(p).replace(/\/index(\.html)?$/, '').replace(/\.html$/, '').replace(/\/$/, '');
  let last = '';
  worldWatch = setInterval(() => {
    if (!TEAM.on || !gameShown()) return;
    const locs = [];
    try { const w = $('#game-frame').contentWindow; locs.push(w.location); w.document.querySelectorAll('iframe').forEach((f) => { try { locs.push(f.contentWindow.location); } catch (e) {} }); } catch (e) { return; }
    let found = null;
    for (const g of (islRegistry ? islRegistry.games : []).filter((x) => x.gov === iso && typeof x.mission === 'number')) {
      const [f, h] = g.path.split('#'); const want = norm(new URL('games/' + f, location.href).pathname);
      if (locs.some((l) => norm(l.pathname) === want && (!h || l.hash === '#' + h))) { found = g.mission; break; }
    }
    const key = String(found);
    if (key !== last) { last = key; setAt({ gov: iso, mission: found, world: found === null }); }
  }, 1500);
}

// ───────────────────────── الخاتمة ─────────────────────────
async function finale() {
  hint('سيلك لينك رجع يشتغل… أول رسالة بتطلع من سوريا للعالم من عشر سنين', 6000);
  await flyTo(0, 0.5, 26, 2);
  for (const o of routeObjs) if (S.routes[o.i]) { o.mat.uniforms.uCol.value.set(0xffffff); }
  shockwave(P['SYR-DI'].cx, P['SYR-DI'].cz, 0xffffff, 30, 3.5); sfx('win', 0.9); shake = 0.4;
  await wait(1.6); celebrateVictory();
}

function celebrateVictory() {
  hideHint();
  const v = $('#victory'); v.classList.add('show'); sfx('win', 0.9); if (window.RADAA_SFX) { window.RADAA_SFX.play('crowd', { vol: 0.6, delay: 0.4 }); window.RADAA_SFX.play('zag', { vol: 0.5, delay: 1.2 }); }
  v.querySelector('.team-final')?.remove();
  if (TEAM.on && TEAM.state) { sendFinished(); const f = document.createElement('div'); f.className = 'team-final'; f.innerHTML = '⏱ زمن الفريق ' + fmt(elapsed()) + '<br>' + TEAM.state.players.map((x) => `<span class="tp" style="--c:${x.color}"><i>${(x.name || '؟')[0]}</i>${x.name.replace(/</g, '')} · ${x.wins || 0} ✓</span>`).join(''); v.querySelector('p').after(f); }
  for (const k of ['SYR-ID', 'SYR-HL', 'SYR-HM', 'SYR-HI', 'SYR-DI']) { const p = P[k]; setTimeout(() => { shockwave(p.cx, p.cz, 0x3dff9a, 6, 1.6); burst(new THREE.Vector3(p.cx, TOP + 0.6, p.cz), 0xffd36b, 60); }, 300 + Math.random() * 1200); }
  $('#victory-ok').onclick = () => { v.classList.remove('show'); sfx('click', 0.4); showFreed(); };
}
// بعد الخاتمة (وبعد أي إعادة تحميل): شارة صغيرة ثابتة «سوريا تحرّرت ✓» + «العب من جديد» (نفس «ابدأ من الصفر»)
function showFreed() { document.body.classList.toggle('freed', !DIRECTOR && !TEAM.on && litCount() >= 5); }
$('#freed-again').onclick = () => { sfx('click', 0.4); localStorage.removeItem(SAVE); location.reload(); };

// ───────────────────────── المقدمة: سقوط النور ─────────────────────────
let started = false;
let targetY = 0;
let director = null;
let mapReadyResolve; const mapReady = new Promise((r) => (mapReadyResolve = r));
const INTRO = [
  ['سوريا خلّصت «سيلك لينك»: ألياف ضوئية ربطت كل المدن ببعضها وبالعالم.', 'silk'],
  ['2034. ذكاء اصطناعي خارق عمل فيروس اسمه زيرو. وقّف سيلك لينك وطفّى كل جهاز.', 'red'],
  ['عشر سنين والآلة عم تفكّر عن الناس، لحد ما نسيوا كيف بيفكّروا.', 'year'],
  ['2044. ضل عقل واحد شغّال: عقلك. جدّك ربّاك بين التروس مو الشاشات، وتركلك خريطة سيلك لينك.', ''],
  ['زيرو حطّ تحدّياته على طول الخط. حلّها، ورجّع سيلك لينك من إدلب للشام.', ''],
]
// عدّاد السنين يقلب من 2034 إلى 2044 (يفسّر الفجوة بصرياً)
function yearFlip(el) {
  const y = document.createElement('div'); y.className = 'year-flip'; y.textContent = '2034'; el.appendChild(y);
  let n = 2034; const t = setInterval(() => { n++; y.textContent = n; if (n >= 2044) { clearInterval(t); y.classList.add('done'); } }, 110);
}
async function intro() {
  const fresh = !S.seen;
  // القصة العامة (2034/2044) بتنحكى مرة وحدة: العوالم بتتخطاها إذا radaa.introSeen = '1'
  const introSeen = () => { try { localStorage.setItem('radaa.introSeen', '1'); } catch (e) {} };
  if (!fresh || Object.values(S.prov).some((p) => p.m && p.m.length)) introSeen();
  if (!fresh && !urlRoom() && !teamSaved()) $('#intro').classList.add('quick');
  const lines = $('#intro-lines');
  if (fresh) {
    // قبل السقوط: سوريا مضاءة
    for (const p of Object.values(P)) { p.mat.uniforms.uFrom.value = 2; p.mat.uniforms.uTo.value = 2; }
    lines.innerHTML = '<p class="silk">سوريا · 2031</p>';
    mapReady.then(() => { $('#intro-go').classList.add('ready'); if (!PERF.slowNet) loadFilm('intro').catch(() => {}); });
  } else {
    lines.innerHTML = `<p>أهلين يا مهندس النور. ${litCount()} من 5 محافظات محرّرة.</p>`;
    $('#intro-go').textContent = '🧠 تابع فردي'; mapReady.then(() => $('#intro-go').classList.add('ready'));
  }
  const room = urlRoom(), sv = teamSaved();
  if (room || sv) $('#intro-team').textContent = room && (!sv || sv.code !== room) ? '👥 انضم للفريق' : '👥 تابع مع الفريق';
  mapReady.then(() => $('#intro-team').classList.add('ready'));
  $('#intro-team').onclick = async () => { await initAudio().catch(() => {}); sfx('click', 0.5); openLobby(room); };
  if (room && (!sv || room !== sv.code)) mapReady.then(() => setTimeout(() => { if (!TEAM.on && !started) openLobby(room); }, 600));
  await mapReady;
  const go = $('#intro-go').onclick = async () => {
    if (teamSaved() || urlRoom()) leaveTeam();
    initAudio().catch(() => {}); // بلا انتظار: ملفات الصوت بتلحق، والزر بيستجيب فوراً
    $('#intro').classList.remove('show'); sfx('click', 0.5);
    // أول مرة: الانترو، وبعده قصة الخريطة القصيرة. الفيديو ما اشتغل؟ القصة كاملة مرسومة بالخريطة نفسها
    if (fresh) await prologue((await playFilm('intro')) !== 'none'); else { await homeView(1.8); }
    introSeen();
    started = true; controls.enabled = true; scheduleRaid(); showFreed();
    const red = Object.keys(S.prov).find((k) => S.prov[k].st === 1);
    if (fresh) hint('اضغط على إدلب لتبلّش', 6000);
    else if (red) hint(`${GOV[red].name} ناطرتك`, 4000);
    if (early && S.prov[early] && S.prov[early].st > 0) { hideHint(); onProvince(early); } early = null;
  };
  // لاعب راجع (مثلاً بعد فوز أو تحديث تلقائي): بلا بطاقة فردي/جماعي، بيكمل مباشرة. الجماعي من ⚙ الإعدادات
  if (!fresh && !room && !sv) { addEventListener('pointerdown', () => initAudio().catch(() => {}), { once: true }); go(); }
  // طلب المستخدم (21/12 09:39): اللي بلّش جماعي بيضل جماعي بلا سؤال (بعد فوز أو تحديث تلقائي)؛ الفردي بس من ⚙ الإعدادات
  else if (sv && (!room || room === sv.code)) { addEventListener('pointerdown', () => initAudio().catch(() => {}), { once: true }); $('#intro').classList.remove('show'); openLobby(sv.code); }
}
// ───────────────────────── المقدمة السينمائية: قصة سيلك لينك وزيرو، ثم أول مواجهة مع زيرو ─────────────────────────
// 2031 سيلك لينك يربط المدن والناس تحكي → 2034 عين زيرو تفتح وتقطع الخطوط وتُطفئ سوريا → عشر سنين صمت
// → 2044 نبضة دافئة في إدلب وخريطة الجدّ الورقية → زيرو يتحدّاك بأول سؤال (تروس) → إدلب حمراء
const CHAT = [['SYR-HL', 'صباح الخير يا شام 👋'], ['SYR-DI', 'وصلت الصورة؟ 📷'], ['SYR-HI', '😂😂😂'], ['SYR-HM', 'النواعير عم تسلّم 💧'], ['SYR-ID', 'طلع الزيت الجديد 🫒']];
let pSkip = false;
const pwait = (sec) => new Promise((r) => { const t0 = performance.now(); (function k() { if (pSkip || performance.now() - t0 >= sec * 1000) r(); else requestAnimationFrame(k); })(); });
function pEl(cls, html, parent = $('#prologue')) { const e = document.createElement('div'); e.className = cls; if (html !== undefined) e.innerHTML = html; parent.appendChild(e); return e; }
function cap(year, text) { const c = $('#pro-cap'); c.classList.remove('on'); void c.offsetWidth; c.innerHTML = `<b>${year}</b><span>${text}</span>`; c.classList.add('on'); }
const mainRoutes = () => routeObjs.filter((o) => o && o.r.main);
// منظر الخريطة للاعب الراجع: بالطول منتوسّط المحافظات الخمس (كانت دمشق تطلع برّا الشاشة)
function homeView(dur) { if (innerHeight <= innerWidth) return flyTo(-1.5, -0.5, 22, dur); const C5 = CHAIN.map((k) => P[k]); return flyTo(C5.reduce((a, p) => a + p.cx, 0) / 5, C5.reduce((a, p) => a + p.cz, 0) / 5, 34, dur); }
// afterFilm: الانترو حكى عن سيلك لينك والعشر سنين، فمنبلّش من لحظة ما زيرو بيطفّي الخريطة
async function prologue(afterFilm) {
  pSkip = false;
  const pro = $('#prologue'); pro.innerHTML = ''; pro.classList.add('show'); document.body.classList.add('in-prologue');
  pEl('pro-bar top'); pEl('pro-bar bot'); pEl('pro-cap'); pro.lastChild.id = 'pro-cap';
  const skip = pEl('pro-skip', 'تخطّى ⏭'); skip.onclick = () => { pSkip = true; sfx('click', 0.4); };
  $('#labels').style.opacity = 0; syncMotesAs(2);
  // ── 2031: سيلك لينك
  const C5 = ['SYR-ID', 'SYR-HL', 'SYR-HM', 'SYR-HI', 'SYR-DI'].map((k) => P[k]); const cx5 = C5.reduce((a, p) => a + p.cx, 0) / 5, cz5 = C5.reduce((a, p) => a + p.cz, 0) / 5;
  if (innerHeight > innerWidth) await flyTo(cx5, cz5, 34, 1.4); else await flyTo(0, 0.5, 26, 1.4);
  for (const o of mainRoutes()) { o.mesh.visible = true; o.mat.uniforms.uCol.value.set(0x66ffd0); o.mat.uniforms.uState.value = 2; o.mat.uniforms.uProg.value = 0; }
  if (!afterFilm) { cap('2031', 'سيلك لينك: ضو بيربط سوريا ببعضها وبالعالم'); sfx('field', 0.5, 1.3); }
  await new Promise((r) => tween(pSkip ? 0.01 : afterFilm ? 0.6 : 1.6, (e) => { for (const o of mainRoutes()) o.mat.uniforms.uProg.value = e; }, r));
  for (const o of mainRoutes()) o.mat.uniforms.uState.value = 3;
  const OFF = { 'SYR-HL': [70, -30], 'SYR-ID': [-90, -40], 'SYR-HM': [-110, 10], 'SYR-HI': [100, 20], 'SYR-DI': [-70, 50] };
  const bubbles = (afterFilm ? [] : CHAT).map(([iso, t], i) => { const b = pEl('pro-chat', t); const [x, y] = cityScreen(iso); const k = Math.min(1, innerWidth / 900); b.style.left = Math.max(70, Math.min(innerWidth - 70, x + OFF[iso][0] * k)) + 'px'; b.style.top = Math.max(innerHeight * 0.14, y + OFF[iso][1] * k) + 'px'; b.style.animationDelay = i * 0.35 + 's'; return b; });
  if (!afterFilm) await pwait(3.2);
  // ── 2034: زيرو
  const eye = pEl('pro-eye', '<i></i>'); sfx('glitch', 0.9); shake = 0.25;
  cap('2034', 'ذكاء اصطناعي عمل فيروس: زيرو');
  await pwait(1.2);
  const glyph = '░▒▓█01<>#';
  bubbles.forEach((b, i) => setTimeout(() => { b.classList.add('hack'); b.textContent = Array.from({ length: 9 }, () => glyph[(Math.random() * glyph.length) | 0]).join(''); }, i * 140));
  for (const o of mainRoutes()) o.mat.uniforms.uCol.value.set(0xff2a44);
  await pwait(1.1);
  const D = P['SYR-DI'];
  sfx('boom', 0.6, 0.5); shake = 0.5; shockwave(D.cx, D.cz, 0xff2a44, 30, 3.2);
  for (const o of mainRoutes()) o.mesh.visible = false;
  bubbles.forEach((b) => b.remove());
  for (const p of Object.values(P)) { const u = p.mat.uniforms; u.uFrom.value = 2; u.uTo.value = 0; u.uCenter.value.set(D.cx, D.cz); u.uR.value = 30; u.uMix.value = 0; }
  const darkT = tween(pSkip ? 0.01 : 2.6, (e) => { for (const p of Object.values(P)) p.mat.uniforms.uMix.value = e; groundMat.uniforms.uLit.value = 1 - e; }, null, easeOut);
  cap('2034', 'وقّف سيلك لينك… وطفّى كل جهاز');
  await pwait(2.6); eye.classList.add('away');
  // ── عشر سنين
  if (!afterFilm) {
    const yr = pEl('pro-year', '2034'); let n = 2034;
    cap('', 'عشر سنين والآلة عم تفكّر عن الناس… لحد ما نسيوا كيف بيفكّروا');
    await new Promise((r) => { const t = setInterval(() => { n++; yr.textContent = n; if (pSkip || n >= 2044) { clearInterval(t); yr.textContent = '2044'; r(); } }, 230); });
    yr.classList.add('done'); await pwait(1.1); yr.remove();
  }
  setTimeout(() => eye.remove(), afterFilm ? 1200 : 0);
  S.seen = true; save();
  for (const p of Object.values(P)) { const u = p.mat.uniforms; u.uFrom.value = 0; u.uTo.value = 0; u.uMix.value = 1; }
  syncAll();
  for (const p of Object.values(P)) if (S.prov[p.iso].st === 1) { p.mat.uniforms.uFrom.value = 0; p.mat.uniforms.uTo.value = 0; }
  syncMotes();
  // ── 2044: نبضة في إدلب + خريطة الجدّ
  const I = P['SYR-ID'];
  await flyTo(I.cx, I.cz + 1, innerHeight > innerWidth ? 22 : 14, pSkip ? 0.3 : 1.8);
  cap('2044', 'ضل عقل واحد عم يفكّر: عقلك');
  const beat = setInterval(() => { shockwave(I.cx, I.cz, 0xffb347, 2.2, 1.1); }, 900); shockwave(I.cx, I.cz, 0xffb347, 2.2, 1.1);
  await pwait(1.8);
  const paper = pEl('pro-paper', `<svg viewBox="0 0 300 200" direction="ltr" aria-hidden="true">
    <path class="pp-route" d="M70 22 C90 30 110 30 128 40 S120 80 130 95 S140 130 125 150 S110 175 96 186"/>
    <g class="pp-dots"><circle cx="70" cy="22" r="4"/><circle cx="128" cy="40" r="4"/><circle cx="130" cy="95" r="4"/><circle cx="125" cy="150" r="4"/><circle cx="96" cy="186" r="5"/></g>
    <text x="80" y="18">باب الهوى</text><text x="138" y="44">حلب</text><text x="140" y="99">حماة</text><text x="135" y="154">حمص</text><text x="106" y="192">دمشق</text>
    <text class="pp-title" x="292" y="40" text-anchor="end">SILK LINK</text>
    <text class="pp-note" x="292" y="150" text-anchor="end">لحفيدي:</text><text class="pp-note" x="292" y="172" text-anchor="end">رجّعه.</text><text class="pp-sign" x="292" y="192" text-anchor="end">— جدّك</text></svg>`);
  sfx('drop', 0.5);
  await pwait(3.6); clearInterval(beat);
  paper.style.animation = 'none'; paper.style.opacity = 1; paper.style.transform = 'translate(-50%, -50%) rotate(-4deg)'; void paper.offsetWidth; paper.classList.add('away'); setTimeout(() => paper.remove(), 700);
  $('#pro-cap').classList.remove('on');
  // ── أول مواجهة: زيرو يختبر العقل البشري (سؤال تروس يُفهم بالنظر)
  if (!pSkip) await zeroDuel();
  await pwait(0.4);
  pro.classList.remove('show'); pro.innerHTML = ''; document.body.classList.remove('in-prologue');
  $('#labels').style.transition = 'opacity 1s'; $('#labels').style.opacity = 1;
  sfx('field', 0.7); shockwave(I.cx, I.cz, 0xff3b4e, 4, 1.4);
  await transition('SYR-ID', 1, I.cx, I.cz, 1.4);
  syncAll(false);
}
function gearPath(r, teeth) { let d = ''; for (let i = 0; i < teeth * 2; i++) { const a = (i / (teeth * 2)) * Math.PI * 2, rr = i % 2 ? r * 0.84 : r; d += (i ? 'L' : 'M') + (Math.cos(a) * rr).toFixed(1) + ' ' + (Math.sin(a) * rr).toFixed(1); } return d + 'Z'; }
function zeroDuel() {
  return new Promise((res) => {
    const pro = $('#prologue');
    const d = pEl('pro-duel', `<div class="zd-eye"><i></i></div><div class="zd-say" id="zd-say"></div>
      <svg class="zd-gears" viewBox="-110 -60 220 120"><g transform="translate(-46 0)"><g class="g1"><path d="${gearPath(36, 10)}"/><circle r="8"/></g></g>
      <g transform="translate(36 0)"><g class="g2"><path d="${gearPath(48, 13)}"/><circle r="17"/></g><text class="q" y="9">؟</text></g>
      <path class="arr" d="M-70 -46 A32 32 0 0 1 -22 -46" /><path class="arr-h" d="M-22 -46 l-8 -5 l1 9z"/></svg>
      <div class="zd-btns"><button class="btn big" data-a="cw">↻</button><button class="btn big" data-a="ccw">↺</button></div>`, pro);
    const say = (t) => { const z = $('#zd-say'); z.textContent = ''; let i = 0; const k = setInterval(() => { z.textContent = t.slice(0, ++i); if (i >= t.length) clearInterval(k); }, 35); };
    sfx('glitch', 0.6, 1.4);
    say('عقل بشري؟ مستحيل. إذا هاد دار هيك… هداك لوين بيدور؟');
    d.querySelectorAll('.zd-btns button').forEach((b) => b.onclick = () => {
      if (b.dataset.a === 'ccw') {
        sfx('win', 0.7); d.classList.add('right'); d.querySelector('.zd-btns').remove();
        say('…صح. لسا في حدا بيفكّر. لاقيني بدمشق، إذا وصلت.');
        setTimeout(() => { d.remove(); res(); }, 3200);
      } else { sfx('err', 0.6); d.classList.remove('wrong'); void d.offsetWidth; d.classList.add('wrong'); say('هههه… متل الباقيين. فكّر: الترسين متعشّقين.'); }
    });
  });
}
async function fall() {
  $('#labels').style.opacity = 0;
  // الكاميرا عالية فوق سوريا المضاءة
  syncMotesAs(2);
  await flyTo(0, 0.5, 30, 1.2);
  await wait(0.6);
  const D = P['SYR-DI'];
  sfx('glitch', 0.9); sfx('boom', 0.6, 0.5); shake = 0.5;
  shockwave(D.cx, D.cz, 0xb026ff, 30, 3.2);
  const R = 30;
  for (const p of Object.values(P)) { const u = p.mat.uniforms; u.uFrom.value = 2; u.uTo.value = 0; u.uCenter.value.set(D.cx, D.cz); u.uR.value = R; u.uMix.value = 0; }
  await new Promise((res) => tween(3.2, (e) => { for (const p of Object.values(P)) p.mat.uniforms.uMix.value = e; groundMat.uniforms.uLit.value = 1 - e; }, res, easeOut));
  S.seen = true; save();
  for (const p of Object.values(P)) { const u = p.mat.uniforms; u.uFrom.value = 0; u.uTo.value = 0; u.uMix.value = 1; }
  syncAll();
  for (const p of Object.values(P)) if (S.prov[p.iso].st === 1) { p.mat.uniforms.uFrom.value = 0; p.mat.uniforms.uTo.value = 0; }
  syncMotes();
  $('#labels').style.transition = 'opacity 1s'; $('#labels').style.opacity = 1;
  await wait(0.8);
  const I = P['SYR-ID'];
  await flyTo(I.cx, I.cz + 1, innerHeight > innerWidth ? 24 : 15, 1.8);
  sfx('field', 0.7); shockwave(I.cx, I.cz, 0xff3b4e, 4, 1.4);
  await transition('SYR-ID', 1, I.cx, I.cz, 1.4);
  syncAll(false);
}
function syncMotesAs(v) { if (!motes) return; const a = motes.geometry.attributes.aState; a.array.fill(v); a.needsUpdate = true; }

// ───────────────────────── الحلقة ─────────────────────────
function onResize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  if (motes) motes.material.uniforms.uPix.value = renderer.getPixelRatio();
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); labelRenderer.setSize(innerWidth, innerHeight);
  bloom.resolution.set(innerWidth / 2, innerHeight / 2);
  for (const p of Object.values(P)) for (const b of p.borders) b.material.resolution.set(innerWidth, innerHeight);
  dragLineMat.resolution.set(innerWidth, innerHeight);
}
addEventListener('resize', onResize);
addEventListener('orientationchange', () => { onResize(); setTimeout(onResize, 300); setTimeout(onResize, 800); });
if (window.visualViewport) visualViewport.addEventListener('resize', onResize);
let lastW = innerWidth, lastH = innerHeight;
// إذا تبيّن أثناء اللعب أن الجهاز يتعب، محرّك الجودة ينزل درجة: نطبّقها فوراً
addEventListener('radaa:quality', () => onResize());
let lastFrame = 0;

const tmpT = new THREE.Vector3();
function loop(t = 0) {
  requestAnimationFrame(loop);
  // اللعبة مفتوحة فوق الخريطة: لا نرسم الخريطة خلفها (كان الجهاز يرسم مشهدين معاً)
  if (gameShown() || filmOpen()) { clock.getDelta(); return; }
  // الأجهزة الضعيفة جداً: 30 إطاراً ثابتة أنعم من 60 متقطّعة
  if (PERF.fps < 60) { if (t - lastFrame < 1000 / PERF.fps - 4) return; lastFrame = t; }
  if (innerWidth !== lastW || innerHeight !== lastH) { lastW = innerWidth; lastH = innerHeight; onResize(); }
  const dt = Math.min(clock.getDelta(), 0.05); now += dt;
  for (let i = tweens.length - 1; i >= 0; i--) {
    const t = tweens[i]; const e = Math.min(1, (now - t.t0) / t.dur); t.fn(t.ease(e));
    if (e >= 1) { tweens.splice(i, 1); t.done && t.done(); }
  }
  for (const p of Object.values(P)) {
    const u = p.mat.uniforms; u.uTime.value = now;
    const hv = p.iso === hoverIso && (DIRECTOR || (p.g.main && S.prov[p.iso].st > 0)) ? 1 : 0; u.uHover.value += (hv - u.uHover.value) * 0.15;
    const s = S.prov[p.iso].st;
    p.ring.scale.setScalar(s === 1 ? 1 + 0.25 * Math.sin(now * 5) : s === 0 && u.uAvail.value ? 1 + 0.15 * Math.sin(now * 3) : 1);
  }
  groundMat.uniforms.uTime.value = now; pillarMat.uniforms.uTime.value = now;
  for (const o of routeObjs) o.mat.uniforms.uTime.value = now;
  if (motes) motes.material.uniforms.uTime.value = now;
  for (const s of spinners) s.rotation.x = now * 0.8;
  for (const w of swords) w.rotation.y = now * 0.4;
  if (started && !DIRECTOR) { tickProduction(); updateRaid(dt); }
  if (DIRECTOR && director) director.tick(now);
  if (!DIRECTOR && isl) isl.tick(now);
  updateBursts(dt);
  if (AR.on) drawArena(dt);
  // حدود الحركة
  controls.target.x = THREE.MathUtils.clamp(controls.target.x, -11, 11);
  controls.target.z = THREE.MathUtils.clamp(controls.target.z, -9, 9);
  controls.target.y = targetY;
  controls.update();
  if (shake > 0.001) { tmpT.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(shake); camera.position.add(tmpT); shake *= 0.9; }
  if (PERF.bloom) composer.render(); else renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
  if (shake > 0.001) camera.position.sub(tmpT);
}
let gameEl = null;
function gameShown() { gameEl = gameEl || document.getElementById('game'); return !!gameEl && gameEl.classList.contains('show'); }

// ───────────────────────── منع تكبير الصفحة بالإصبعين (iOS) ─────────────────────────
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 && e.target !== canvas) e.preventDefault(); }, { passive: false });
let lastTouchEnd = 0; document.addEventListener('touchend', (e) => { const t = Date.now(); if (t - lastTouchEnd < 300 && e.target === canvas) e.preventDefault(); lastTouchEnd = t; }, { passive: false });
addEventListener('scroll', () => { if (scrollX || scrollY) scrollTo(0, 0); });

// المحافظة اللي الكاميرا مقرّبة عليها (جزيرة مفتوحة، أو تقريب الكاميرا فوقها): نغمتها بتشتغل، وعلى خريطة سوريا ساكتة
const FIVE_GOV = ['SYR-ID', 'SYR-HL', 'SYR-HM', 'SYR-HI', 'SYR-DI'];
function zoomedGov() {
  if (isl && isl.active) return isl.active;
  if ((DIRECTOR || started) && camera.position.distanceTo(controls.target) < 10.5) {
    let best = null, bd = 3.2;
    for (const k of FIVE_GOV) { const p = P[k]; if (!p) continue; const d = Math.hypot(p.cx - controls.target.x, p.cz - controls.target.z); if (d < bd) { bd = d; best = k; } }
    return best;
  }
  return null;
}
// ───────────────────────── الإقلاع ─────────────────────────
// وقت الفيديو كل أصوات الخريطة بتسكت
if (!DIRECTOR) { initFilm({ onState: (on) => { holdMusic(on); hushAmbience(on); holdLiberation(on); if (on) hideHint(); } }); onGesture(primeFilm); }
initGames({ sfx, onClose: () => { if (TEAM.on) setAt(isl && isl.active ? { gov: isl.active, mission: null } : null); } }); loadRegistry();
{ try { initGovMusic({ frame: $('#game-frame'), songsBase: 'assets/audio/gov/', onActive: (on) => setMusic(on ? null : 'calm'), focus: () => (filmOpen() ? null : zoomedGov()) }); } catch (e) {} try { initAmbience({ frame: $('#game-frame') }); } catch (e) {} Promise.all([mapReady, loadRegistry()]).then(() => setTimeout(() => startNet(netPlan), 1200)); }
initTeam({ sfx, toast, onStart: teamStart, onState: (st) => teamApply(st), onWin: teamWinToast, onLeave: () => location.reload(), total: Object.values(GOV).filter((g) => g.main).reduce((a, g) => a + g.missions.length, 0) });
const vign = document.createElement('div'); vign.className = 'raid-vignette'; document.body.appendChild(vign);
(async () => {
  requestAnimationFrame(loop);
  if (DIRECTOR) $('#intro').classList.remove('show'); else intro();
  HIT.open(); CLOUD.init(); if (!DIRECTOR && !TEAM.on) CLOUD.pull().then((newer) => { if (newer) location.reload(); });
  await buildMap();
  buildRoutes(); buildMotes();
  if (S.seen) syncAll(); else { syncRoutes(); renderHUD(); syncMotesAs(2); for (const p of Object.values(P)) { p.mat.uniforms.uFrom.value = 2; p.mat.uniforms.uTo.value = 2; } }
  camera.position.set(0, 26, 20); controls.target.set(0, 0, 0.5);
  $('#loading').textContent = 'تحميل المعالم…';
  // النت الضعيف: ما منوقّف البداية لحتى تنزل المعالم، بتطلع على الخريطة وقت ما توصل
  const landmarks = buildLandmarks().then(() => { if (!S.seen && !started) for (const p of Object.values(P)) { p.landmark.traverse((o) => { if (o.isMesh && o.userData.base) o.material.color.copy(o.userData.base.color); }); } });
  if (PERF.measureNet) PERF.measureNet();
  await (PERF.slowNet ? Promise.race([landmarks, new Promise((ok) => setTimeout(ok, 1500))]) : landmarks);
  $('#loading').textContent = '';
  mapReadyResolve();
  if (DIRECTOR) {
    director = createDirector({ setTargetY: (y) => { targetY = y; }, scene, P, proj, TOP, DEPTH, flyTo, sfx, $, controls, tween, easeOut, loadGLB, fitHeight, camera, celebrate: (pos) => { burst(pos.clone().setY(pos.y + 0.5), 0xffd36b, 50); shockwave(pos.x, pos.z, 0x3dff9a, 1.6, 1); } });
    started = true; controls.enabled = true; for (const p of Object.values(P)) if (p.pillar) p.pillar.visible = false;
    await director.start();
    if (motes) { const at = motes.geometry.attributes.aState; motes.userData.own.forEach((iso, i) => { at.array[i] = ['SYR-ID', 'SYR-HL', 'SYR-HM', 'SYR-HI', 'SYR-DI'].includes(iso) ? 2 : 0; }); at.needsUpdate = true; }
    document.addEventListener('pointerdown', () => initAudio().catch(() => {}), { once: true });
  }
  if (!DIRECTOR) isl = createIsland({ setTargetY: (y) => { targetY = y; }, scene, P, TOP, DEPTH, flyTo, sfx, controls, tween, easeOut, loadGLB, fitHeight, barBottom: true, backLabel: '↩ الخريطة', barExtra: routeBtn, camera, onBack: () => leaveIsland(), canEnter: (iso) => started && !anyOverlay() && !S.prov[iso].hacked && (S.prov[iso].st === 1 || S.prov[iso].st === 2 || OPEN_NOW.has(iso)), onZoomIn: (iso) => { hideHint(); return enterIsland(iso); } });
  if (!DIRECTOR) {
    const pend = ROUTES.findIndex((r, i) => r.main && routeAvailable(i));
    if (pend >= 0) { const g2 = () => { if (TEAM.on) return; if (!started || anyOverlay() || building) return setTimeout(g2, 700); setTimeout(() => tryBuild(pend, true), 1200); }; g2(); }
    const ready = Object.keys(S.prov).find((k) => S.prov[k].st === 1 && S.prov[k].m.length >= GOV[k].missions.length);
    if (ready) { const tryGo = () => { if (TEAM.on) return; if (!started || anyOverlay()) return setTimeout(tryGo, 700); setTimeout(async () => { await revealRewards(ready); await liberate(ready); }, 1500); }; tryGo(); }
  }
  window.__radaa = { get S() { return S; }, busy: () => busyN > 0 || building, controls, P, startRaid, finishMission, tryBuild, openPanel, enterIsland, leaveIsland, get isl() { return isl; } }; window.__cam = camera;
})();
