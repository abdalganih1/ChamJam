# radaa-rooms — خادم اللعب الجماعي
Cloudflare Worker + Durable Object (SQLite). كل غرفة = كود من 5 أحرف، الاتصال WebSocket على
`wss://radaa-rooms.abdalganih1.workers.dev/room/<CODE>/ws`.
الرسائل: hello{pid,name} · start · at{gov,mission,world} · done{gov,mission,stars,finished} · finished.
الخادم يبث state{players,started,t0,tEnd,done} وwin{pid,gov,mission,stars}.
النشر: انسخ المجلد لمكان خارج المستودع ثم `npx wrangler deploy`.
الواجهة: map-web/src/team.js (لوبي QR، عداد الفريق)، ومنطق الفريق في main.js قسم «اللعب الجماعي».
