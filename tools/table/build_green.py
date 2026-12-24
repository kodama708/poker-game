# 深緑の台：Gemini の元画像（table/green_original.png）から、紋章を分けて、上・真ん中・下の3枚に切り出す（12/24）
# 使い方：python3 tools/table/build_green.py table/green_original.png（リポジトリの一番上で実行。紋章は emblem.png、確認用の全体は table_clean.png に出る）
import numpy as np,cv2,math,sys
from PIL import Image
im=cv2.imread(sys.argv[1]).astype(np.float32); h,w=im.shape[:2]
cx,cy=416,531
yy,xx=np.mgrid[0:h,0:w].astype(np.float32); R=np.hypot(xx-cx,yy-cy)
felt=((xx>112)&(xx<722)&(yy>330)&(yy<1090)).astype(np.float32)
em=(R<180).astype(np.float32); ok=felt*(1-em)
# 紋章の下の明るさ（なめらかな面）を、まわりから2次式で推定
sel=(ok>0)&(R<330); X=lambda x,y:np.stack([np.ones_like(x),x,y,x*x,x*y,y*y,x**3,x*x*y,x*y*y,y**3,x**4,x*x*y*y,y**4],-1)
u,v=(xx-cx)/330,(yy-cy)/330
A=X(u[sel],v[sel]); full=X(u,v); L=np.zeros_like(im)
for c in range(3):
    k,*_=np.linalg.lstsq(A,im[...,c][sel],rcond=None); L[...,c]=full@k
# 模様（明るさで割ったもの）を、模様の周期の整数倍だけ下から写す
bl=lambda a:cv2.GaussianBlur(a,(0,0),30)
low=np.stack([bl(im[...,c]*ok)/np.maximum(bl(ok),1e-3) for c in range(3)],-1); pat=im/np.maximum(low,1)
P=53.55; M=np.float32([[1,0,0],[0,1,-7*P]]); src=cv2.warpAffine(pat,M,(w,h),flags=cv2.INTER_CUBIC)
mask=np.clip((186-R)/12,0,1)[...,None]
low2=low*(1-mask)+L*mask
clean=im*(1-mask)+np.clip(low2*src,0,255)*mask
# 紋章だけを取り出す：クリーンな布に対する暗さ → 黒に近い緑の透明画像
ratio=(im/np.maximum(clean,1)).mean(2); al=np.clip((0.90-ratio)/(0.90-0.56),0,1)*(R<176)
al[(R>62)&(R<133)&~((R<107)&(np.minimum(np.abs(xx-cx),np.abs(yy-cy))<20))]=0   # 輪を消し、4つのマークと光だけ残す
al[R<62]=0
n,lb,st,_=cv2.connectedComponentsWithStats((al>.25).astype(np.uint8))      # 布の模様の消し残し（小さな点）を消す
keep=np.isin(lb,[i for i in range(1,n) if st[i,4]>=70]); keep=cv2.dilate(keep.astype(np.uint8),np.ones((3,3)))>0; al[~keep]=0
S=4;big=np.zeros((h*S,w*S),np.uint8)
for d,ww in((126,4),(116.5,2)): cv2.circle(big,(int((cx+.5)*S),int((cy+.5)*S)),int(d*S),255,int(ww*S),cv2.LINE_AA)   # 正円で引き直す
al=np.maximum(al,cv2.resize(big,(w,h),interpolation=cv2.INTER_AREA)/255*.95)
s=cv2.resize(np.dstack([np.full((h,w,3),(28,52,10),np.float32),al*255*.72])[cy-178:cy+178,cx-178:cx+178],(534,534),interpolation=cv2.INTER_CUBIC)
cv2.imwrite('emblem.png',np.clip(s,0,255).astype(np.uint8))
# 外側を切り抜く
K=1400/597*w/1024;W=377*K;H=1400*w/1024;X0=(w-W)/2;Y0=68*w/1024;r=W/2-1.2
dx=np.abs(xx-w/2);t=Y0+W/2;b=Y0+H-W/2;dy=np.maximum(np.maximum(t-yy,yy-b),0);D=np.hypot(dx,dy)
out=np.dstack([clean,np.clip(r-D+.5,0,1)*255]);out=out[round(Y0):round(Y0+H),round(X0):round(X0+W)]
cv2.imwrite('table_clean.png',np.clip(out,0,255).astype(np.uint8));print(out.shape)

t=cv2.resize(out[...,:3],None,fx=1.6,fy=1.6,interpolation=cv2.INTER_CUBIC) if False else out[...,:3]
t=np.clip(t,0,255).astype(np.uint8);c=t.shape[1]//2;D='table/'
import os;os.makedirs(D,exist_ok=True)
for n,p in(('green_top',t[:c]),('green_mid',t[c:-c]),('green_bottom',t[-c:])): cv2.imwrite(D+n+'.jpg',p,[cv2.IMWRITE_JPEG_QUALITY,90,cv2.IMWRITE_JPEG_SAMPLING_FACTOR,cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444]);print(n,p.shape)
