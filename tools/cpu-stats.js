// 表に基づいたコンピューターが、表と同じ割合で打っているかを数える（BB が BTN のレイズを受けたとき など）
const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync('/home/claude/poker-game/app.js','utf8');
const table=fs.readFileSync('/home/claude/poker-data/preflop.json','utf8');
const el=()=>({classList:{add(){},remove(){},toggle(){}},style:{},innerHTML:'',textContent:'',children:[],appendChild(){},dataset:{},checked:true,disabled:false});
const els={};const q=[];
const ctx={console,Math,Set,Array,Object,Number,JSON,Date,document:{getElementById:id=>els[id]||(els[id]=el()),querySelectorAll:()=>[],createElement:el},setTimeout:(f)=>q.push(f),fetch:()=>Promise.reject()};
vm.createContext(ctx);
vm.runInContext(code+`PREFLOP=JSON.parse(${JSON.stringify(table)});
gradeBySim=function(){}; showControls=function(){humanAct('fold')};
globalThis.G=G;globalThis.startGame=startGame;globalThis.startHand=startHand;globalThis.st={};
recordHand=function(){ const h=G.hist; if(!h) return; const acts=h.actions.filter(a=>a.st===0&&a.act!=='sb'&&a.act!=='bb');
  // 最初の行動の場面ごとに、型別の割合を数える
  let raises=0, opener=null; const seen=new Set();
  for(const a of acts){ const t=h.seats[a.seat].type; if(!t){ if(a.act==='raise'){raises++;opener=a.pos;} continue; }
    if(seen.has(a.seat)) { if(a.act==='raise'){raises++;} continue; } seen.add(a.seat);
    let key=null;
    if(raises===0) key=a.pos+' 最初に参加';
    else if(raises===1 && opener==='BTN' && a.pos==='BB') key='BB vs BTN';
    else if(raises===1 && opener==='CO' && a.pos==='BTN') key='BTN vs CO';
    if(key){ const k=t+'|'+key; const o=globalThis.st[k]||(globalThis.st[k]={n:0,r:0,c:0}); o.n++; if(a.act==='raise')o.r++; if(a.act==='call')o.c++; }
    if(a.act==='raise'){ raises++; if(raises===1) opener=a.pos; }
  } };
`,ctx);
ctx.startGame('practice');for(let h=0;h<30000;h++){while(q.length)q.shift()();ctx.startHand(false);}
const rows=Object.entries(ctx.st).filter(([k])=>/BTN 最初|UTG 最初|BB vs BTN|BTN vs CO/.test(k)).sort();
for(const [k,o] of rows) console.log(k.padEnd(22), 'n',String(o.n).padStart(5),'レイズ',(o.r/o.n*100).toFixed(1)+'%','コール',(o.c/o.n*100).toFixed(1)+'%');
