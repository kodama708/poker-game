// 実際の記録で、コンピューターがプリフロップに自分のレイズを受けて降りた割合と、表（ART/GTO）が降りる割合を比べる
const fs=require('fs'),vm=require('vm'),path=require('path');
const code=fs.readFileSync(process.argv[2],'utf8'), dataDir=process.argv[3];
const el=()=>({classList:{add(){},remove(){},toggle(){}},style:{},innerHTML:'',textContent:'',children:[],appendChild(){},dataset:{}});
const ctx={console,Math,Set,Array,Object,Number,JSON,Date,document:{getElementById:()=>el(),querySelectorAll:()=>[],createElement:el},setTimeout(){},fetch:()=>Promise.reject(),localStorage:{getItem(){return null},setItem(){},removeItem(){}}};
vm.createContext(ctx);
vm.runInContext(code+`;PREFLOP=JSON.parse(${JSON.stringify(fs.readFileSync(path.join(dataDir,'preflop.json'),'utf8'))});
globalThis.api={preflopHistory,spotPlay,handClass,P:PREFLOP};`,ctx);
const {preflopHistory,spotPlay,P}=ctx.api;
let hands=[]; for(const f of fs.readdirSync(path.join(dataDir,'hands'))){const d=JSON.parse(fs.readFileSync(path.join(dataDir,'hands',f)));hands=hands.concat(d);}
const seen=new Set(); hands=hands.filter(h=>!seen.has(h.id)&&seen.add(h.id));
const st={}; let net=0,nsd=0,sdN=0,nsdWin=0;
for(const h of hands){
  const me=h.hero.seat, types=Object.fromEntries(h.seats.map(s=>[s.seat,s.type]));
  const A=h.actions; let facingHero=false;
  for(let i=0;i<A.length;i++){const a=A[i]; if(a.st!==0||a.act==='sb'||a.act==='bb')continue;
    if(a.act==='raise'){ facingHero = a.seat===me; if(a.seat===me) continue; }
    if(a.seat===me) continue;
    if(!facingHero) continue;
    const H=preflopHistory(A.slice(0,i)); if(H.limp) continue; let sp=null; for(const k of H.keys){sp=P.spots[a.pos+'|'+k]; if(sp)break;} if(!sp)continue;
    for(const k of [types[a.seat],'全体']){const o=st[k]||(st[k]={n:0,f:0,exp:0}); o.n++; if(a.act==='fold')o.f++; o.exp+=1-spotPlay(sp);}
  }
  if(h.result){ net+=h.result.heroNet; if(h.result.heroWent==='showdown')sdN++; else if(h.result.heroNet>0){nsd++; nsdWin+=h.result.heroNet;} }
}
console.log('ハンド',hands.length,'自分の収支',(net/100).toFixed(1)+'BB','100ハンドあたり',(net/100/hands.length*100).toFixed(1)+'BB','ショーダウンなしで勝ったハンド',nsd,'その合計',(nsdWin/100).toFixed(1)+'BB','ショーダウン',sdN);
for(const [k,o] of Object.entries(st)) console.log(k.padEnd(6),'n',o.n,'実際に降りた',(o.f/o.n*100).toFixed(0)+'%','表なら',(o.exp/o.n*100).toFixed(0)+'%');
