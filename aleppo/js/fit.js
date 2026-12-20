// شاشة لعب كاملة بلا سحب: المشهد يملأ جهة، وأدوات اللعب بلوحة جانبية تتصغّر لتدخل الشاشة دائماً
(function () {
  function wrap(sec) {
    if (sec.querySelector(':scope > .side')) return;
    const side = document.createElement('div'); side.className = 'side';
    const inner = document.createElement('div'); inner.className = 'side-in'; side.append(inner);
    [...sec.children].forEach(ch => { if (ch.matches('header, .scene3d')) return; inner.append(ch); });
    sec.append(side);
    new MutationObserver(() => queue(sec)).observe(inner, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
  }
  const pend = new Set(); let raf = 0;
  function queue(sec) { pend.add(sec); if (!raf) raf = requestAnimationFrame(() => { raf = 0; pend.forEach(fit); pend.clear(); }); }
  function fit(sec) {
    const side = sec.querySelector(':scope > .side'), inner = side && side.firstChild; if (!inner || !sec.classList.contains('on')) return;
    inner.style.zoom = 1;
    const ah = side.clientHeight, aw = side.clientWidth, h = inner.scrollHeight, w = inner.scrollWidth;
    if (!ah || !h) return;
    const z = Math.max(.45, Math.min(1, ah / h, aw / w));
    inner.style.zoom = z < .995 ? z.toFixed(3) : 1;
  }
  function fitAll() { document.querySelectorAll('.mission.on').forEach(s => queue(s)); }
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.mission').forEach(wrap);
    const mo = new MutationObserver(() => { fitAll(); setTimeout(() => dispatchEvent(new Event('resize')), 30); });
    document.querySelectorAll('.mission').forEach(s => mo.observe(s, { attributes: true, attributeFilter: ['class'] }));
    addEventListener('resize', fitAll);
    if (window.ResizeObserver) new ResizeObserver(fitAll).observe(document.body);
  });
})();
