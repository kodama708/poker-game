// 測定用：役の計算を速くする（結果の v は app.js の eval7 と同じ。check() で確かめる）。画面用の勝率の計算は止める
module.exports = `
const FE_ST=new Uint8Array(32768);for(let m=0;m<32768;m++){let x=m<<0;FE_ST[m]=straightTop(x);}
const FE_C=new Uint8Array(15),FE_S=new Uint16Array(4),FE_N=new Uint8Array(4);
const eval7slow=eval7;
eval7=function(cs){ const C=FE_C,S=FE_S,N=FE_N; C.fill(0); S[0]=S[1]=S[2]=S[3]=0; N[0]=N[1]=N[2]=N[3]=0; let mask=0;
  for(let i=0;i<cs.length;i++){const c=cs[i];C[c.r]++;S[c.s]|=1<<c.r;N[c.s]++;mask|=1<<c.r;}
  const sc=(cat,a,b,c,d,e)=>((((cat*15+a)*15+b)*15+c)*15+d)*15+e;
  let fl=-1; for(let s=0;s<4;s++) if(N[s]>=5){ const t=FE_ST[S[s]]; if(t) return {v:sc(8,t,0,0,0,0),cat:8}; fl=s; }
  let q=0,t1=0,t2=0,p1=0,p2=0,p3=0; for(let r=14;r>=2;r--){const n=C[r]; if(n<2)continue; if(n===4)q=q||r; else if(n===3){if(!t1)t1=r;else if(!t2)t2=r;} else {if(!p1)p1=r;else if(!p2)p2=r;else if(!p3)p3=r;}}
  if(q){let k=0;for(let r=14;r>=2;r--)if(C[r]&&r!==q){k=r;break;}return {v:sc(7,q,k,0,0,0),cat:7};}
  if(t1&&(t2||p1))return {v:sc(6,t1,Math.max(t2,p1),0,0,0),cat:6};
  if(fl>=0){let k=[0,0,0,0,0],i=0;for(let r=14;r>=2&&i<5;r--)if(S[fl]&(1<<r))k[i++]=r;return {v:sc(5,k[0],k[1],k[2],k[3],k[4]),cat:5};}
  const st=FE_ST[mask]; if(st)return {v:sc(4,st,0,0,0,0),cat:4};
  const k=[0,0,0,0,0];let i=0; for(let r=14;r>=2&&i<5;r--)if(C[r]&&r!==t1&&r!==p1&&r!==p2)k[i++]=r;
  if(t1)return {v:sc(3,t1,k[0],k[1],0,0),cat:3};
  if(p2)return {v:sc(2,p1,p2,k[0],0,0),cat:2};
  if(p1)return {v:sc(1,p1,k[0],k[1],k[2],0),cat:1};
  return {v:sc(0,k[0],k[1],k[2],k[3],k[4]),cat:0}; };
globalThis.feCheck=()=>{let bad=0;for(let i=0;i<200000;i++){const d=[];const n=5+(i%3);while(d.length<n){const c={r:2+Math.floor(Math.random()*13),s:Math.floor(Math.random()*4)};if(!d.some(x=>x.r===c.r&&x.s===c.s))d.push(c);}const a=eval7(d),b=eval7slow(d);if(a.v!==b.v||a.cat!==b.cat)bad++;}return bad;};
exactEquity=function(live){return live.map(p=>({id:p.id,eq:1/live.length}));};
`;
