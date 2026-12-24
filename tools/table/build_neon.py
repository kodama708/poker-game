# ネオンの台：Gemini の元画像を、アプリの台の形に合わせて、上・真ん中・下の3枚に切り出す（12/24）
# ① 真ん中の2本の輪を消す（ポットと中心をそろえるため、輪は style.css の .feltEm で描く）
# ② ふちが少し太く描かれていて場の両端のカードに重なるので、ふちだけ細くする
# 使い方：python3 tools/table/build_neon.py table/neon_original.png（リポジトリの一番上で実行）
import cv2,sys,numpy as np
im=cv2.imread(sys.argv[1]);h,w=im.shape[:2]
x0,x1,y0,y1=53,779,50,1197   # 台の外側の線
yy,xx=np.mgrid[0:h,0:w].astype(np.float32)
R=np.hypot(xx-416,yy-531);m=(((R>150)&(R<174))*255).astype(np.uint8)
im=cv2.inpaint(im,m,5,cv2.INPAINT_TELEA)
g=cv2.GaussianBlur(im,(0,0),4);a=np.clip((12-np.abs(R-162))/6+1,0,1)[...,None];im=(im*(1-a)+g*a).astype(np.uint8)
# ふち：外側の線からの距離 d を、内側ほど外へ寄せる（元の 0〜69px → 0〜48px）
r=(x1-x0)/2;cx=(x0+x1)/2;t0=y0+r;b0=y1-r
px=xx-cx;py=np.where(yy<t0,yy-t0,np.where(yy>b0,yy-b0,0));rho=np.maximum(np.hypot(px,py),1e-3);d=r-rho
src=np.interp(d,[-60,0,48,150,2000],[-60,0,69,150,2000]).astype(np.float32);k=(r-src)/rho
im=cv2.remap(im,(cx+px*k).astype(np.float32),(yy+py*(k-1)).astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
t=im[y0:y1,x0:x1];c=(x1-x0)//2;q=[cv2.IMWRITE_JPEG_QUALITY,90,cv2.IMWRITE_JPEG_SAMPLING_FACTOR,cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444]
for n,p in(('top',t[:c]),('mid',t[c:-c]),('bottom',t[-c:])):cv2.imwrite(f'table/neon_{n}.jpg',p,q);print(n,p.shape)
