// حفظ سحابي برمز قصير، بلا حساب: اللاعب بيكتب الرمز على أي جهاز وبيكمّل من مكانه.
const META = 'radaa.cloud'; // {code, rev, sum}
export const PROGRESS_KEYS = /^(radaa\.(map\.|introSeen$|dir\.done$|loadout\.|zag$)|idlib\.|aleppo\.|chamjam|siege\.|homs_)/;
const get = () => { try { return JSON.parse(localStorage.getItem(META) || 'null'); } catch (e) { return null; } };
const put = (m) => { try { m ? localStorage.setItem(META, JSON.stringify(m)) : localStorage.removeItem(META); } catch (e) {} };
const collect = () => { const o = {}; for (const k of Object.keys(localStorage).sort()) if (PROGRESS_KEYS.test(k)) o[k] = localStorage.getItem(k); return o; };
const sumOf = (o) => { let h = 5381; for (const c of JSON.stringify(o)) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
function applyData(d) { for (const k of Object.keys(localStorage)) if (PROGRESS_KEYS.test(k)) localStorage.removeItem(k); for (const k in d) if (PROGRESS_KEYS.test(k)) localStorage.setItem(k, d[k]); }
// كم مهمة مخلّصة بالحفظ: منستعمله لنختار النسخة الأبعد إذا اختلف جهازان
const score = (d) => { try { const s = JSON.parse(d['radaa.map.v1']); return Object.values(s.prov).reduce((n, p) => n + (p.m || []).length + (p.st === 2 ? 1 : 0), 0); } catch (e) { return 0; } };
export const available = () => location.protocol === 'https:' && !!navigator.onLine;
export const code = () => { const m = get(); return m && m.code; };
export const pretty = (c) => c ? c.slice(0, 4) + '-' + c.slice(4) : '';

let paused = false; export const pause = (v) => { paused = v; };
let busy = false, timer = 0;
async function call(body) { const r = await fetch('/api/save', { method: 'POST', body: JSON.stringify(body) }); return { st: r.status, j: await r.json() }; }
export async function create() {
  const data = collect(), { j } = await call({ data }); if (!j.code) throw new Error('save');
  put({ code: j.code, rev: j.rev, sum: sumOf(data) }); return j.code;
}
/** يكتب الرمز ← بيرجّع التقدّم. بيرمي 'not_found' إذا الرمز غلط */
export async function restore(raw) {
  const c = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 8) throw new Error('not_found');
  const r = await fetch('/api/save?code=' + c); if (r.status === 404 || r.status === 400) throw new Error('not_found'); if (!r.ok) throw new Error('net');
  const j = await r.json(); applyData(j.data); put({ code: j.code, rev: j.rev, sum: sumOf(collect()) }); return j;
}
/** بيرفع التقدّم إذا تغيّر. إذا جهاز تاني سبقنا: منكمّل بالنسخة الأبعد */
export async function sync() {
  const m = get(); if (!m || !m.code || busy || paused || !available()) return; busy = true;
  try {
    const data = collect(), sum = sumOf(data); if (sum === m.sum) return;
    let { st, j } = await call({ code: m.code, rev: m.rev, data });
    if (st === 409) {
      if (score(j.data) > score(data)) { applyData(j.data); put({ code: m.code, rev: j.rev, sum: sumOf(collect()) }); return 'newer'; }
      ({ st, j } = await call({ code: m.code, rev: j.rev, data }));
    }
    if (st === 200) put({ code: m.code, rev: j.rev, sum }); else if (st === 404) put(null);
  } catch (e) {} finally { busy = false; }
}
/** عند فتح الخريطة: إذا جهاز تاني قدّم أكتر، منجيب تقدّمه قبل ما تبلّش */
export async function pull() {
  const m = get(); if (!m || !m.code || !available()) return false;
  try {
    const r = await fetch('/api/save?code=' + m.code); if (r.status === 404) { put(null); return false; } const j = await r.json();
    if (j.rev > m.rev && (sumOf(collect()) === m.sum || score(j.data) > score(collect()))) { applyData(j.data); put({ code: m.code, rev: j.rev, sum: sumOf(collect()) }); return true; }
  } catch (e) {}
  return false;
}
export const later = () => { clearTimeout(timer); timer = setTimeout(sync, 2500); };
export function forget() { put(null); }
export function init() { document.addEventListener('visibilitychange', () => { if (document.hidden) sync(); }); setInterval(sync, 45000); }
