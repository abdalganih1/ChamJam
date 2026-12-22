// التحميل بالترتيب: الخريطة أولاً، وبعد ما تفتح بينزل بالخلفية يلي رح يحتاجه اللاعب بعدها:
// عالم المحافظة ← لعبتها الجاية ← أغنيتها وجوّها ← باقي ألعابها ← المحافظة يلي بعدها ← الباقي (للعب بلا نت).
// النت الضعيف (RADAA_PERF.slowNet): ملف واحد بكل مرة، ومنوقف بعد المحافظة الجاية حتى ما نصرف باقة اللاعب.
// اللعبة المفتوحة إلها الأولوية: sw.js بيخلّي طلبات x-bg تستنى لحتى تخلص طلباتها.
const slow = () => !!(window.RADAA_PERF && window.RADAA_PERF.slowNet);
const saver = () => !!(navigator.connection && navigator.connection.saveData);
const installed = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone;
const done = new Set(), tried = {}, waiting = {};
let list = null, queue = [], running = 0, planFn = null;

const settle = (k) => { done.add(k); (waiting[k] || []).splice(0).forEach((f) => f()); };
/** نزل هالملف؟ */
export const have = (url) => done.has(url);
/** وعد بيتحقق لما ينزل الملف بالخلفية (أو لما نعرف إنه ما رح ينزل بهالجلسة) */
export const whenHave = (url) => (done.has(url) ? Promise.resolve() : new Promise((ok) => (waiting[url] = waiting[url] || []).push(ok)));

async function one(item) {
  if (typeof item !== 'string') return item.run();
  const r = await fetch(item, { headers: { 'x-bg': '1' }, priority: 'low' }); if (!r.ok) throw new Error(item); await r.arrayBuffer();
}
const keyOf = (item) => (typeof item === 'string' ? item : item.key);
function pump() {
  while (running < (slow() ? 1 : 3)) {
    const item = queue.find((q) => !done.has(keyOf(q)) && (tried[keyOf(q)] || 0) < 3); if (!item) return;
    const k = keyOf(item); queue = queue.filter((q) => q !== item); running++;
    one(item).then(() => settle(k), () => { tried[k] = (tried[k] || 0) + 1; if (tried[k] < 3) queue.push(item); else settle(k); return new Promise((ok) => setTimeout(ok, 4000 * tried[k])); })
      .then(() => { running--; if (window.RADAA_PERF && window.RADAA_PERF.measureNet) window.RADAA_PERF.measureNet(); pump(); });
  }
}
/** تغيّر تقدّم اللاعب: منرتّب من جديد */
export function replan() {
  if (!list || !planFn) return;
  const seen = new Set(), next = [];
  const add = (x) => { const k = keyOf(x); if (!seen.has(k) && !done.has(k)) { seen.add(k); next.push(x); } };
  const isVoice = (f) => f.includes('/voice/');
  const page = (p) => (list.pages['games/' + p] || []).filter((f) => !isVoice(f)).forEach(add), voice = (p) => (list.pages['games/' + p] || []).filter(isVoice).forEach(add);
  planFn({ page, voice, add });
  if ((!slow() && !saver()) || installed()) { Object.values(list.pages).flat().forEach(add); list.rest.forEach(add); }
  queue = next; pump();
}
/** بيبلّش بعد ما تفتح الخريطة، وبعد ما يجهز sw.js يلي بيحفظ الملفات (وإلا منستنى 12 ثانية ومنكمل بلاه) */
export async function startNet(plan) {
  planFn = plan;
  const sw = navigator.serviceWorker;
  if (sw && (location.protocol === 'https:' || /[?&]sw\b/.test(location.search)) && !sw.controller) await Promise.race([new Promise((ok) => sw.addEventListener('controllerchange', ok, { once: true })), new Promise((ok) => setTimeout(ok, 12000))]);
  try { list = await (await fetch('assets/preload.json')).json(); } catch (e) { setTimeout(() => startNet(plan), 15000); return; }
  if (window.RADAA_PERF && window.RADAA_PERF.measureNet) window.RADAA_PERF.measureNet(); // لحظة التحديث ممكن radaa-perf.js يكون لسا القديم
  replan();
}
window.__net = () => ({ slow: slow(), kbps: window.RADAA_PERF && window.RADAA_PERF.measureNet && window.RADAA_PERF.measureNet(), running, left: queue.length, next: queue.slice(0, 4).map(keyOf), done: [...done] });
