// シミュレーション採点の精度を測る：(1) ぶれ（同じ場面を2回評価）(2) 表との答え合わせ（プリフロップ）
const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync('/home/claude/poker-game/app.js','utf8');
const table=fs.readFileSync('/home/claude/poker-data/preflop.json','utf8');
const el=()=>({classList:{add(){},remove(){},toggle(){}},style:{},innerHTML:'',textContent:'',children:[],appendChild(){},dataset:{},checked:true,disabled:false});
const els={};const q=[];
const ctx={console,Math,Set,Array,Object,Number,JSON,Date,performance,document:{getElementById:id=>els[id]||(els[id]=el()),querySelectorAll:()=>[],createElement:el},setTimeout:(f)=>q.push(f),fetch:()=>Promise.reject()};
vm.createContext(ctx);
const MODE=process.argv[2]||'post', N=+(process.argv[3]||200), SPOTS=+(process.argv[4]||30);
vm.runInContext(code+`
PREFLOP=JSON.parse(${JSON.stringify(table)});gradeBySim=function(){};
globalThis.out=[];
showControls=function(){
  const me=G.players[ME]; const want=${JSON.stringify(MODE)};
  const ok = want==='post' ? G.street>0 : (G.street===0 && !G.hist.actions.some(a=>a.st===0&&a.act!=='sb'&&a.act!=='bb'&&a.act!=='fold') && posOf(ME)!=='BB');
  if(ok && globalThis.out.length<${SPOTS}){
    const snap=snapshotForEval('call');
    const t0=performance.now(); const e1=evaluateDecision(snap,${N}); const t1=performance.now(); const e2=evaluateDecision(snap,${N});
    const h=handClass(me.cards[0],me.cards[1]); const pos=posOf(ME);
    const sp=PREFLOP.spots[pos+'|']; const fr=sp?(sp.r[h]||0)/100:null;
    globalThis.out.push({ms:t1-t0,e1,e2,h,pos,fr,street:G.street});
  }
  const toCall=G.currentBet-me.bet; humanAct(Math.random()<0.5?'call':(toCall>0?'fold':'call'));
};
globalThis.G=G;globalThis.startGame=startGame;globalThis.startHand=startHand;
`,ctx);
ctx.startGame('practice');
for(let h=0;h<3000&&ctx.out.length<SPOTS;h++){while(q.length)q.shift()();ctx.startHand(false);}
const o=ctx.out; const best=e=>e.reduce((a,b)=>b.ev>a.ev?b:a);
let agreeBest=0, diffs=[], ms=0, tbl={n:0,agree:0,rows:[]};
for(const r of o){
  ms+=r.ms; if(best(r.e1).label===best(r.e2).label) agreeBest++;
  r.e1.forEach((x,i)=>diffs.push((x.ev-r.e2[i].ev)/100));
  if(MODE==='pre' && r.fr!==null && (r.fr>=0.9||r.fr<=0.1)){
    tbl.n++; const tableAct=r.fr>=0.9?'raise':'fold';
    const b=best(r.e1).kind; const simAct = b==='raise'?'raise':'fold';
    if(simAct===tableAct) tbl.agree++;
    tbl.rows.push(`${r.pos} ${r.h} 表:${tableAct}(${Math.round(r.fr*100)}%) シミュ:${r.e1.map(x=>x.label+' '+(x.ev/100).toFixed(2)+'±'+(x.se/100).toFixed(2)).join(' / ')}`);
  }
}
const sd=Math.sqrt(diffs.reduce((a,b)=>a+b*b,0)/diffs.length);
// 行動同士の差（＝損した量）のぶれ
let dd=[]; for(const r of o){ const b1=best(r.e1); r.e1.forEach((x,i)=>{ const b2=r.e2.reduce((a,b)=>b.ev>a.ev?b:a); dd.push(((b1.ev-x.ev)-(b2.ev-r.e2[i].ev))/100); }); }
const sdd=Math.sqrt(dd.reduce((a,b)=>a+b*b,0)/dd.length);
console.log(`場面 ${o.length}、1回の評価 平均 ${(ms/o.length).toFixed(0)}ms（n=${N}）`);
console.log(`2回評価して一番いい行動が同じ：${agreeBest}/${o.length}`);
console.log(`同じ行動の損得の2回の差（ばらつき）：${sd.toFixed(2)}BB`);
console.log(`「一番いい行動と比べて損した量」の2回の差（ばらつき）：${sdd.toFixed(2)}BB`);
console.log(`損得の標準誤差の平均：${(o.flatMap(r=>r.e1.map(x=>x.se)).reduce((a,b)=>a+b,0)/o.flatMap(r=>r.e1).length/100).toFixed(2)}BB`);
if(MODE==='pre'){console.log(`表との一致（表が90%以上どちらか一方の手）：${tbl.agree}/${tbl.n}`);tbl.rows.slice(0,25).forEach(r=>console.log(' ',r));}
