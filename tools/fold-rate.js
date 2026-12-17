// CPU 同士を打たせて、型ごとの「ベットされて降りる割合」などを測る（12/17）
// 使い方：node tools/fold-rate.js [ハンド数] [BET_READ の上書き（JSON）]
//   例：node tools/fold-rate.js 3000 '{"top0":0.5,"bluffW":0.2}'
// 表は poker-game と同じ場所に置いた poker-data/preflop.json を読む
const fs=require('fs'),vm=require('vm'),path=require('path');
const dir=path.resolve(__dirname,'..'), tablePath=path.resolve(dir,'..','poker-data','preflop.json');
const HANDS=+(process.argv[2]||3000), OVR=process.argv[3]||'{}';
const code=['faces.js','roster.js','reads.js','app.js'].map(n=>fs.readFileSync(path.join(dir,n),'utf8')).join('\n');
const el=()=>({classList:{add(){},remove(){},toggle(){}},style:{},innerHTML:'',textContent:'',children:[],appendChild(){},addEventListener(){},click(){},dataset:{}});
const q=[];const ctx={console,Math,Set,Map,Array,Object,Number,JSON,Date,Uint8Array,performance:{now:()=>0},matchMedia:()=>({matches:true}),document:{body:{classList:{toggle(){}}},getElementById:()=>el(),querySelectorAll:()=>[],createElement:el},setTimeout:(f)=>{q.push(f);return 1},fetch:()=>Promise.reject(),localStorage:{getItem(){return null},setItem(){},removeItem(){}}};
vm.createContext(ctx);
vm.runInContext(code+`;PREFLOP=JSON.parse(${JSON.stringify(fs.readFileSync(tablePath,'utf8'))});
if(typeof BET_READ!=='undefined') Object.assign(BET_READ, ${OVR});
gradeBySim=function(){}; gradePreflop=function(){}; bookAfterHand=function(){}; updateAch=function(){}; queueHist=function(){};
const _rh=recordHand; recordHand=function(){ _rh(); };
showControls=function(){ const me=G.players[ME]; const d=G.street===0?cpuPreflop(me):cpuPostflop(me); if(d.kind==='raise'&&!d.to)d.kind='call'; humanAct(d.kind,d.to); };
globalThis.run=function(n){ const byType={}; let t=0, tables=0;
  for(let h=0;h<n;h++){
    if(h%200===0){ if(G.reads) for(const p of G.players) add(p); startGame('practice'); G.players[ME].prm={part:50,agg:72,bluff:37,stick:47,size:55}; G.players[ME].type='自分役'; tables++; }
    let g=0; while(QQ.length&&g++<20000) QQ.shift()(); startHand(false);
  }
  for(const p of G.players) add(p);
  function add(p){ const o=G.reads[p.id]; if(!o) return; const b=byType[p.type]||(byType[p.type]={}); for(const k in o) b[k]=(b[k]||0)+o[k]; }
  return byType; };`,Object.assign(ctx,{QQ:q}));
const t0=Date.now(); const R=ctx.run(HANDS); const sec=(Date.now()-t0)/1000;
const f=(a,b)=>b?(100*a/b).toFixed(0)+'%':'-';
console.log(`${HANDS} ハンド、${sec.toFixed(0)} 秒（1ハンドあたり ${(sec*1000/HANDS).toFixed(0)} ms）`);
console.log('型'.padEnd(8),'参加率','レイズ率','Cベット','ベットされて降りる（回数）');
for(const [k,b] of Object.entries(R)) console.log(k.padEnd(8),f(b.vpip,b.hands).padStart(5),f(b.pfr,b.hands).padStart(6),f(b.cbet,b.cbetOpp).padStart(6),f(b.foldBet,b.faceBet).padStart(8),`(${b.faceBet})`);
