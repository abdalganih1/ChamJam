// المؤثرات: صواعق، شرر، صواميل متطايرة، جسيمات هولوغرام، موجات صدمة، آثار الدفع، بخار
import * as THREE from 'three';
import * as T from './tex.js';

export class FX {
  constructor(scene) {
    this.scene = scene; this.items = []; this.t = 0;
    this.addMat = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    // مجمع جسيمات نقطية
    const N = 1500; this.N = N;
    this.pPos = new Float32Array(N * 3); this.pCol = new Float32Array(N * 3); this.pVel = new Float32Array(N * 3); this.pLife = new Float32Array(N); this.pMax = new Float32Array(N); this.pG = new Float32Array(N); this.pSize = new Float32Array(N); this.pk = 0;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3)); g.setAttribute('size', new THREE.BufferAttribute(this.pSize, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: T.glow() }, scale: { value: 300 } },
      vertexShader: 'attribute float size; attribute vec3 color; varying vec3 vc; uniform float scale; void main(){ vc = color; vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform sampler2D map; varying vec3 vc; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vc * t.a, t.a); }' });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; scene.add(this.points);
    for (let i = 0; i < N; i++) this.pPos[i * 3 + 1] = -999;
    // صواميل وبراغي (مجسمات صغيرة)
    this.nutGeo = new THREE.CylinderGeometry(.045, .045, .03, 6); this.boltGeo = new THREE.CylinderGeometry(.015, .015, .1, 6);
    this.nutMat = new THREE.MeshStandardMaterial({ color: '#c9a050', metalness: .9, roughness: .3 });
    this.flash = new THREE.PointLight('#bff', 0, 4, 2); scene.add(this.flash); this.flashT = 0;
  }
  setScale(h) { this.points.material.uniforms.scale.value = h * 0.45; }
  particle(p, v, col, life, size = .12, grav = 0) {
    const i = this.pk = (this.pk + 1) % this.N;
    this.pPos.set([p.x, p.y, p.z], i * 3); this.pVel.set([v.x, v.y, v.z], i * 3); const c = new THREE.Color(col); this.pCol.set([c.r, c.g, c.b], i * 3);
    this.pLife[i] = life; this.pMax[i] = life; this.pG[i] = grav; this.pSize[i] = size;
  }
  sparks(p, col = '#9ff', n = 18, spd = 2.5) { for (let k = 0; k < n; k++) this.particle(p, new THREE.Vector3((Math.random() - .5) * spd, Math.random() * spd, (Math.random() - .5) * spd), col, .3 + Math.random() * .4, .07, -6); }
  holo(p, col = '#5ff2e0', n = 60) { for (let k = 0; k < n; k++) this.particle(new THREE.Vector3(p.x + (Math.random() - .5) * .8, p.y + Math.random() * 1.1, p.z + (Math.random() - .5) * .8), new THREE.Vector3((Math.random() - .5) * .4, .6 + Math.random() * 1.2, (Math.random() - .5) * .4), col, 1 + Math.random(), .14, 0); }
  steam(p) { this.particle(p, new THREE.Vector3((Math.random() - .5) * .1, .5, (Math.random() - .5) * .1), '#776', 1.4, .35, 0); }
  trail(p, col) { this.particle(p, new THREE.Vector3(0, .05, 0), col, .35, .16, 0); }
  // صاعقة متعرجة بين نقطتين
  bolt(a, b, col = '#8ff', life = .25, width = 2) {
    const n = 10, pos = new Float32Array((n + 1) * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: col, transparent: true, blending: THREE.AdditiveBlending, toneMapped: false, linewidth: width }));
    const glow = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .8, blending: THREE.AdditiveBlending, toneMapped: false }));
    line.frustumCulled = glow.frustumCulled = false; this.scene.add(line, glow);
    const it = { life, max: life, upd: () => { for (let k = 0; k <= n; k++) { const t = k / n, j = (k === 0 || k === n) ? 0 : .18; pos[k * 3] = a.x + (b.x - a.x) * t + (Math.random() - .5) * j; pos[k * 3 + 1] = a.y + (b.y - a.y) * t + (Math.random() - .5) * j; pos[k * 3 + 2] = a.z + (b.z - a.z) * t + (Math.random() - .5) * j; } g.attributes.position.needsUpdate = true; line.material.opacity = it.life / it.max; glow.material.opacity = .8 * it.life / it.max; }, end: () => { this.scene.remove(line, glow); g.dispose(); } };
    this.items.push(it); this.flash.position.copy(b); this.flash.color.set(col); this.flash.intensity = 8; this.flashT = .12;
    this.sparks(b, col, 8, 1.6);
  }
  ring(p, col = '#5ff', maxR = 2.6, life = .6, y = .05) {
    const m = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48), this.addMat(col)); m.rotation.x = -Math.PI / 2; m.position.set(p.x, y, p.z); this.scene.add(m);
    this.items.push({ life, max: life, upd: it => { const t = 1 - it.life / it.max; m.scale.setScalar(.1 + t * maxR); m.material.opacity = (1 - t) * .9; }, end: () => { this.scene.remove(m); m.geometry.dispose(); } });
  }
  // صواميل وبراغي تتطاير بفيزياء بسيطة وترتد على الأرض
  nuts(p, n = 10) {
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(k % 3 ? this.nutGeo : this.boltGeo, this.nutMat); m.position.copy(p); m.castShadow = true; this.scene.add(m);
      const v = new THREE.Vector3((Math.random() - .5) * 3, 2 + Math.random() * 3, (Math.random() - .5) * 3), w = new THREE.Vector3(Math.random() * 10, Math.random() * 10, 0);
      this.items.push({ life: 2.2, max: 2.2, upd: (it, dt) => { v.y -= 9.8 * dt; m.position.addScaledVector(v, dt); if (m.position.y < .02) { m.position.y = .02; v.y *= -.4; v.x *= .7; v.z *= .7; w.multiplyScalar(.6); } m.rotation.x += w.x * dt; m.rotation.y += w.y * dt; if (it.life < .4) m.scale.setScalar(it.life / .4); }, end: () => this.scene.remove(m) });
    }
  }
  // علامة فوق رأس الروبوت (! أو ؟)
  mark(obj, ch = '!', col = '#ffd84a', life = 1.6) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.font = '900 52px sans-serif'; x.textAlign = 'center'; x.fillStyle = col; x.strokeStyle = '#000'; x.lineWidth = 5; x.strokeText(ch, 32, 50); x.fillText(ch, 32, 50);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, toneMapped: false })); s.scale.setScalar(.45); s.renderOrder = 50; this.scene.add(s);
    this.items.push({ life, max: life, upd: it => { const t = 1 - it.life / it.max; s.position.set(obj.position.x, obj.position.y + 1.15 + Math.sin(t * 20) * .03 + t * .2, obj.position.z); s.material.opacity = Math.min(1, it.life * 3); }, end: () => this.scene.remove(s) });
  }
  update(dt) {
    this.t += dt;
    for (let i = this.items.length - 1; i >= 0; i--) { const it = this.items[i]; it.life -= dt; if (it.life <= 0) { it.end(); this.items.splice(i, 1); } else it.upd(it, dt); }
    const P = this.pPos, V = this.pVel;
    for (let i = 0; i < this.N; i++) {
      if (this.pLife[i] <= 0) continue;
      this.pLife[i] -= dt; if (this.pLife[i] <= 0) { P[i * 3 + 1] = -999; continue; }
      V[i * 3 + 1] += this.pG[i] * dt; P[i * 3] += V[i * 3] * dt; P[i * 3 + 1] += V[i * 3 + 1] * dt; P[i * 3 + 2] += V[i * 3 + 2] * dt;
      if (P[i * 3 + 1] < .01 && this.pG[i] < 0) { P[i * 3 + 1] = .01; V[i * 3 + 1] *= -.3; }
    }
    const a = this.points.geometry.attributes; a.position.needsUpdate = true; a.color.needsUpdate = true; a.size.needsUpdate = true;
    // تلاشي اللون حسب العمر
    for (let i = 0; i < this.N; i++) if (this.pLife[i] > 0) this.pSize[i] *= (1 - dt * .4);
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) this.flash.intensity = 0; }
  }
}
