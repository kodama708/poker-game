// ジャックス・オア・ベター 9/6：全 2,598,960 通りの配り方 × 32 通りの残し方の期待値を正確に計算し、最善の打ち方での戻り率を出す
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
static long long C[53][6];
static int pay[10];
// 0なし 1ジャックス以上 2ツーペア 3スリー 4ストレート 5フラッシュ 6フルハウス 7フォー 8ストフラ 9ロイヤル
int cat(int*c){ int r[5],s[5],cnt[13]={0}; for(int i=0;i<5;i++){r[i]=c[i]>>2;s[i]=c[i]&3;cnt[r[i]]++;}
  int fl=(s[0]==s[1]&&s[1]==s[2]&&s[2]==s[3]&&s[3]==s[4]); int mask=0; for(int i=0;i<5;i++)mask|=1<<r[i];
  int pairs=0,three=0,four=0,hi=0; for(int k=0;k<13;k++){ if(cnt[k]==2){pairs++; if(k>=9)hi=1;} if(cnt[k]==3)three=1; if(cnt[k]==4)four=1; }
  int st=0; if(__builtin_popcount(mask)==5){ int lo=__builtin_ctz(mask); if((mask>>lo)==31) st=1; if(mask==0x100F) st=1; }
  if(st&&fl) return (mask==0x1F00)?9:8; if(four)return 7; if(three&&pairs)return 6; if(fl)return 5; if(st)return 4; if(three)return 3; if(pairs==2)return 2; if(pairs==1&&hi)return 1; return 0; }
// 大きさ k の部分集合（昇順のカード）に番号をつける（組み合わせ数の表し方）
static long long idx(int*a,int k){ long long x=0; for(int i=0;i<k;i++) x+=C[a[i]][i+1]; return x; }
static double *T[6];
int main(int argc,char**argv){
  int p9[10]={0,1,2,3,4,6,9,25,50,atoi(argc>1?argv[1]:"800")}; memcpy(pay,p9,sizeof pay);
  for(int n=0;n<=52;n++){C[n][0]=1; for(int k=1;k<6;k++) C[n][k]= n? C[n-1][k-1]+C[n-1][k] : 0;}
  for(int k=0;k<=5;k++){ T[k]=calloc(C[52][k]?C[52][k]:1,sizeof(double)); }
  int c[5];
  // 1) 最終の手 5 枚の払い戻しを、その部分集合すべてに足す
  for(c[0]=0;c[0]<52;c[0]++)for(c[1]=c[0]+1;c[1]<52;c[1]++)for(c[2]=c[1]+1;c[2]<52;c[2]++)for(c[3]=c[2]+1;c[3]<52;c[3]++)for(c[4]=c[3]+1;c[4]<52;c[4]++){
    double v=pay[cat(c)]; for(int m=0;m<32;m++){ int a[5],k=0; for(int i=0;i<5;i++) if(m>>i&1) a[k++]=c[i]; T[k][idx(a,k)]+=v; } }
  // 2) 配られた手ごとに、残し方 S の期待値 = Σ_{D⊂H\S} (-1)^|D| T[S∪D] / C(47,5-|S|)
  double tot=0; long long n=0; long long holdCnt[6]={0};
  for(c[0]=0;c[0]<52;c[0]++)for(c[1]=c[0]+1;c[1]<52;c[1]++)for(c[2]=c[1]+1;c[2]<52;c[2]++)for(c[3]=c[2]+1;c[3]<52;c[3]++)for(c[4]=c[3]+1;c[4]<52;c[4]++){
    double best=-1; int bk=0;
    for(int s=0;s<32;s++){ double sum=0; int rest=31&~s;
      for(int d=rest;;d=(d-1)&rest){ int u=s|d,a[5],k=0; for(int i=0;i<5;i++) if(u>>i&1) a[k++]=c[i];
        sum += (__builtin_popcount(d)&1?-1:1)*T[k][idx(a,k)]; if(!d)break; }
      int ks=__builtin_popcount(s); double ev=sum/C[47][5-ks]; if(ev>best+1e-12){best=ev;bk=ks;} }
    tot+=best; n++; holdCnt[bk]++; }
  printf("ロイヤル %d 倍：最善の打ち方での戻り率 %.4f%%（%lld 通り）\n", pay[9], 100*tot/n, n);
  printf("残す枚数の割合："); for(int k=0;k<=5;k++) printf(" %d枚 %.1f%%",k,100.0*holdCnt[k]/n); printf("\n");
}
