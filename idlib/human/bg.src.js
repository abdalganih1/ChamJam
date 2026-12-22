
// ---------- background scene for «أثبت إنك إنسان» ----------
(function () {
  const cv = document.getElementById('bg'); if (!cv) return;
  let r; try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { return; }
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#120d09'); scene.fog = new THREE.Fog('#120d09', 60, 130);
  scene.add(new THREE.HemisphereLight('#ffe2b8', '#2a1c10', 0.9));
  const hall = Hall.build(); scene.add(hall); Hall.fitPanel(22, 13);
  const cam = new THREE.PerspectiveCamera(48, 1, 0.5, 300);
  function size() {
    const w = innerWidth, h = innerHeight; r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); r.setSize(w, h, false);
    cam.aspect = w / h; const port = h > w;
    cam.fov = port ? 70 : 46; cam.position.set(0, Hall.yc + (port ? 1 : 2.5), port ? 40 : 33); cam.lookAt(0, Hall.yc - 0.5, 0); cam.updateProjectionMatrix();
  }
  size(); addEventListener('resize', size);
  let last = 0;
  function loop(t) { requestAnimationFrame(loop); if (t - last < 48) return; last = t; // ~20 fps is plenty for flickering lanterns
    const s = t / 1000; Hall.tick(s); cam.position.x = Math.sin(s * 0.15) * 1.2; cam.lookAt(0, Hall.yc - 0.5, 0); r.render(scene, cam); }
  requestAnimationFrame(loop);
  window.__bg = { scene, cam };
})();
