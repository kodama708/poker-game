// 型ごと・常連ごとの強さを測る：6人全員をコンピューターにして、練習モードと同じ形（100BB・毎ハンド補充）で打たせ、
// 100 ハンドあたり何 BB 勝ったかを数える。自分の席にも常連をランダムに座らせる
const fs=require('fs'),vm=require('vm'),path=require('path');
const app=process.argv[2], dir=path.dirname(app); const N=+(process.argv[4]||5000); const seed=+(process.argv[5]||1);
const code=['faces.js','roster.js','reads.js','app.js'].map(n=>fs.readFileSync(path.join(dir,n),'utf8')).join('\n');
const table=fs.readFileSync(process.argv[3],'utf8');
const el=()=>({classList:{add(){},remove(){},toggle(){}},style:{},innerHTML:'',textContent:'',children:[],appendChild(){},addEventListener(){},click(){},dataset:{}});
const q=[];const ctx={console,Math,Set,Array,Object,Number,JSON,Date,Uint8Array,performance:{now:()=>Date.now()},matchMedia:()=>({matches:true}),document:{body:{classList:{toggle(){}}},getElementById:()=>el(),querySelectorAll:()=>[],createElement:el},setTimeout:(f)=>{q.push(f);return 1},fetch:()=>Promise.reject(),localStorage:{getItem(){return null},setItem(){},removeItem(){}}};
vm.createContext(ctx);
vm.runInContext(code+`;PREFLOP=JSON.parse(${JSON.stringify(table)});
gradeBySim=function(){}; gradePreflop=function(){}; bookAfterHand=function(){}; updateAch=function(){}; queueHist=function(){};
showControls=function(){ const me=G.players[ME]; const d=G.street===0?cpuPreflop(me):cpuPostflop(me); if(d.kind==='raise'&&!d.to)d.kind='call'; humanAct(d.kind,d.to); };
globalThis.res={};
const _rec=recordHand; recordHand=function(){ const h=G.hist; if(!h) return;
  for(const p of G.players){ const st=h.seats[p.id]; const net=(p.stack - st.start)/BB;
    for(const k of [p.type, p.name]){ const o=globalThis.res[k]||(globalThis.res[k]={n:0,net:0,sq:0}); o.n++; o.net+=net; o.sq+=net*net; } }
  h.result={}; };
globalThis.newTable=function(){ startGame('practice'); const me=G.players[ME]; me.human=true; setRegular(me, ROSTER[Math.floor(Math.random()*ROSTER.length)]);
  // 自分の席の人とほかの5人が重ならないように選び直す
  const pool=ROSTER.filter(r=>r.id!==me.who); for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
  let k=0; for(const p of G.players) if(p!==me) setRegular(p,pool[k++]); };
globalThis.G=G;globalThis.startHand=startHand;`,ctx);
for(let h=0;h<N;h++){ if(h%50===0){ q.length=0; ctx.newTable(); } let g=0; while(q.length&&g++<20000) q.shift()(); ctx.startHand(false); }
fs.writeFileSync(process.argv[6]||'/tmp/ts.json', JSON.stringify(ctx.res));
