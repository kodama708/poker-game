# 黒と金の台：Gemini の元画像から、真ん中の紋章を丸く切り出し（ポットの中心に置くため）、台を上・真ん中・下の3枚に分ける（12/24）
# 使い方：python3 tools/table/build_gold.py table/gold_original.png（リポジトリの一番上で実行）
import cv2,sys,numpy as np
im=cv2.imread(sys.argv[1]).astype(np.float32);h,w=im.shape[:2]
x0,x1,y0,y1=57,775,55,1193;cx,cy,r=416,554,169.5
yy,xx=np.mgrid[0:h,0:w].astype(np.float32);R=np.hypot(xx-cx,yy-cy)
e=im[cy-169:cy+170,cx-169:cx+170]   # 丸く切り抜くのは style.css（border-radius）。PNG より軽い JPEG にするため
cv2.imwrite('table/gold_emblem.jpg',np.clip(cv2.resize(e,(510,510),interpolation=cv2.INTER_CUBIC),0,255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,90])
# 紋章の跡を、模様の周期（71.5px）の5つ分下の布で埋める。明るさは左右の布に合わせる
src=cv2.warpAffine(im,np.float32([[1,0,0],[0,1,-357.5]]),(w,h),flags=cv2.INTER_CUBIC)
ring=(R>178)&(R<215);k=im[ring].mean(0)/src[ring].mean(0);m=np.clip((177-R)/5,0,1)[...,None]
t=np.clip(im*(1-m)+src*k*m,0,255).astype(np.uint8)[y0:y1,x0:x1];c=(x1-x0)//2
q=[cv2.IMWRITE_JPEG_QUALITY,91,cv2.IMWRITE_JPEG_SAMPLING_FACTOR,cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444]
for n,p in(('top',t[:c]),('mid',t[c:-c]),('bottom',t[-c:])):cv2.imwrite(f'table/gold_{n}.jpg',p,q);print(n,p.shape)
