// 遺伝的アルゴリズムの「戦わせる」役（1つのプロセス）。候補の遺伝子を受け取り、決まった配り方で打たせて 100 ハンドあたりの勝ち（BB）を返す
const fs=require('fs'),vm=require('vm'),path=require('path');
const dir=process.argv[2], tablePath=process.argv[3];
const code=['faces.js','roster.js','reads.js','app.js'].map(n=>fs.readFileSync(path.join(dir,n),'utf8')).join('\n');
const el=()=>({classList:{add(){},remove(){},toggle(){}},style:{},innerHTML:'',textContent:'',children:[],appendChild(){},addEventListener(){},click(){},dataset:{}});
let rs=1; const rnd=()=>{ rs^=rs<<13; rs>>>=0; rs^=rs>>>17; rs^=rs<<5; rs>>>=0; return rs/4294967296; };
const M=Object.create(Math); M.random=rnd;
const q=[];const ctx={console,Math:M,Set,Array,Object,Number,JSON,Date,Uint8Array,performance:{now:()=>0},matchMedia:()=>({matches:true}),document:{body:{classList:{toggle(){}}},getElementById:()=>el(),querySelectorAll:()=>[],createElement:el},setTimeout:(f)=>{q.push(f);return 1},fetch:()=>Promise.reject(),localStorage:{getItem(){return null},setItem(){},removeItem(){}}};
vm.createContext(ctx);
vm.runInContext(code+`;PREFLOP=JSON.parse(${JSON.stringify(fs.readFileSync(tablePath,'utf8'))});
gradeBySim=function(){}; gradePreflop=function(){}; bookAfterHand=function(){}; updateAch=function(){}; queueHist=function(){};
showControls=function(){ const me=G.players[ME]; const d=G.street===0?cpuPreflop(me):cpuPostflop(me); if(d.kind==='raise'&&!d.to)d.kind='call'; humanAct(d.kind,d.to); };
globalThis.acc={n:0,net:0};
recordHand=function(){ const h=G.hist; if(!h) return; const me=G.players[ME]; globalThis.acc.n++; globalThis.acc.net+=(me.stack-h.seats[ME].start)/BB; h.result={}; };
const STRONG=ROSTER.filter(r=>r.id!=='kimura'&&r.type!=='ついてくる'), ALL=ROSTER.filter(r=>r.id!=='kimura');
globalThis.newTable=function(prm, strong){ startGame('practice'); const me=G.players[ME]; me.prm=prm; me.type='仙人'; me.who='kimura'; me.name='木村';
  const pool=(strong?STRONG:ALL).slice(); for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
  let k=0; for(const p of G.players) if(p!==me) setRegular(p,pool[k++]); };
globalThis.G=G;globalThis.startHand=startHand;`,ctx);
function evaluate(prm, seed, hands, perTable, strongShare){
  ctx.acc.n=0; ctx.acc.net=0; let t=0;
  for(let h=0;h<hands;h++){
    if(h%perTable===0){ rs=(seed*7919+t*104729+1)>>>0 || 1; q.length=0; ctx.newTable(prm, (t%10)<strongShare*10); t++; }
    let g=0; while(q.length&&g++<20000) q.shift()(); ctx.startHand(false);
  }
  return ctx.acc.net/ctx.acc.n*100;
}
process.on('message', (m)=>{ const v=evaluate(m.prm, m.seed, m.hands, m.perTable||100, m.strong??0.5); process.send({id:m.id, v}); });
