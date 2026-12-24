# 絵札 12 枚：Gemini の元画像（cards/K0_original.png など。0♠ 1♥ 2♦ 3♣）を切り取り、表示用の小さい JPEG にする（12/24）
# 使い方：python3 tools/cards/build_cards.py（リポジトリの一番上で実行）。絵を差し替えたら courts.js の CARD_VER を上げる
from PIL import Image
import os
DY={'J3':78,'K3':22,'J1':18}   # 下へずらす量（盾や帽子がちょうど入るように）
t=0
for r in 'JQK':
    for s in range(4):
        k=f'{r}{s}';y=56+DY.get(k,0)
        Image.open(f'cards/{k}_original.png').convert('RGB').crop((14,y,740,y+1065)).resize((342,502),Image.LANCZOS).save(f'cards/{k}.jpg',quality=88,subsampling=0)
        t+=os.path.getsize(f'cards/{k}.jpg')
print('合計',t)
