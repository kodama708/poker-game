// 段階2：土台（仙人）の、持ち点が少ないときの数字を選び直す（読まない状態で）
const C=require('./cmp')(process.argv[2]);(async()=>{const N=+process.argv[3],z=Array(8).fill(0);const B=await C.run(z,'read','reg',1,N);console.log('今の仙人',B.mean.toFixed(4));
for(const [p,c] of [[1,1],[1,.7],[1.4,1],[.7,1],[1,1.4]]){const R=await C.run(z,'read','reg',1,N,{pushW:p,callW:c}),[m,s]=C.diff(R,B);console.log('オールインの広さ',p,'コールの広さ',c,R.mean.toFixed(4),'差',m.toFixed(4),'±',s.toFixed(4))}C.end()})()
