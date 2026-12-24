// 本人の実戦の記録（持ち点 25BB 以上）を数える。使い方：node hero.js ../../../poker-data/hands
const fs = require('fs'), { count, rates, zero } = require('./lib');
const seen = new Set(), S = zero(), n = {}, dir = process.argv[2];
for (const f of fs.readdirSync(dir)) for (const h of JSON.parse(fs.readFileSync(dir + '/' + f))) {
  if (!h || !h.result || h.mode !== 'real' || seen.has(h.id)) continue; seen.add(h.id);
  const s = h.seats.find(x => x.me); if (!s || s.start / h.blinds[1] < 25) continue; count(S, h, s.seat);
  const k = h.seats.filter(x => !x.out && !x.sitOut).length; n[k] = (n[k] || 0) + 1;
}
console.log(JSON.stringify(S), n); console.log(rates(S));
