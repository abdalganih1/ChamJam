// عدّاد مجهول: أي لعبة انفتحت، انربحت، أو انترك فيها اللاعب. بلا IP وبلا اسم.
const EV = new Set(['open', 'game', 'win', 'back', 'free', 'end']);
export async function onRequestPost({ request, env }) {
  try {
    const b = JSON.parse((await request.text()).slice(0, 500));
    if (!EV.has(b.ev) || !/^[a-z0-9]{8,16}$/.test(b.dev || '')) return new Response(null, { status: 400 });
    const id = String(b.id || '').replace(/[^\w.-]/g, '').slice(0, 32) || null;
    const num = (v, max) => Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : null;
    await env.DB.prepare('INSERT INTO hits (t, dev, ev, id, n, sec) VALUES (?, ?, ?, ?, ?, ?)').bind(Date.now(), b.dev, b.ev, id, num(b.n, 99), num(b.sec, 86400)).run();
    return new Response(null, { status: 204 });
  } catch (e) { return new Response(null, { status: 400 }); }
}
