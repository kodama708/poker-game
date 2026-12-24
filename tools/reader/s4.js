// 段階3：本番の条件（ゼロから数えて読む）で、読む・読まないを比べる
const C=require('./cmp')(process.argv[2]);(async()=>{const N=+process.argv[3],z=Array(8).fill(0),o={pushW:.7,callW:1};
for(const tb of ['reg','like','caller','nit','lag']){const B=await C.run(z,'read',tb,700001,N,o);console.log(tb,'読まない',B.mean.toFixed(4));
for(const [nm,a,md] of [['読む：フロップ以降＋盗み',[2,0,0,2,0,2,0,0],'read'],['読む：上＋持ち点が少ないとき',[2,0,0,2,0,2,1,1],'read'],['答えを教えたとき',[2,0,0,2,0,2,1,1],'true']]){const R=await C.run(a,md,tb,700001,N,o),[m,s]=C.diff(R,B);console.log('  ',nm,R.mean.toFixed(4),'差',(m>0?'+':'')+m.toFixed(4),'±',s.toFixed(4))}}C.end()})()
