// 169 種類の手札どうしの、プリフロップでオールインしたときの勝率（モンテカルロ）
// 出力：eq.bin（169×169 の double、a が b に勝つ割合。引き分けは半分）と w.bin（a と b の組み合わせの数）
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <string.h>
static uint64_t rs = 88172645463325252ULL;
static inline uint64_t xr(void){ rs^=rs<<13; rs^=rs>>7; rs^=rs<<17; return rs; }
// 7枚の役の強さ（大きいほど強い）
static inline int straightHi(int m){ // m: bit r (0..12), A は 12。A-5 は 3
  for(int h=12;h>=4;h--){ int s=(0x1F<<(h-4)); if((m&s)==s) return h; }
  if((m&0x100F)==0x100F) return 3; return -1; }
static int eval7(const int *c){
  int cnt[13]={0}, sm[4]={0}, m=0;
  for(int i=0;i<7;i++){ int r=c[i]>>2, s=c[i]&3; cnt[r]++; sm[s]|=1<<r; m|=1<<r; }
  for(int s=0;s<4;s++) if(__builtin_popcount(sm[s])>=5){ int h=straightHi(sm[s]); if(h>=0) return (8<<20)|h;
      int v=0,k=0; for(int r=12;r>=0&&k<5;r--) if(sm[s]>>r&1){ v=v*13+r; k++; } return (5<<20)|v; }
  int quad=-1,trips[2]={-1,-1},nt=0,pairs[3]={-1,-1,-1},np=0;
  for(int r=12;r>=0;r--){ if(cnt[r]==4) quad=r; else if(cnt[r]==3){ if(nt<2) trips[nt++]=r; } else if(cnt[r]==2){ if(np<3) pairs[np++]=r; } }
  if(quad>=0){ int k=-1; for(int r=12;r>=0;r--) if(r!=quad&&cnt[r]){k=r;break;} return (7<<20)|quad*13+k; }
  if(nt>=1 && (nt>=2||np>=1)){ int p = nt>=2? trips[1] : pairs[0]; if(nt>=2 && np>=1 && pairs[0]>p) p=pairs[0]; return (6<<20)|trips[0]*13+p; }
  { int h=straightHi(m); if(h>=0) return (4<<20)|h; }
  if(nt==1){ int v=trips[0],k=0; for(int r=12;r>=0&&k<2;r--) if(cnt[r]==1){ v=v*13+r; k++; } return (3<<20)|v; }
  if(np>=2){ int k=-1; for(int r=12;r>=0;r--) if(cnt[r]&&r!=pairs[0]&&r!=pairs[1]){k=r;break;} return (2<<20)|(pairs[0]*13+pairs[1])*13+k; }
  if(np==1){ int v=pairs[0],k=0; for(int r=12;r>=0&&k<3;r--) if(cnt[r]==1){ v=v*13+r; k++; } return (1<<20)|v; }
  int v=0,k=0; for(int r=12;r>=0&&k<5;r--) if(cnt[r]){ v=v*13+r; k++; } return v;
}
// 手札の種類 → 組み合わせの一覧
int NC=169; int combos[169][12][2]; int ncomb[169]; char name[169][4];
const char *RK="23456789TJQKA";
int main(int argc,char**argv){
  int SAMPLES = argc>1? atoi(argv[1]) : 4000;
  int k=0;
  for(int hi=12;hi>=0;hi--) for(int lo=hi;lo>=0;lo--){
    if(hi==lo){ int n=0; for(int s1=0;s1<4;s1++) for(int s2=s1+1;s2<4;s2++){ combos[k][n][0]=hi*4+s1; combos[k][n][1]=lo*4+s2; n++; } ncomb[k]=n; sprintf(name[k],"%c%c",RK[hi],RK[lo]); k++; }
    else { int n=0; for(int s=0;s<4;s++){ combos[k][n][0]=hi*4+s; combos[k][n][1]=lo*4+s; n++; } ncomb[k]=n; sprintf(name[k],"%c%cs",RK[hi],RK[lo]); k++;
           n=0; for(int s1=0;s1<4;s1++) for(int s2=0;s2<4;s2++) if(s1!=s2){ combos[k][n][0]=hi*4+s1; combos[k][n][1]=lo*4+s2; n++; } ncomb[k]=n; sprintf(name[k],"%c%co",RK[hi],RK[lo]); k++; }
  }
  static double eq[169][169]; static double w[169][169];
  for(int a=0;a<169;a++) for(int b=a;b<169;b++){
    // a と b の、カードが重ならない組み合わせ
    int pa[144],pb[144],np=0;
    for(int i=0;i<ncomb[a];i++) for(int j=0;j<ncomb[b];j++){ int *x=combos[a][i],*y=combos[b][j]; if(x[0]==y[0]||x[0]==y[1]||x[1]==y[0]||x[1]==y[1]) continue; pa[np]=i; pb[np]=j; np++; }
    w[a][b]=w[b][a]=np; if(!np){ eq[a][b]=eq[b][a]=0.5; continue; }
    double win=0; int tot=0; int per = SAMPLES/np + 1;
    for(int p=0;p<np;p++){
      int *x=combos[a][pa[p]],*y=combos[b][pb[p]]; uint64_t used=(1ULL<<x[0])|(1ULL<<x[1])|(1ULL<<y[0])|(1ULL<<y[1]);
      for(int t=0;t<per;t++){
        int bd[5],nb=0; uint64_t u=used; while(nb<5){ int c=xr()%52; if(u>>c&1) continue; u|=1ULL<<c; bd[nb++]=c; }
        int h1[7]={x[0],x[1],bd[0],bd[1],bd[2],bd[3],bd[4]}, h2[7]={y[0],y[1],bd[0],bd[1],bd[2],bd[3],bd[4]};
        int v1=eval7(h1), v2=eval7(h2); win += v1>v2 ? 1 : v1==v2 ? 0.5 : 0; tot++;
      }
    }
    eq[a][b]=win/tot; eq[b][a]=1-eq[a][b];
  }
  FILE*f=fopen("eq.bin","wb"); fwrite(eq,sizeof eq,1,f); fclose(f);
  f=fopen("w.bin","wb"); fwrite(w,sizeof w,1,f); fclose(f);
  f=fopen("names.txt","w"); for(int i=0;i<169;i++) fprintf(f,"%s %d\n",name[i],ncomb[i]); fclose(f);
  // 確かめ：よく知られた数字（AA 対 KK ≒ 82%、AKs 対 QQ ≒ 46%、22 対 AKo ≒ 52%）
  int AA=0,KK=1; printf("AA vs KK %.3f\n", eq[AA][KK]);
  for(int i=0;i<169;i++) for(int j=0;j<169;j++){ if(!strcmp(name[i],"AKs")&&!strcmp(name[j],"QQ")) printf("AKs vs QQ %.3f\n",eq[i][j]); if(!strcmp(name[i],"22")&&!strcmp(name[j],"AKo")) printf("22 vs AKo %.3f\n",eq[i][j]); }
  return 0;
}
