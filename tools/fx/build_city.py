# 賞金圏の演出：明かりのついた街（city.jpg）と、同じ絵から作った明かりの消えた街（city_off.jpg）（12/24）
# 使い方：python3 tools/fx/build_city.py（リポジトリの一番上で実行）
import numpy as np
from PIL import Image,ImageFilter
im=Image.open('fx/city_original.png').convert('RGB');im.save('fx/city.jpg',quality=88,subsampling=0)
a=np.asarray(im).astype(np.float32);y=a@np.array([.3,.59,.11],np.float32)
sat=a.max(2)-a.min(2);lit=np.clip((np.maximum(sat,y)-55)/70,0,1)          # ネオンや窓など、光っている所
base=np.asarray(im.filter(ImageFilter.GaussianBlur(9))).astype(np.float32)@np.array([.3,.59,.11],np.float32)
v=np.minimum(y,34+.12*y)*(1-lit)+(16+.07*base+.05*y)*lit
o=v[...,None]*np.array([.62,.55,1.0],np.float32)*1.75
Image.fromarray(np.clip(o,0,255).astype(np.uint8)).save('fx/city_off.jpg',quality=84)
