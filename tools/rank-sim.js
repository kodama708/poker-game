// 段級位の上がり方を測る：順位の出方（ふつう／少し強い／強い）ごとに、トーナメント何回でどこまで上がるか
const fs=require('fs'),vm=require('vm'); const code=fs.readFileSync(process.argv[2],'utf8');
const pick=(re)=>code.match(re)[0];
const src=[/const RANK_NAMES = [^\n]+/, /const KYU_PT = [^\n]+/, /const danNeed = [^\n]+/, /const danPt = [^\n]+/, /function applyPlace\(st, place\) \{[\s\S]*?\n\}/].map(pick).join('\n');
const ctx={}; vm.createContext(ctx); vm.runInContext(src+';globalThis.applyPlace=applyPlace;globalThis.RANK_NAMES=RANK_NAMES;',ctx);
const dists={ 'ふつう（どの順位も1/6）':[1,1,1,1,1,1], '少し強い（1位 22%）':[22,19,17,16,14,12], '強い（1位 30%）':[30,22,16,13,10,9] };
for(const [name,w] of Object.entries(dists)){
  const tot=w.reduce((a,b)=>a+b), draw=()=>{let r=Math.random()*tot; for(let i=0;i<6;i++){ if((r-=w[i])<0) return i+1;} return 6;};
  const at={}, fin=[];
  for(let run=0;run<300;run++){ let st={idx:0,pts:0}, reached={};
    for(let t=1;t<=300;t++){ st=ctx.applyPlace(st,draw()).st; if(st.idx===10&&!reached.s){reached.s=t;} if(t===50||t===100||t===300){ (at[t]=at[t]||[]).push(st.idx);} }
    fin.push(reached.s||999);
  }
  fin.sort((a,b)=>a-b); const med=a=>a.slice().sort((x,y)=>x-y)[a.length>>1];
  console.log(name.padEnd(16),'初段まで 中央',fin[150],'回 |','50回後',ctx.RANK_NAMES[med(at[50])],'100回後',ctx.RANK_NAMES[med(at[100])],'300回後',ctx.RANK_NAMES[med(at[300])]);
}
