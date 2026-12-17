// ga.js / check.js / final.js で共通の設定。どのPCでも動くように、場所は固定せずこのファイルの位置から決める
// 使えるオプション（どれも省略可）：
//   --state ファイル名   育てる状態を保存するファイル（このフォルダの中）。既定は state.json
//   --random            1世代目を全員ランダムにする（黒木を入れない）。新しく始めるときだけ効く
//   --workers 数        同時に戦わせるプロセスの数。既定は「CPUのコア数 − 1」
//   --table パス        プリフロップの表（poker-data の preflop.json）。既定は poker-game と同じ場所に置いた poker-data
const path=require('path'),os=require('os');
const argv=process.argv.slice(2), pos=[], o={};
for(let i=0;i<argv.length;i++){
  const a=argv[i];
  if(a==='--random') o.random=true;
  else if(a.startsWith('--')) o[a.slice(2)]=argv[++i];
  else pos.push(a);
}
const repoDir=path.resolve(__dirname,'..','..');
module.exports={
  pos,
  repoDir,
  tablePath: o.table ? path.resolve(o.table) : path.resolve(repoDir,'..','poker-data','preflop.json'),
  statePath: path.join(__dirname, o.state||'state.json'),
  random: !!o.random,
  workers: Math.max(1, +(o.workers||0) || os.cpus().length-1),
};
if(!require('fs').existsSync(module.exports.tablePath)){
  console.error('プリフロップの表が見つかりません：'+module.exports.tablePath+'\npoker-data を poker-game と同じフォルダに置くか、--table で場所を指定してください');
  process.exit(1);
}
