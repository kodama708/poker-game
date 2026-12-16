// コンピューターがフロップ以降にベット・レイズしたとき、その時点の手の強さ（役）を型ごとに数える。自分はチェックとコールだけ
const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(process.argv[2],'utf8'); const N=+(process.argv[3]||1500);
const el=()=>({classList:{add(){},remove(){},toggle(){}},style:{},innerHTML:'',textContent:'',children:[],appendChild(){},dataset:{}});
const q=[];const ctx={console,Math,Set,Array,Object,Number,JSON,Date,document:{getElementById:()=>el(),querySelectorAll:()=>[],createElement:el},setTimeout:(f)=>q.push(f),fetch:()=>Promise.reject(),localStorage:{getItem(){return null},setItem(){},removeItem(){}}};
vm.createContext(ctx);
vm.runInContext(code+`
gradeBySim=function(){}; gradePreflop=function(){}; recordHand=function(){};
globalThis.st={};
showControls=function(){ return humanAct('call'); };
const _da=doAction; doAction=function(p,kind,to){
  if(!p.human && G.street>0 && kind==='raise'){
    const v=eval7(p.cards.concat(G.board)); const b=eval7(G.board.length>=5?G.board:G.board.concat([])); 
    // 場のカードだけで役ができているぶんは除いて、自分の手札で作った役かどうか
    const cat = v.cat; const k=p.type; const o=globalThis.st[k]||(globalThis.st[k]={n:0,air:0,pair:0,strong:0});
    o.n++; if(cat===0) o.air++; else if(cat===1) o.pair++; else o.strong++;
  }
  return _da(p,kind,to); };
globalThis.startGame=startGame;globalThis.startHand=startHand;
`,ctx);
ctx.startGame('practice');for(let h=0;h<N;h++){let g=0;while(q.length&&g++<5000)q.shift()();ctx.startHand(false);}
for(const [k,o] of Object.entries(ctx.st)) console.log(k.padEnd(6),'賭けた回数',o.n,'役なし（ブラフ）',(o.air/o.n*100).toFixed(0)+'%','ワンペア',(o.pair/o.n*100).toFixed(0)+'%','ツーペア以上',(o.strong/o.n*100).toFixed(0)+'%');
