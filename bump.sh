#!/bin/sh
# 版の番号を更新する（コミットの前に実行）。iPhone に新しい版を確実に読ませるため
V=$(date +%Y%m%d%H%M%S)
sed -i -E "s/(style\.css|app\.js|courts\.js|faces\.js|roster\.js|reads\.js|showdown\.js|draw\.js)\?v=[A-Za-z0-9]+/\1?v=$V/g" index.html
sed -i -E "s/^const APP_VERSION = '[A-Za-z0-9]+';/const APP_VERSION = '$V';/" app.js
printf '%s\n' "$V" > version.txt
echo "$V"
