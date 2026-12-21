#!/usr/bin/env bash
# نشر نسخة جديدة على GitHub Pages بمسار مُصدَّر (يمنع كاش المتصفح).
set -euo pipefail
cd "$(dirname "$0")"

N=$(cat .version 2>/dev/null || echo 1)
N=$((N + 1))
echo "$N" > .version
DIR="v$N"
rm -rf "$DIR"
mkdir -p "$DIR"
cp -r js css "$DIR"/
# المكتبة والمجسمات تفضل مجلد واحد مشترك في الجذر — النسخ بتشاور عليه بـ../../assets

python3 - "$DIR" <<'PYEOF'
import sys, glob, io
d = sys.argv[1]
def fix(pattern, old, new):
    for f in glob.glob(pattern):
        t = io.open(f, encoding='utf-8').read()
        if old in t:
            io.open(f, 'w', encoding='utf-8').write(t.replace(old, new))
fix(d + '/js/*.js', "'../assets/", "'../../assets/")
fix(d + '/js/game/*.js', "'../../assets/", "'../../../assets/")
fix(d + '/js/engine/*.js', "'../../assets/", "'../../../assets/")
PYEOF
# نسخة ثابتة (stable) عشان ألعاب HTML المصدَّرة تفضل شغالة بعد حذف النسخ القديمة
rm -rf stable
cp -r "$DIR" stable

# index.html في الجذر يحمّل النسخة الجديدة
python3 - "$N" <<'PY'
import sys, re
n = sys.argv[1]
s = open('index.html', encoding='utf-8').read()
s = re.sub(r'v\d+/css/', f'v{n}/css/', s)
s = re.sub(r'v\d+/js/boot\.js', f'v{n}/js/boot.js', s)
s = re.sub(r'"css/style\.css"', f'"v{n}/css/style.css"', s)
s = re.sub(r'"css/game\.css"', f'"v{n}/css/game.css"', s)
s = re.sub(r'"js/boot\.js"', f'"v{n}/js/boot.js"', s)
open('index.html', 'w', encoding='utf-8').write(s)
PY

# نسخة index.html داخل مجلد الإصدار (للاختبار المباشر على /vN/)
cp index.html "$DIR/index.html"
sed -i "s#v$N/css/#css/#g; s#v$N/js/boot.js#js/boot.js#g" "$DIR/index.html"

git add -A
git -c user.email=mnzxgh1@gmail.com -c user.name=elsayed-almlah commit -qm "deploy v$N" || true
git pull --rebase git@github.com:elsayed-almlah/almlah-3d-studio.git main || echo "pull: تعارض — راجع قبل الدفع"
git push git@github.com:elsayed-almlah/almlah-3d-studio.git main
echo "deployed v$N"
