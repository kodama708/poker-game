// 段階1：相手の本当のクセが分かっているとき（答えを教えたとき）、どの突き方が効くか。偏った卓で大きく見る
const C=require('./cmp')(process.argv[2]);(async()=>{const N=+process.argv[3],z=Array(8).fill(0);
const V=[['フロップ以降（ブラフと、賭けてきた人の信じ方）',[2,0,0,2,0,0,0,0]],['盗み',[0,0,0,0,0,2,0,0]],['レイズを受けたとき',[0,0,0,0,1.5,0,0,0]],['持ち点が少ないとき',[0,0,0,0,0,0,1.5,1.5]]];
for(const tb of ['caller','nit','lag']){const B=await C.run(z,'true',tb,1,N);console.log(tb,'読まない',B.mean.toFixed(4),'bad',B.bad);
 for(const [nm,a] of V){const R=await C.run(a,'true',tb,1,N),[m,s]=C.diff(R,B);console.log('  ',nm,(m>=0?'+':'')+m.toFixed(4),'±',s.toFixed(4))}}
C.end()})()
