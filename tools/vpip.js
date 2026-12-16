// 型ごとの参加率（VPIP）とレイズ率（PFR）を測る。自分は「堅実」の真ん中の打ち方。練習モード・表あり
const fs=require('fs'),vm=require('vm');
const code=['faces.js','roster.js'].map(n=>{try{return fs.readFileSync(require('path').join(require('path').dirname(process.argv[2]),n),'utf8')}catch(e){return ''}}).join('\n')+'\n'+fs.readFileSync(process.argv[2],'utf8'), table=fs.readFileSync(process.argv[3],'utf8'); const N=+(process.argv[4]||20000); const MODE=process.argv[5]||'practice';
const el=()=>({classList:{add(){},remove(){},toggle(){}},style:{},innerHTML:'',textContent:'',children:[],appendChild(){},addEventListener(){},click(){},dataset:{}});
const q=[];const ctx={console,Math,Set,Array,Object,Number,JSON,Date,Uint8Array,performance:{now:()=>Date.now()},matchMedia:()=>({matches:true}),document:{body:{classList:{toggle(){},add(){},remove(){}}},getElementById:()=>el(),querySelectorAll:()=>[],createElement:el},setTimeout:(f)=>q.push(f),fetch:()=>Promise.reject(),localStorage:{getItem(){return null},setItem(){},removeItem(){}}};
vm.createContext(ctx);
vm.runInContext(code+`;PREFLOP=JSON.parse(${JSON.stringify(table)});
gradeBySim=function(){}; gradePreflop=function(){}; showControls=function(){ const me=G.players[ME]; me.prm=me.prm||HERO_PRM; const d=G.street===0?cpuPreflop(me):{kind:'fold'}; if(d.kind==='raise'&&!d.to)d.kind='call'; humanAct(d.kind,d.to); };
globalThis.st={};
recordHand=function(){ const h=G.hist; if(!h) return;
  for(const s of h.seats){ if(s.me||!s.type||s.sitOut) continue; const o=globalThis.st[s.type]||(globalThis.st[s.type]={n:0,v:0,r:0,lim:0}); o.n++;
    const a=h.actions.filter(x=>x.st===0&&x.seat===s.seat&&(x.act==='call'||x.act==='raise'));
    if(a.length)o.v++; if(a.some(x=>x.act==='raise'))o.r++; }
};
cpuPostflop=function(){return {kind:'fold'}};   // 速くするため（プリフロップだけ測る）
globalThis.startGame=startGame;globalThis.startHand=startHand;`,ctx);
for(let h=0;h<N;h++){if(h%100===0)ctx.startGame(MODE);let g=0;while(q.length&&g++<5000)q.shift()();ctx.startHand(false);}
for(const t of ['慎重','堅実','荒らす','ついてくる']){const o=ctx.st[t]; if(o) console.log(t.padEnd(6),'n',o.n,'参加率',(o.v/o.n*100).toFixed(1),'レイズ率',(o.r/o.n*100).toFixed(1));}
