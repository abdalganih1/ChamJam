#!/usr/bin/env bash
# ردع الظلام — بناء حزمة التسليم الكاملة ورفعها إلى R2
#
#   bash submission/build.sh            # كل شيء: ويب + أندرويد + آيفون + ويندوز + وثائق + ضغط + رفع
#   bash submission/build.sh web android upload   # أجزاء فقط (الترتيب لا يهم)
#
# الأجزاء: web android ios windows docs source zip upload
# المتطلبات: node 22، java 21، Android SDK في $ANDROID_HOME (يُنزَّل تلقائياً إن غاب)، python3 + boto3،
#            CLOUDFLARE_API_TOKEN و CLOUDFLARE_ACCOUNT_ID للرفع.
set -euo pipefail
export LC_ALL=C.UTF-8 LANG=C.UTF-8   # أسماء الملفات العربية داخل الزيب تظهر صحيحة على ويندوز

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/.." && pwd)"
WORK="${WORK:-/home/user/radaa-build}"           # مجلد عمل مؤقت (خارج المستودع)
PF="${PF:-/mnt/project-files}"                   # ملفات المشروع المشتركة (تقارير، فيديوهات، عرض)
MAP_BRANCH="${MAP_BRANCH:-claude/project-thread-9h83pj}"
BUCKET="${BUCKET:-hermes-share}"
PREFIX="${PREFIX:-radaa/chamjam-2026}"
PUBLIC="https://pub-644c69c8d7454f63a376767d070558e9.r2.dev"
NAME="RadaaAlZalam-Submission"
OUT="$WORK/$NAME"                                # الحزمة كما سيراها الحكّام
export ANDROID_HOME="${ANDROID_HOME:-/opt/android}"
SIGN="${SIGN:-$PF/submission/signing/keystore.properties}"   # مفتاح توقيع أندرويد (لا يُرفع أبداً)

PARTS=("$@"); [ ${#PARTS[@]} -eq 0 ] && PARTS=(web android ios windows docs source zip upload)
has() { local p; for p in "${PARTS[@]}"; do [ "$p" = "$1" ] && return 0; done; return 1; }
log() { printf '\n\033[1;32m== %s\033[0m\n' "$*"; }
mkdir -p "$WORK" "$OUT"

# ---------- 1) الويب: الخريطة + كل ألعاب المحافظات (نفس ما يُنشر على radaa-map.pages.dev) ----------
DIST="$WORK/map/map-web/dist"
build_web() {
  log "web: بناء الخريطة وجمع ألعاب المحافظات من فروعها"
  cd "$REPO"; git fetch -q origin "$MAP_BRANCH"
  rm -rf "$WORK/map"; git worktree prune; git worktree add -f --detach "$WORK/map" "origin/$MAP_BRANCH" >/dev/null
  cd "$WORK/map/map-web"; npm ci --silent; npx vite build; node collect.mjs; node postbuild.mjs
  python3 "$HERE/tools/clean_package.py" "$DIST"
  echo '{"cleanUrls": false}' > "$DIST/serve.json"   # npx serve بدون cleanUrls وإلا تنكسر روابط .html
  mkdir -p "$OUT/Web"; rm -f "$OUT/Web/RadaaAlZalam-Web.zip"
  python3 "$HERE/tools/zipdir.py" "$OUT/Web/RadaaAlZalam-Web.zip" "$DIST" .
}
need_dist() { [ -f "$DIST/index.html" ] || build_web; }

# نسخة للتطبيقات الأصلية: بلا Service Worker وبلا زر «ثبّت كتطبيق»
native_copy() {
  local dst="$1"; rm -rf "$dst"; mkdir -p "$dst"; cp -r "$DIST"/. "$dst"/
  rm -f "$dst/sw.js" "$dst/_headers"
  sed -i 's|</head>|<style>#install-btn{display:none!important}</style><script>window.RADAA_NATIVE=1</script></head>|' "$dst/index.html"
}

# ---------- 2) أندرويد: APK أصلي (Capacitor WebView) يعمل بلا إنترنت ----------
build_android() {
  need_dist; log "android: بناء APK"
  if [ ! -x "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" ]; then
    mkdir -p "$ANDROID_HOME"; cd "$ANDROID_HOME"
    curl -sLo clt.zip https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip
    unzip -qo clt.zip; mkdir -p cmdline-tools/latest
    mv cmdline-tools/bin cmdline-tools/lib cmdline-tools/NOTICE.txt cmdline-tools/source.properties cmdline-tools/latest/ 2>/dev/null || true
    yes | cmdline-tools/latest/bin/sdkmanager --sdk_root="$ANDROID_HOME" "platform-tools" "platforms;android-35" "build-tools;35.0.0" >/dev/null
  fi
  local M="$WORK/mobile"; rm -rf "$M"; mkdir -p "$M"
  cp "$HERE/mobile/package.json" "$HERE/mobile/capacitor.config.json" "$M/"
  native_copy "$M/www"
  cd "$M"; npm i --silent; npx cap add android >/dev/null
  local A="$M/android"
  cp "$HERE/mobile/MainActivity.java" "$A/app/src/main/java/sy/technoenjaz/radaa/MainActivity.java"
  sed -i 's|android:name=".MainActivity"|android:name=".MainActivity"\n            android:screenOrientation="sensorLandscape"|' "$A/app/src/main/AndroidManifest.xml"
  local d n s f
  for d in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do n=${d%%:*}; s=${d##*:}
    for f in ic_launcher ic_launcher_round; do convert "$M/www/icon-512.png" -resize ${s}x${s} "$A/app/src/main/res/mipmap-$n/$f.png"; done
    convert "$M/www/icon-maskable-512.png" -resize $((s*108/48))x$((s*108/48)) "$A/app/src/main/res/mipmap-$n/ic_launcher_foreground.png"
  done
  sed -i 's/#FFFFFF/#000000/' "$A/app/src/main/res/values/ic_launcher_background.xml"
  echo "sdk.dir=$ANDROID_HOME" > "$A/local.properties"
  local task=assembleDebug apk="$A/app/build/outputs/apk/debug/app-debug.apk"
  if [ -f "$SIGN" ]; then   # توقيع ثابت حتى تُثبَّت التحديثات فوق النسخة القديمة
    python3 - "$A/app/build.gradle" "$SIGN" <<'PY'
import sys; p, s = sys.argv[1], sys.argv[2]; g = open(p).read()
cfg = "    signingConfigs { release {\n        def kp = new Properties(); kp.load(new FileInputStream('%s'))\n        storeFile file(kp['storeFile']); storePassword kp['storePassword']; keyAlias kp['keyAlias']; keyPassword kp['keyPassword']\n    } }\n    buildTypes {" % s
g = g.replace("    buildTypes {", cfg, 1).replace("minifyEnabled false", "minifyEnabled false\n            signingConfig signingConfigs.release", 1)
open(p, 'w').write(g)
PY
    task=assembleRelease; apk="$A/app/build/outputs/apk/release/app-release.apk"
  fi
  (cd "$A" && ./gradlew $task --no-daemon -q)
  mkdir -p "$OUT/Android"; cp "$apk" "$OUT/Android/RadaaAlZalam.apk"
  cp "$HERE/docs/Android.md" "$OUT/Android/اقرأني-أندرويد.md"
}

# ---------- 3) آيفون: تثبيت PWA + مشروع Xcode جاهز (Capacitor iOS) ----------
build_ios() {
  need_dist; log "ios: مشروع Xcode"
  local M="$WORK/mobile-ios"; rm -rf "$M"; mkdir -p "$M"
  cp "$HERE/mobile/package.json" "$HERE/mobile/capacitor.config.json" "$M/"
  native_copy "$M/www"
  cd "$M"; npm i --silent; npx cap add ios >/dev/null 2>&1 || true
  mkdir -p "$OUT/iPhone"; rm -f "$OUT/iPhone/RadaaAlZalam-iOS-Xcode.zip"
  python3 "$HERE/tools/zipdir.py" "$OUT/iPhone/RadaaAlZalam-iOS-Xcode.zip" . --exclude ios/App/App/public/ package.json capacitor.config.json www ios
  cp "$HERE/docs/iPhone.md" "$OUT/iPhone/اقرأني-آيفون.md"
}

# ---------- 4) ويندوز: RadaaAlZalam.exe (Electron) يعمل بلا متصفح وبلا إنترنت ----------
build_windows() {
  need_dist; log "windows: بناء exe"
  local E="$WORK/electron"; rm -rf "$E"; mkdir -p "$E"
  cp "$HERE/electron/package.json" "$HERE/electron/main.js" "$E/"
  native_copy "$E/game"; cp "$DIST/icon-512.png" "$E/icon.png"
  convert "$E/icon.png" -define icon:auto-resize=256,128,64,48,32,16 "$E/icon.ico"
  cd "$E"; npm i --silent
  npx @electron/packager . RadaaAlZalam --platform=win32 --arch=x64 --out="$WORK/win" --overwrite --no-asar \
     --ignore='^/node_modules' --app-copyright="Techno Enjaz" >/dev/null
  (cd "$HERE/tools" && [ -d node_modules ] || (cd "$HERE/tools" && npm i --silent resedit@2 pe-library))
  node "$HERE/tools/seticon.mjs" "$WORK/win/RadaaAlZalam-win32-x64/RadaaAlZalam.exe" "$E/icon.ico"
  rm -rf "$WORK/win/RadaaAlZalam"; mv "$WORK/win/RadaaAlZalam-win32-x64" "$WORK/win/RadaaAlZalam"
  cp "$HERE/docs/Windows.md" "$WORK/win/RadaaAlZalam/اقرأني.md"
  mkdir -p "$OUT/Windows"; rm -f "$OUT/Windows/RadaaAlZalam-Windows.zip"
  python3 "$HERE/tools/zipdir.py" "$OUT/Windows/RadaaAlZalam-Windows.zip" "$WORK/win" RadaaAlZalam
  cp "$HERE/docs/Windows.md" "$OUT/Windows/اقرأني-ويندوز.md"
}

# ---------- 5) الوثائق والتقارير والفيديوهات من ملفات المشروع ----------
mirror() { rm -rf "$2"; mkdir -p "$(dirname "$2")"; cp -r "$1" "$2"; }   # نسخة طبق الأصل
build_docs() {
  log "docs: تقارير، عرض، فيديوهات، أصول بلندر"
  need_dist; python3 "$HERE/tools/gen_readme.py" "$HERE/docs/README.md" "$DIST/games.json" "$OUT/اقرأني-أولاً.md"
  cp "$HERE/docs/Web.md" "$OUT/Web/اقرأني-ويب.md" 2>/dev/null || { mkdir -p "$OUT/Web"; cp "$HERE/docs/Web.md" "$OUT/Web/اقرأني-ويب.md"; }
  rm -rf "$OUT/Reports"   # تقارير التدقيق الداخلية (قوائم عيوب) لا تُسلَّم للمحكّمين؛ تقرير مصادر الأصول في Assets-Sources
  mirror "$PF/presentation" "$OUT/Presentation"; rm -f "$OUT/Presentation/deck-source.tgz"
  # فيديوهات Muse الترويجية ممنوع تسليمها (قرار صاحب المشروع 2026-12-21): لا تُضاف أبداً
  rm -rf "$OUT/Videos"
  # أصول بلندر: كل نموذج مع سكربته و.blend و.glb وفيديو البناء
  mirror "$PF/blender-video" "$OUT/Assets-Blender"; find "$OUT/Assets-Blender" -name '*.blend1' -delete
  mkdir -p "$OUT/Assets-Sources"; cp "$HERE/docs/MUSIC_SOURCES.md" "$OUT/Assets-Sources/MUSIC_SOURCES.md"
  cp -f "$PF/reports/assets-sources-report.pdf" "$OUT/Assets-Sources/" 2>/dev/null || true
  for g in aleppo presentation; do cp -f "$PF/$g/ASSETS_SOURCES.md" "$OUT/Assets-Sources/ASSETS_SOURCES-$g.md" 2>/dev/null || true; done
  if [ -f "$DIST/index.html" ]; then
    find "$DIST/games" -maxdepth 2 -iname 'ASSETS*.md' | while read -r f; do
      cp "$f" "$OUT/Assets-Sources/$(echo "${f#$DIST/games/}" | tr '/' '-')"; done
  fi
  mirror "$PF/music" "$OUT/Music"
  python3 "$HERE/tools/clean_package.py" "$OUT/Assets-Sources" "$OUT/Assets-Blender" "$OUT/Music"
}

# ---------- 6) الكود المصدري الكامل ----------
build_source() {
  need_dist; log "source: الكود المصدري"
  local S="$WORK/source/RadaaAlZalam-Source"; rm -rf "$WORK/source"; mkdir -p "$S"
  (cd "$WORK/map" && git archive HEAD map-web rooms | tar -x -C "$S")
  rm -rf "$S/map-web/dist"
  cp -r "$DIST/games" "$S/games"           # مصدر كل محافظة كما جُمع من فرعها
  find "$S/games" -name node_modules -prune -exec rm -rf {} +
  mkdir -p "$S/blender"; (cd "$REPO" && git fetch -q origin claude/project-thread-86deqs && git archive origin/claude/project-thread-86deqs blender | tar -x -C "$S") || true
  mkdir -p "$S/native-wrappers"; cp -r "$HERE/electron" "$HERE/mobile" "$S/native-wrappers/"   # غلاف ويندوز وأندرويد/آيفون
  python3 "$HERE/tools/clean_package.py" "$S"
  mkdir -p "$OUT/Source"; rm -f "$OUT/Source/RadaaAlZalam-Source.zip"
  python3 "$HERE/tools/zipdir.py" "$OUT/Source/RadaaAlZalam-Source.zip" "$WORK/source" RadaaAlZalam-Source
}

# ---------- 7) فحص الأسرار ثم الضغط ----------
secret_scan() {
  log "فحص الأسرار"
  local hits
  hits=$(grep -rIlE '(CLOUDFLARE_API_TOKEN|GH_TOKEN|EXPO_TOKEN)=[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|sk-[A-Za-z0-9]{30,}|-----BEGIN (RSA |EC )?PRIVATE KEY' "$OUT" "$WORK/source" 2>/dev/null || true)
  for z in "$OUT"/*/*.zip; do
    if unzip -l "$z" 2>/dev/null | grep -qiE '\.env$|\.jks$|keystore\.properties|\.dev\.vars'; then hits="$hits $z"; fi
  done
  if [ -n "$hits" ]; then echo "⚠️ ملفات مشبوهة: $hits"; exit 1; fi
  echo "لا أسرار."
}
build_zip() {
  secret_scan; log "zip: الحزمة الكاملة"
  date -u +"%Y-%m-%d %H:%M UTC" > "$OUT/BUILD.txt"
  python3 "$HERE/tools/zipdir.py" "$WORK/$NAME.zip" "$WORK" --store "$NAME"
  ls -lh "$WORK/$NAME.zip"
}

# ---------- 8) الرفع إلى R2 (كل جزء منفصلاً + الحزمة الكاملة + صفحة فهرس) ----------
upload() {
  log "upload → $PUBLIC/$PREFIX/"
  python3 -c 'import boto3' 2>/dev/null || pip install -q boto3
  python3 "$HERE/tools/make_index.py" "$OUT" "$PUBLIC/$PREFIX" "$WORK/index.html"
  local args=() f rel
  while IFS= read -r -d '' f; do rel="${f#$OUT/}"
    case "$rel" in Assets-Blender/*|Music/*) continue;; esac   # تُرفع كحزم مضغوطة أدناه
    args+=("$f" "$PREFIX/$rel"); done < <(find "$OUT" -type f -print0)
  for d in Assets-Blender Music; do
    [ -d "$OUT/$d" ] || continue
    python3 "$HERE/tools/zipdir.py" "$WORK/$d.zip" "$OUT" --store "$d"; args+=("$WORK/$d.zip" "$PREFIX/$d.zip"); done
  [ -f "$WORK/$NAME.zip" ] && args+=("$WORK/$NAME.zip" "$PREFIX/$NAME.zip")
  args+=("$WORK/index.html" "$PREFIX/index.html")
  PRUNE="$PREFIX" python3 "$HERE/tools/r2up.py" "$BUCKET" "${args[@]}"
  echo; echo "الرابط: $PUBLIC/$PREFIX/index.html"
}

has web && build_web
has android && build_android
has ios && build_ios
has windows && build_windows
has docs && build_docs
has source && build_source
has zip && build_zip
has upload && upload
log "تم"
