# 一騎打ちの演出：緑の背景から剣だけを切り抜き、火花は軽い JPEG にする（12/24）
# 使い方：python3 tools/fx/build_duel.py（リポジトリの一番上で実行）
import numpy as np
from PIL import Image
a=np.asarray(Image.open('fx/duel_sword_original.png').convert('RGB')).astype(np.float32)
r,g,b=a[...,0],a[...,1],a[...,2];m=np.maximum(r,b)
al=np.clip(1-(g-m-12)/200,0,1);al[g-m>205]=0
bg=np.array([0,255,0],np.float32)
c=np.where(al[...,None]>.02,(a-bg*(1-al[...,None]))/np.maximum(al[...,None],.02),0)   # 半透明のふちから緑を抜く
c[...,1]=np.minimum(c[...,1],np.maximum(c[...,0],c[...,2])+4)
o=np.dstack([np.clip(c,0,255),al*255]).astype(np.uint8)
ys,xs=np.where(al>.05);x0=min(xs.min(),756-xs.max()-1);o=o[ys.min():ys.max()+1,x0:756-x0]
print('sword',o.shape);Image.fromarray(o).save('fx/duel_sword.webp',quality=90,alpha_quality=100,method=6)
Image.open('fx/duel_spark_original.png').convert('RGB').save('fx/duel_spark.jpg',quality=88,subsampling=0)
