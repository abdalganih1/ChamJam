// حفظ سحابي برمز قصير: POST {data} ← رمز جديد ، POST {code, data, rev} ← تحديث ، GET ?code= ← قراءة
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // بلا أحرف متشابهة (I L O 0 1)
const MAX = 60_000, SAVE_KEY = /^(radaa\.(map\.|introSeen$|dir\.done$|loadout\.)|idlib\.|aleppo\.|chamjam|siege\.|homs_)/;
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const norm = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const newCode = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => ABC[b % ABC.length]).join('');

export async function onRequestGet({ request, env }) {
  const code = norm(new URL(request.url).searchParams.get('code'));
  if (code.length !== 8) return json({ error: 'code' }, 400);
  const r = await env.DB.prepare('SELECT data, rev, updated FROM saves WHERE code = ?').bind(code).first();
  return r ? json({ code, rev: r.rev, updated: r.updated, data: JSON.parse(r.data) }) : json({ error: 'not_found' }, 404);
}

export async function onRequestPost({ request, env }) {
  const body = await request.text(); if (body.length > MAX) return json({ error: 'size' }, 413);
  let b; try { b = JSON.parse(body); } catch (e) { return json({ error: 'json' }, 400); }
  if (!b || typeof b.data !== 'object' || !b.data) return json({ error: 'data' }, 400);
  const data = {}; for (const [k, v] of Object.entries(b.data)) if (SAVE_KEY.test(k) && typeof v === 'string') data[k] = v;
  const str = JSON.stringify(data), now = Date.now();
  if (!b.code) {
    const code = newCode();
    await env.DB.prepare('INSERT INTO saves (code, data, rev, updated) VALUES (?, ?, 1, ?)').bind(code, str, now).run();
    return json({ code, rev: 1 });
  }
  const code = norm(b.code), rev = Number(b.rev) || 0;
  // rev لازم يطابق: إذا جهاز تاني حفظ بعدنا، منرجّع نسخته بدل ما ندعسها
  const u = await env.DB.prepare('UPDATE saves SET data = ?, rev = rev + 1, updated = ? WHERE code = ? AND rev = ?').bind(str, now, code, rev).run();
  if (u.meta.changes) return json({ code, rev: rev + 1 });
  const r = await env.DB.prepare('SELECT data, rev, updated FROM saves WHERE code = ?').bind(code).first();
  return r ? json({ error: 'conflict', code, rev: r.rev, data: JSON.parse(r.data) }, 409) : json({ error: 'not_found' }, 404);
}
