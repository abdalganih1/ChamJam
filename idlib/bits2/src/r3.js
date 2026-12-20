// ===== shared WebGL renderer + bloom =====
const R3 = {
  ok: false, perf: false, w: 1, h: 1,
  init(canvas) {
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    } catch (e) { return false; }
    const r = this.renderer;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    this.pmrem = new THREE.PMREMGenerator(r);
    this.env = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.composer = new EffectComposer(r);
    this.rp = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
    this.composer.addPass(this.rp);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.85, 0.55, 0.62);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.ok = true; this.resize(); return true;
  },
  setPerf(p) { this.perf = p; this.bloom.enabled = !p; this.resize(); },
  resize() {
    if (!this.ok) return;
    const w = innerWidth, h = innerHeight; this.w = w; this.h = h;
    const dpr = Math.min(devicePixelRatio || 1, this.perf ? 1.25 : 2);
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr); this.composer.setSize(w, h);
    this.bloom.resolution.set(Math.floor(w * dpr / 2), Math.floor(h * dpr / 2));
  },
  render(scene, cam) {
    if (!this.ok) return;
    if (this.perf) { this.renderer.render(scene, cam); return; }
    this.rp.scene = scene; this.rp.camera = cam; this.composer.render();
  }
};
// small helpers
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t._c = c; t._g = g; return t;
}
function glowTex() {
  if (glowTex.t) return glowTex.t;
  glowTex.t = canvasTex(128, 128, (g, w, h) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
  return glowTex.t;
}
function roundRectShape(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
function extrudeFlat(shape, depth, bevel) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.85, bevelSegments: 3, curveSegments: 24 });
  g.rotateX(-Math.PI / 2); g.translate(0, bevel, 0); g.computeVertexNormals(); return g;
}
const COLS = { c: '#faaa41', w: '#ffffff', p: '#eb7f73', o: '#ff9a3c', r: '#ff3448', y: '#ffc93a', g: '#3dff7a', def: '#ffcf4a' };
