// 育てた候補を、育てるときに使わなかったカード（別の seed）で測る。全員の卓（strong=0）と、強い人だけの卓（strong=1）
const fs=require('fs'),{fork}=require('child_process'),O=require('./opts');
const GENES=[['part',1,100],['agg',1,100],['bluff',1,100],['stick',1,100],['size',1,100],['valueTh',.40,.85],['betProb',.2,1],['bluffBet',0,.5],['sizeBet',0,1],['sizeBluff',0,1],['callMul',.5,1.6],['riverMul',.8,1.6],['betDisc',0,.6],['raiseEq',.5,.95],['raiseProb',0,1],['bluffRaise',0,.2],['sizeRaise',0,1]];
const toPrm=(v)=>{ const o={}; GENES.forEach(([n,a,b],i)=>o[n]=a+(b-a)*v[i]); const prm={part:o.part,agg:o.agg,bluff:o.bluff,stick:o.stick,size:o.size,g:{}}; GENES.slice(5).forEach(([n])=>prm.g[n]=o[n]); return prm; };
const S=JSON.parse(fs.readFileSync(O.statePath)); const HANDS=+(O.pos[0]||20000), TOP=+(O.pos[1]||4);
const R=require(require('path').join(O.repoDir,'roster.js')).ROSTER; const kuroki=R.find(r=>r.id==='kuroki').prm;
const jobs=[]; S.pop.slice(0,TOP).forEach((p,i)=>{ for(const st of [0,1]) jobs.push({name:'候補'+(i+1),prm:toPrm(p.v),strong:st}); });
if(O.pos[2]==='kuroki') for(const st of [0,1]) jobs.push({name:'黒木',prm:kuroki,strong:st});
const ws=Array.from({length:O.workers},()=>fork(__dirname+'/worker.js',[O.repoDir,O.tablePath]));
let i=0,done=0; const out=[];
const next=(w)=>{ if(i>=jobs.length) return; const id=i++; const j=jobs[id]; w.send({id,prm:j.prm,seed:900000+(j.strong?1:0),hands:HANDS,strong:j.strong}); };
ws.forEach(w=>{ w.on('message',m=>{ out[m.id]=m.v; done++; if(done===jobs.length){ jobs.forEach((j,k)=>console.log(j.name, j.strong?'強い人だけの卓':'全員の卓', out[k].toFixed(1))); ws.forEach(x=>x.kill()); fs.writeFileSync(require('path').join(__dirname,'check.json'),JSON.stringify({jobs:jobs.map((j,k)=>({...j,v:out[k]}))})); } else next(w); }); next(w); });
