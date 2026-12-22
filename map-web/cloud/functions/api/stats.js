// ملخّص مجمّع لصفحة /stats.html
export async function onRequestGet({ env }) {
  const [tot, games, free, days] = await env.DB.batch([
    env.DB.prepare("SELECT COUNT(DISTINCT dev) players, SUM(ev='open') opens, SUM(ev='win') wins, COUNT(DISTINCT CASE WHEN ev='end' THEN dev END) finished FROM hits"),
    env.DB.prepare("SELECT id, n, COUNT(DISTINCT CASE WHEN ev='game' THEN dev END) players, SUM(ev='game') plays, COUNT(DISTINCT CASE WHEN ev='win' THEN dev END) winners, SUM(ev='back') quits, CAST(AVG(CASE WHEN ev='win' THEN sec END) AS INTEGER) winsec FROM hits WHERE id IS NOT NULL AND ev IN ('game','win','back') GROUP BY id, n"),
    env.DB.prepare("SELECT id, COUNT(DISTINCT dev) players FROM hits WHERE ev='free' GROUP BY id"),
    env.DB.prepare("SELECT date(t/1000,'unixepoch','+3 hours') d, COUNT(DISTINCT dev) players FROM hits GROUP BY d ORDER BY d DESC LIMIT 30"),
  ]);
  return new Response(JSON.stringify({ total: tot.results[0], games: games.results, free: free.results, days: days.results }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
