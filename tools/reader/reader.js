// クセを読む人（試作、12/24）。仙人の数字を、相手の見立てに合わせてその場でずらす
// 見立て：参加率 v・レイズ率 r・賭けられて降りる割合 f。回数が少ないうちは「ふつうの人」に寄せる（k＝ふつうの人を何回分とみなすか）
// f は見る機会が少ないので、v と r から推し量った値（経験）を出発点にする
// 係数 a：[0]降りる人へのブラフ [1]ゆるい人への本気の賭けの広さ [2]降りない人への額 [3]賭けてきた人の信じ方 [4]レイズを受けたとき [5]盗みの広さ（後ろの人の参加率とレイズ率の平均で） [6]オールインを受けたとき [7]オールインの広さ
const pop = require('./pop.json');
const CODE = `
const RD_POP=${JSON.stringify(pop)};
function rdZ(o){ const w=globalThis.RD_TRUE&&globalThis.RD_TRUE[o.id===0?'LIKE':o.who]; const P=RD_POP; let v,r,f;
  if(globalThis.RD_MODE==='true'&&w){ v=w.v; r=w.r; f=w.f; }
  else { const s=G.reads&&G.reads[o.id]||{hands:0,vpip:0,pfr:0,faceBet:0,foldBet:0};
    v=(s.vpip+P.vpip.k*P.vpip.m)/(s.hands+P.vpip.k); r=(s.pfr+P.pfr.k*P.pfr.m)/(s.hands+P.pfr.k);
    const f0=P.f0+P.fv*v+P.fr*r; f=(s.foldBet+P.kf*f0)/(s.faceBet+P.kf); }
  return { v:(v-P.vpip.m)/P.vpip.sd, r:(r-P.pfr.m)/P.pfr.sd, f:(f-P.fold.m)/P.fold.sd }; }
const rdMean=(L,k)=>L.length?L.reduce((a,o)=>a+rdZ(o)[k],0)/L.length:0;
const rdE=(x,lo=.4,hi=2.5)=>Math.min(hi,Math.max(lo,Math.exp(x)));
function rdPost(p,g){ const a=g.read, L=T.players.filter(o=>o!==p&&!o.folded&&!o.out); const f=rdMean(L,'f'), v=rdMean(L,'v');
  const B=T.players.filter(o=>o!==p&&!o.folded&&!o.out&&o.bet===T.currentBet&&T.currentBet>p.bet), r=B.length?rdZ(B[0]).r:0;
  const b=rdE(a[0]*f*.4);
  return {...g, bluffBet:Math.min(.95,g.bluffBet*b), drawBet:Math.min(1,g.drawBet*b), riverBluff:Math.min(1,g.riverBluff*b), bluffRaise:Math.min(.5,g.bluffRaise*b),
    valueTh:clamp(g.valueTh-a[1]*v*.04,.45,.85), sizeBet:clamp(g.sizeBet-a[2]*f*.25,0,1), betDisc:g.betDisc*rdE(-a[3]*r*.25) }; }
function rdShort(p,g){ const a=g.read, L=T.players.filter(o=>o!==p&&!o.folded&&!o.out), acts=actionsOf(T).filter(x=>x.st===0&&x.act==='raise'), z=acts.length?rdZ(T.players[acts[acts.length-1].seat]).r:0;
  return {...g, callW:g.callW*rdE(a[6]*z*.3), pushW:g.pushW*rdE(-a[7]*rdMean(L,'v')*.25)}; }
function rdPre(p,actions){ const g=p.prm.g; if(!g||!g.read||T!==G)return 1; const a=g.read, acts=actions.filter(x=>x.st===0&&x.act==='raise');
  if(acts.length)return rdE(a[4]*rdZ(T.players[acts[acts.length-1].seat]).r*.3);
  const L=T.players.filter(o=>o!==p&&!o.folded&&!o.out); return rdE(-a[5]*(rdMean(L,'v')+rdMean(L,'r'))/2*.25); }
`;
module.exports = (code) => {
  code = require('./patch')(code);
  const r = (a, b) => { if (code.split(a).length !== 2) throw new Error('差し替えの場所が見つからない: ' + a); code = code.replace(a, () => b); };
  r("  const g = P.g || null;\n", "  const g = P.g ? (P.g.read ? rdPost(p, P.g) : P.g) : null;\n");
  r("  const g = P.g && P.g.pushW !== undefined ? P.g : null;", "  const g = P.g && P.g.pushW !== undefined ? (P.g.read ? rdShort(p, P.g) : P.g) : null;");
  r("const loose = Math.pow(2, (P.part - NEUTRAL.part) / 50) *", "const loose = rdPre(p, actions) * Math.pow(2, (P.part - NEUTRAL.part) / 50) *");
  return code + CODE;
};
