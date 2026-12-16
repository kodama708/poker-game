// トーナメントを自動で回して、終了画面の「判断の振り返り」の中身を確かめる（プリフロップの表の採点だけ。計算の目安は省く）
// 自分は「堅実」の真ん中の打ち方（コンピューターと同じ考え方）で打つ
const fs=require('fs'),vm=require('vm');
const code=['faces.js','roster.js'].map(n=>{try{return fs.readFileSync(require('path').join(require('path').dirname(process.argv[2]),n),'utf8')}catch(e){return ''}}).join('\n')+'\n'+fs.readFileSync(process.argv[2],'utf8'), table=fs.readFileSync(process.argv[3],'utf8'); const N=+(process.argv[4]||100);
const el=()=>({classList:{add(){},remove(){},toggle(){}},style:{},innerHTML:'',textContent:'',children:[],appendChild(){},addEventListener(){},click(){},dataset:{}});
const q=[];const ctx={console,Math,Set,Array,Object,Number,JSON,Date,performance:{now:()=>Date.now()},matchMedia:()=>({matches:true}),document:{body:{classList:{toggle(){},add(){},remove(){}}},getElementById:()=>el(),querySelectorAll:()=>[],createElement:el},setTimeout:(f)=>{q.push(f);return 1},fetch:()=>Promise.reject(),localStorage:{getItem(){return null},setItem(){},removeItem(){}}};
vm.createContext(ctx);
vm.runInContext(code+`;PREFLOP=JSON.parse(${JSON.stringify(table)}); if(typeof setPushFold==="function") setPushFold(JSON.parse(${JSON.stringify(fs.readFileSync(process.argv[2].replace(/app.js$/,"pushfold.json"),"utf8"))}));
gradeBySim=function(){}; recordHand=function(){};
showControls=function(){ const me=G.players[ME]; me.prm=me.prm||HERO_PRM; me.type='堅実'; const d=G.street===0?cpuPreflop(me):cpuPostflop(me); if(d.kind==='raise'&&!d.to)d.kind='call'; humanAct(d.kind,d.to); };
globalThis.G=G;globalThis.startGame=startGame;globalThis.startHand=startHand;`,ctx);
const ALL=process.argv[5]==='all'; const reviews=[]; const res=[]; let bad=0;
for(let t=0;t<N;t++){
  ctx.startGame('real'); let guard=0;
  while(!ctx.G.tourOver && guard++<2000){ let g=0; while(q.length&&g++<20000) q.shift()();
    const sum=ctx.G.players.reduce((s,p)=>s+p.stack,0); if(ctx.G.handOver && sum!==60000){ bad++; }
    if(ctx.G.tourOver){ reviews.push(ctx.tourReviewHTML()); break; } if(ctx.G.handOver) ctx.startHand(false); }
  q.length=0; res.push(ctx.G.tourOver);
}
const hands=res.map(r=>r.hands).sort((a,b)=>a-b), places={}; res.forEach(r=>places[r.place]=(places[r.place]||0)+1);
console.log(reviews.slice(0,3).join("\n---\n")); console.log("回数",N,'ハンド数 中央',hands[N>>1],'最短',hands[0],'最長',hands[N-1],'最後のレベル 平均',(res.reduce((s,r)=>s+r.level,0)/N).toFixed(1));
const w=res.filter(r=>r.place===1).map(r=>r.hands).sort((a,b)=>a-b); console.log('優勝したときのハンド数 中央',w[w.length>>1],'最長',w[w.length-1]);
console.log('自分の順位',JSON.stringify(places),'チップの合計がずれた回数',bad);
