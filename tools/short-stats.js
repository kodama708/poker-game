// トーナメントで持ち点が少ない（実質 25BB 未満）ときの、コンピューターのプリフロップを型ごとに数える
// 見るもの：オールインでない小さなレイズの割合（少ないほど自然）、最初に参加するときのオールイン率、オールインを受けたときのコール率
const fs=require('fs'),vm=require('vm');
const appPath=process.argv[2], code=['faces.js','roster.js'].map(n=>{try{return fs.readFileSync(require('path').join(require('path').dirname(appPath),n),'utf8')}catch(e){return ''}}).join('\n')+'\n'+fs.readFileSync(appPath,'utf8'), table=fs.readFileSync(process.argv[3],'utf8'); const N=+(process.argv[4]||100);
const pf=fs.readFileSync(appPath.replace(/app\.js$/,'pushfold.json'),'utf8');
const el=()=>({classList:{add(){},remove(){},toggle(){}},style:{},innerHTML:'',textContent:'',children:[],appendChild(){},addEventListener(){},click(){},dataset:{}});
const q=[];const ctx={console,Math,Set,Array,Object,Number,JSON,Date,Uint8Array,performance:{now:()=>Date.now()},matchMedia:()=>({matches:true}),document:{body:{classList:{toggle(){},add(){},remove(){}}},getElementById:()=>el(),querySelectorAll:()=>[],createElement:el},setTimeout:(f)=>{q.push(f);return 1},fetch:()=>Promise.reject(),localStorage:{getItem(){return null},setItem(){},removeItem(){}}};
vm.createContext(ctx);
vm.runInContext(code+`;PREFLOP=JSON.parse(${JSON.stringify(table)}); if(typeof setPushFold==="function") setPushFold(JSON.parse(${JSON.stringify(pf)}));
gradeBySim=function(){}; gradePreflop=function(){}; recordHand=function(){};
showControls=function(){ const me=G.players[ME]; me.prm=me.prm||HERO_PRM; me.type='堅実'; const d=G.street===0?cpuPreflop(me):cpuPostflop(me); if(d.kind==='raise'&&!d.to)d.kind='call'; humanAct(d.kind,d.to); };
globalThis.st={};
const _cp=cpuPreflop; cpuPreflop=function(p){ const d=_cp(p); if(p.human) return d;
  let mx=0; for(const o of G.players) if(o!==p&&!o.folded&&!o.out) mx=Math.max(mx,o.stack+o.bet); const eff=Math.min(p.stack+p.bet,mx)/BB;
  if(eff<25){ const o=globalThis.st[p.type]||(globalThis.st[p.type]={first:0,firstShove:0,firstSmall:0,firstLimp:0,facingAI:0,callAI:0,raises:0,small:0});
    const allInTo=p.stack+p.bet, unopened=G.currentBet<=BB && posOf(p.id)!=='BB';
    if(d.kind==='raise'){ o.raises++; if((d.to||0)<allInTo*0.95) o.small++; }
    if(unopened){ o.first++; if(d.kind==='raise'){ if((d.to||0)>=allInTo*0.95) o.firstShove++; else o.firstSmall++; } else if(d.kind==='call') o.firstLimp++; }
    const ai=G.players.some(x=>x!==p&&x.allIn&&!x.folded&&x.bet>0);
    if(G.currentBet>BB && ai){ o.facingAI++; if(d.kind!=='fold') o.callAI++; }
  }
  return d; };
globalThis.startGame=startGame;globalThis.startHand=startHand;globalThis.G=G;`,ctx);
for(let t=0;t<N;t++){ ctx.startGame('real'); let guard=0; while(!ctx.G.tourOver&&guard++<2000){ let g=0; while(q.length&&g++<20000) q.shift()(); if(ctx.G.tourOver)break; if(ctx.G.handOver) ctx.startHand(false);} q.length=0; }
const pc=(a,b)=>b?(a/b*100).toFixed(0)+'%':'—';
for(const t of ['慎重','堅実','荒らす','ついてくる']){ const o=ctx.st[t]; if(!o) continue;
  console.log(t.padEnd(6),'レイズのうちオールインでない',pc(o.small,o.raises),'| 最初に参加：オールイン',pc(o.firstShove,o.first),'小さなレイズ',pc(o.firstSmall,o.first),'リンプ',pc(o.firstLimp,o.first),'| オールインを受けてコール',pc(o.callAI,o.facingAI),'(n',o.facingAI+')'); }
