// 型ごとに、同じ場面（6人卓・BTN・実質 10BB）でオールインする手の割合と、BTN のオールインに BB がコールする手の割合を測る
const fs=require('fs'),vm=require('vm');
const appPath=process.argv[2], code=['faces.js','roster.js'].map(n=>{try{return fs.readFileSync(require('path').join(require('path').dirname(appPath),n),'utf8')}catch(e){return ''}}).join('\n')+'\n'+fs.readFileSync(appPath,'utf8'); const pf=fs.readFileSync(appPath.replace(/app\.js$/,'pushfold.json'),'utf8');
const el=()=>({classList:{add(){},remove(){},toggle(){}},style:{},innerHTML:'',textContent:'',children:[],appendChild(){},addEventListener(){},click(){},dataset:{}});
const ctx={console,Math,Set,Array,Object,Number,JSON,Date,Uint8Array,performance:{now:()=>0},matchMedia:()=>({matches:true}),document:{body:{classList:{toggle(){},add(){},remove(){}}},getElementById:()=>el(),querySelectorAll:()=>[],createElement:el},setTimeout(){},fetch:()=>Promise.reject(),localStorage:{getItem(){return null},setItem(){},removeItem(){}}};
vm.createContext(ctx);
vm.runInContext(code+`;setPushFold(JSON.parse(${JSON.stringify(pf)}));
globalThis.res={};
for(const ty of TYPES){ let push=0,call=0,tot=0;
  for(let k=0;k<200;k++){ const P={part:rnd(...ty.part),agg:rnd(...ty.agg),stick:rnd(...ty.stick)};
    const loose=Math.pow(2,(P.part-50)/40+(P.agg-72)/80), stick=Math.pow(2,(P.stick-50)/40+(P.part-50)/80);
    for(const h of ALL_CLASSES){ const w=h.length===2?6:h[2]==='s'?4:12; tot+=w; if(pfLookup(6,10/loose,'BTN',h)) push+=w; if(pfLookup(6,10/stick,'BTN>BB',h)) call+=w; } }
  globalThis.res[ty.name]=[push/tot,call/tot]; }`,ctx);
for(const [k,[a,b]] of Object.entries(ctx.res)) console.log(k.padEnd(6),'BTN 10BB でオールイン',(a*100).toFixed(0)+'%','| BTN のオールインに BB がコール',(b*100).toFixed(0)+'%');
