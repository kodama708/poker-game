// 6人卓（2〜6人）のプッシュ・オア・フォールドの均衡を、くり返し最善の手を返し合う方法（架空プレイ）で求める
// 仮定：全員の持ち点は同じ S（BB 単位）。アンティなし。前の全員が降りた人だけがオールインできる。
//       最初にコールした1人とだけ勝負し、その後ろの人は降りる。チップの損得（ICM は考えない）
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define NC 169
static double eq[NC][NC], w[NC][NC], wsum[NC]; char nm[NC][4]; int ncb[NC];
static const char *ALLPOS[6]={"UTG","HJ","CO","BTN","SB","BB"};
double push[6][NC], call[6][6][NC];
int n; double S; const char *pos[6]; double blind[6];
// 手 h を持つ人から見た、手 c の重み（カードの重なりを除く）
static double pcall(int i,int j,int h){ double a=0,b=0; for(int c=0;c<NC;c++){ a+=w[h][c]*call[i][j][c]; b+=w[h][c]; } return a/b; }
static double eqvs(const double *rng,int h,double *mass){ double a=0,b=0; for(int c=0;c<NC;c++){ double x=w[h][c]*rng[c]; a+=x*eq[h][c]; b+=x; } *mass=b; return b>0? a/b : 0.5; }
static double dead(int i,int j){ double d=0; for(int k=0;k<n;k++) if(k!=i&&k!=j) d+=blind[k]; return d; }
static double evPush(int i,int h){
  double ev=0, pf=1;   // pf：ここまで全員降りた確率
  for(int j=i+1;j<n;j++){
    double pc=pcall(i,j,h); if(pc>0){ double m; double e=eqvs(call[i][j],h,&m); double pot=2*S+dead(i,j); ev += pf*pc*(e*pot - S); }
    pf*=1-pc;
  }
  double others=0; for(int k=0;k<n;k++) if(k!=i) others+=blind[k];
  ev += pf*others; return ev;
}
static double evCall(int i,int j,int c){ double m; double e=eqvs(push[i],c,&m); return e*(2*S+dead(i,j)) - S; }
int main(int argc,char**argv){
  FILE*f=fopen("eq.bin","rb"); fread(eq,sizeof eq,1,f); fclose(f); f=fopen("w.bin","rb"); fread(w,sizeof w,1,f); fclose(f);
  f=fopen("names.txt","r"); for(int i=0;i<NC;i++) fscanf(f,"%3s %d",nm[i],&ncb[i]); fclose(f);
  int ITER = argc>1? atoi(argv[1]) : 400;
  FILE*out=fopen("pushfold.json","w"); fprintf(out,"{\"classes\":\""); for(int c=0;c<NC;c++) fprintf(out,"%s%s",c?" ":"",nm[c]); fprintf(out,"\",\"tables\":{");
  int firstN=1;
  for(n=2;n<=6;n++){
    for(int k=0;k<n;k++){ pos[k]= n==2? (k==0?"SB":"BB") : ALLPOS[6-n+k]; blind[k]= !strcmp(pos[k],"SB")?0.5: !strcmp(pos[k],"BB")?1:0; }
    fprintf(out,"%s\"%d\":{",firstN?"":",",n); firstN=0;
    for(int si=1;si<=25;si++){ S=si;
      for(int i=0;i<n;i++){ for(int c=0;c<NC;c++){ push[i][c]=0.5; for(int j=0;j<n;j++) call[i][j][c]=0.5; } }
      for(int t=0;t<ITER;t++){
        double a=1.0/(t+2);
        for(int i=0;i<n-1;i++) for(int h=0;h<NC;h++){ double br = evPush(i,h) > -blind[i] ? 1 : 0; push[i][h]=(1-a)*push[i][h]+a*br; }
        for(int i=0;i<n-1;i++) for(int j=i+1;j<n;j++) for(int c=0;c<NC;c++){ double br = evCall(i,j,c) > -blind[j] ? 1 : 0; call[i][j][c]=(1-a)*call[i][j][c]+a*br; }
      }
      // 書き出し：169 ビットを 16 進の文字列に（0.5 以上で 1）
      fprintf(out,"%s\"%d\":{",si>1?",":"",si);
      int fi=1;
      #define HEX(arr) { char hx[64]; int L=0; for(int q=0;q<NC;q+=4){ int v=0; for(int b=0;b<4;b++) if(q+b<NC && (arr)[q+b]>=0.5) v|=8>>b; hx[L++]="0123456789abcdef"[v]; } hx[L]=0; fprintf(out,"\"%s\"",hx); }
      for(int i=0;i<n-1;i++){ fprintf(out,"%s\"%s\":",fi?"":",",pos[i]); fi=0; HEX(push[i]); }
      for(int i=0;i<n-1;i++) for(int j=i+1;j<n;j++){ fprintf(out,",\"%s>%s\":",pos[i],pos[j]); HEX(call[i][j]); }
      fprintf(out,"}");
      // 経過：押す割合（組み合わせの数で重みづけ）
      if(si==5||si==10||si==15||si==20){ printf("n=%d S=%2d ",n,si); for(int i=0;i<n-1;i++){ double a=0; for(int c=0;c<NC;c++) a+=ncb[c]*(push[i][c]>=0.5); printf("%s %4.1f%% ",pos[i],a/1326*100); }
        double a=0; for(int c=0;c<NC;c++) a+=ncb[c]*(call[n-2][n-1][c]>=0.5); printf("| %s>%s コール %4.1f%%\n",pos[n-2],pos[n-1],a/1326*100); }
    }
    fprintf(out,"}");
  }
  fprintf(out,"}}\n"); fclose(out);
  return 0;
}
