// 仙人（木村）を遺伝的アルゴリズムで育てる。状態を state.json に保存し、途中から再開できる
// 使い方：node ga.js <世代数（今回回す分）> [--state run1.json] [--random] [--workers 数] [--table パス]（くわしくは opts.js）
const fs=require('fs'),{fork}=require('child_process'),O=require('./opts');
const GENES=[ // [名前, 最小, 最大]
  ['part',1,100],['agg',1,100],['bluff',1,100],['stick',1,100],['size',1,100],
  ['valueTh',.40,.85],['betProb',.2,1],['bluffBet',0,.5],['sizeBet',0,1],['sizeBluff',0,1],
  ['callMul',.5,1.6],['riverMul',.8,1.6],['betDisc',0,.6],['raiseEq',.5,.95],['raiseProb',0,1],['bluffRaise',0,.2],['sizeRaise',0,1]];
const POP=16, ELITE=4, HANDS=4000;
const toPrm=(v)=>{ const o={}; GENES.forEach(([n,a,b],i)=>o[n]=a+(b-a)*v[i]); const prm={part:o.part,agg:o.agg,bluff:o.bluff,stick:o.stick,size:o.size,g:{}}; GENES.slice(5).forEach(([n])=>prm.g[n]=o[n]); return prm; };
const fromPrm=(p)=>GENES.map(([n,a,b])=>{ const x=n in p?p[n]:p.g[n]; return Math.min(1,Math.max(0,(x-a)/(b-a))); });
const rand=Math.random, gauss=()=>{let u=0,v=0;while(!u)u=rand();while(!v)v=rand();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);};
let S;
if(fs.existsSync(O.statePath)) S=JSON.parse(fs.readFileSync(O.statePath));
else {
  // 最初の世代：黒木（今一番強い）の数字を今までの式で遺伝子にしたもの＋ランダム
  const k={part:72,agg:94,bluff:82,stick:55,size:82}; const g={valueTh:.75-94/400,betProb:.5+94/200,bluffBet:82/300,sizeBet:.82,sizeBluff:.82,callMul:1.2-55/125,riverMul:1,betDisc:0,raiseEq:.8-94/500,raiseProb:Math.min(1,94/120),bluffRaise:82/900,sizeRaise:.82};
  const pop=O.random?[]:[{v:fromPrm({...k,g}),evals:[]}]; while(pop.length<POP) pop.push({v:GENES.map(()=>rand()),evals:[]});
  S={gen:0,pop,best:[],start:O.random?'random':'kuroki'};
}
const N=+(O.pos[0]||1);
const workers=Array.from({length:O.workers},()=>fork(__dirname+'/worker.js',[O.repoDir,O.tablePath]));
function evalAll(list, seed){ return new Promise(res=>{ let i=0, done=0; const out=new Array(list.length);
  const next=(w)=>{ if(i>=list.length) return; const id=i++; w.send({id,prm:toPrm(list[id].v),seed,hands:HANDS}); };
  workers.forEach(w=>{ w.on("message",m=>{ out[m.id]=m.v; done++; if(done===list.length) res(out); else next(w); }); next(w); });
  // それぞれの worker に1つずつ渡す（上の next は1回ずつ）
}); }
(async()=>{
  for(let k=0;k<N;k++){
    const seed=1000+S.gen; const t0=Date.now();
    workers.forEach(w=>w.removeAllListeners('message'));
    const vals=await evalAll(S.pop, seed);
    S.pop.forEach((p,i)=>{ p.evals.push(vals[i]); p.score=p.evals.slice(-3).reduce((a,b)=>a+b)/Math.min(3,p.evals.length); });
    S.pop.sort((a,b)=>b.score-a.score);
    S.best.push({gen:S.gen,score:+S.pop[0].score.toFixed(1),evals:S.pop[0].evals.length,mean:+(vals.reduce((a,b)=>a+b)/vals.length).toFixed(1)});
    console.log(`世代 ${S.gen}：一番 ${S.pop[0].score.toFixed(1)}（評価 ${S.pop[0].evals.length} 回）、全体の平均 ${S.best.at(-1).mean}、${((Date.now()-t0)/1000)|0} 秒`);
    // 次の世代：上位4人を残し、上位8人から親を選んで交叉＋突然変異
    const elite=S.pop.slice(0,ELITE), parents=S.pop.slice(0,8), kids=[];
    while(kids.length<POP-ELITE){ const a=parents[(rand()*8)|0], b=parents[(rand()*8)|0];
      const v=a.v.map((x,i)=>{ let y=rand()<.5?x:b.v[i]; if(rand()<.2) y+=gauss()*.1; return Math.min(1,Math.max(0,y)); });
      kids.push({v,evals:[]}); }
    S.pop=elite.concat(kids); S.gen++;
    fs.writeFileSync(O.statePath,JSON.stringify(S));
  }
  workers.forEach(w=>w.kill());
})();
