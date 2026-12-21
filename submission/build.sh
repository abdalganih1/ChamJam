#!/usr/bin/env bash
# ردع الظلام — بناء حزمة التسليم الكاملة ورفعها إلى R2
#
#   bash submission/build.sh            # الحزمة: ملفات اللعبة + EXE + الأصول ومصادرها + الشرح (PDF)، ثم ضغط ورفع
#   bash submission/build.sh assets presentation zip upload   # أجزاء فقط (الترتيب لا يهم)
#
# الأجزاء: web windows game assets zip upload   (presentation و android و ios متوفرة عند الطلب)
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
NAME="RadaaAlZalam-ChamJam2026"
OUT="$WORK/$NAME"                                # الحزمة كما سيراها الحكّام
export ANDROID_HOME="${ANDROID_HOME:-/opt/android}"
SIGN="${SIGN:-$PF/submission/signing/keystore.properties}"   # مفتاح توقيع أندرويد (لا يُرفع أبداً)

PARTS=("$@"); [ ${#PARTS[@]} -eq 0 ] && PARTS=(web windows game assets zip upload)
has() { local p; for p in "${PARTS[@]}"; do [ "$p" = "$1" ] && return 0; done; return 1; }
log() { printf '\n\033[1;32m== %s\033[0m\n' "$*"; }
[ $# -eq 0 ] && rm -rf "$OUT" "$WORK/$NAME.zip"   # البناء الكامل يبدأ الحزمة نظيفة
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
}
need_dist() { [ -f "$DIST/index.html" ] || build_web; }

# نسخة للتطبيقات الأصلية: بلا Service Worker وبلا زر «ثبّت كتطبيق»
native_copy() {
  local dst="$1"; rm -rf "$dst"; mkdir -p "$dst"; cp -r "$DIST"/. "$dst"/
  rm -f "$dst/sw.js" "$dst/_headers" "$dst/serve.json"
  find "$dst" -name '*.md' -delete   # التوثيق كله PDF في 3-Assets/Sources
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
  # مثبّت exe بنقرة واحدة (يثبّت في مجلد ثابت ويشغّل) + النسخة المجلّدة
  local B="$WORK/ebld"; mkdir -p "$B"; cp "$HERE/electron/builder.json" "$B/eb.json"
  (cd "$B" && [ -d node_modules/electron-builder ] || (echo '{"name":"radaa-alzalam","version":"1.0.0","description":"Radaa Al-Zalam","author":"Techno Enjaz"}' > package.json && npm i --silent -D electron-builder@25))
  (cd "$B" && rm -rf out && npx electron-builder --win nsis --x64 --prepackaged "$WORK/win/RadaaAlZalam" --config eb.json >/dev/null)
  mkdir -p "$OUT/2-EXE"; rm -f "$OUT/2-EXE/RadaaAlZalam.exe"; cp "$B/out/RadaaAlZalam-Setup.exe" "$OUT/2-EXE/RadaaAlZalam-Setup.exe"
  cp "$HERE/electron/safe-start.bat" "$WORK/win/RadaaAlZalam/Safe-Start.bat"
  python3 "$HERE/tools/zipdir.py" "$OUT/2-EXE/RadaaAlZalam-Windows-folder.zip" "$WORK/win" RadaaAlZalam
}

# ---------- 5) ملفات اللعبة: الكود المصدري + النسخة المبنية الجاهزة للتشغيل ----------
mirror() { rm -rf "$2"; mkdir -p "$(dirname "$2")"; cp -r "$1" "$2"; }   # نسخة طبق الأصل
build_game() {
  need_dist; log "game: ملفات اللعبة"
  local G="$WORK/game/RadaaAlZalam-Game-Files"; rm -rf "$WORK/game"; mkdir -p "$G"
  (cd "$WORK/map" && git archive HEAD map-web rooms | tar -x -C "$G")   # مصدر الخريطة وخادم اللعب الجماعي
  rm -rf "$G/map-web/dist"; mv "$G/map-web" "$G/map-source"; mv "$G/rooms" "$G/team-server"
  mirror "$DIST" "$G/game"                                               # اللعبة كاملة (الخريطة + ألعاب المحافظات الخمس بمصادرها)
  rm -f "$G/game/serve.json"
  mkdir -p "$G/windows-app"; cp "$HERE/electron/main.js" "$HERE/electron/package.json" "$G/windows-app/"
  python3 "$HERE/tools/clean_package.py" "$G"
  find "$G" -name '*.md' -delete                                         # لا ملفات ملاحظات داخل ملفات اللعبة؛ التوثيق كله في 3-Assets/Sources
  mkdir -p "$OUT/1-Game-Files"
  python3 "$HERE/tools/zipdir.py" "$OUT/1-Game-Files/RadaaAlZalam-Game-Files.zip" "$WORK/game" RadaaAlZalam-Game-Files
}

# ---------- 6) الأصول ومصدر كل أصل ----------
build_assets() {
  need_dist; log "assets: الأصول ومصادرها"
  local A="$OUT/3-Assets"; rm -rf "$A"; mkdir -p "$A/Blender" "$A/Sources" "$A/Music"
  # بلندر: ملف .blend و.glb لكل نموذج، وفيديوهات البناء بالفأرة داخل المحرر
  local g f
  for g in idlib aleppo hama homs damascus map; do
    for f in "$PF/blender-video/$g"/*.blend "$PF/blender-video/$g"/*.glb "$PF/blender-video/mouse/$g"/*.blend "$PF/blender-video/mouse/$g"/*.glb; do
      [ -f "$f" ] && { mkdir -p "$A/Blender/$g"; cp "$f" "$A/Blender/$g/"; }; done
    for f in "$PF/blender-video/mouse/$g"/*.mp4; do [ -f "$f" ] && { mkdir -p "$A/Blender/$g/videos"; cp "$f" "$A/Blender/$g/videos/"; }; done
  done
  if [ -d "$PF/blender-video/mouse/godot" ]; then mkdir -p "$A/Godot"; cp "$PF/blender-video/mouse/godot"/* "$A/Godot/"; fi
  # أصول الحزمة المستخدمة في اللعبة (مجسمات، أصوات، خرائط) كما هي
  mirror "$WORK/map/map-web/public/assets" "$A/Game-Assets"
  # الموسيقى: أغاني المحافظات المستعملة فعلاً في اللعبة (تُنقل من Game-Assets حتى لا تتكرر)
  if [ -d "$A/Game-Assets/audio/gov" ]; then mv "$A/Game-Assets/audio/gov"/* "$A/Music/"; rmdir "$A/Game-Assets/audio/gov"; fi
  # المصادر والتراخيص
  cp -f "$PF/reports/audio-audit-2026-12-21/AUDIO_SOURCES.md" "$A/Sources/AUDIO_SOURCES.md" 2>/dev/null || cp "$HERE/docs/MUSIC_SOURCES.md" "$A/Sources/MUSIC_SOURCES.md"
  cp -f "$PF/submission/KIT_ASSETS_SOURCES.md" "$A/Sources/GAME-ASSETS_SOURCES.md" 2>/dev/null || true
  cp -f "$PF/reports/assets-sources-report.pdf" "$A/Sources/" 2>/dev/null || true
  for g in aleppo presentation; do cp -f "$PF/$g/ASSETS_SOURCES.md" "$A/Sources/ASSETS_SOURCES-$g.md" 2>/dev/null || true; done
  find "$DIST/games" -iname 'ASSETS*.md' | while read -r f; do
    cp "$f" "$A/Sources/$(echo "${f#$DIST/games/}" | tr '/' '-')"; done
  python3 "$HERE/tools/clean_package.py" "$A"
  python3 "$HERE/tools/gen_readme.py" "$HERE/docs/README.md" "$DIST/games.json" "$OUT/اقرأني.md"
}

# ---------- 6ب) العرض التقديمي وما يُعرض معه ----------
build_presentation() {
  log "presentation"
  local P="$OUT/4-Presentation"; rm -rf "$P"; mkdir -p "$P"
  for f in radaa-alzalam-chamjam.pptx radaa-alzalam-chamjam-preview.pdf techno-enjaz-intro.mp4; do
    cp -f "$PF/presentation/$f" "$P/" 2>/dev/null || true; done
  for f in "$PF/blender-video/mouse"/*.mp4; do [ -f "$f" ] && cp "$f" "$P/"; done   # مقتطفات العمل على Blender وGodot
}

# ---------- 7) فحص الأسرار ثم الضغط ----------
secret_scan() {
  log "فحص الأسرار"
  local hits
  hits=$(grep -rIlE '(CLOUDFLARE_API_TOKEN|GH_TOKEN|EXPO_TOKEN)=[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|sk-[A-Za-z0-9]{30,}|-----BEGIN (RSA |EC )?PRIVATE KEY' "$OUT" "$WORK/game" 2>/dev/null || true)
  for z in "$OUT"/*/*.zip; do
    if unzip -l "$z" 2>/dev/null | grep -qiE '\.env$|\.jks$|keystore\.properties|\.dev\.vars'; then hits="$hits $z"; fi
  done
  if [ -n "$hits" ]; then echo "⚠️ ملفات مشبوهة: $hits"; exit 1; fi
  echo "لا أسرار."
}
build_zip() {
  secret_scan; log "zip: الحزمة الكاملة"
  python3 "$HERE/tools/tree.py" "$OUT" "شجرة-الملفات.pdf" > "$WORK/tree.txt"
  { echo "# شجرة ملفات التسليم"; echo; echo '```'; cat "$WORK/tree.txt"; echo '```'; } > "$OUT/شجرة-الملفات.md"
  python3 "$HERE/tools/md2pdf.py" "$OUT"     # كل ملفات md تتحوّل PDF بمحرك md2.dev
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
    args+=("$f" "$PREFIX/$rel"); done < <(find "$OUT" -type f -print0)
  python3 "$HERE/tools/zipdir.py" "$WORK/3-Assets.zip" "$OUT" --store 3-Assets; args+=("$WORK/3-Assets.zip" "$PREFIX/3-Assets.zip")
  [ -f "$WORK/$NAME.zip" ] && args+=("$WORK/$NAME.zip" "$PREFIX/$NAME.zip")
  args+=("$WORK/index.html" "$PREFIX/index.html")
  PRUNE="$PREFIX" python3 "$HERE/tools/r2up.py" "$BUCKET" "${args[@]}"
  echo; echo "الرابط: $PUBLIC/$PREFIX/index.html"
}

has web && build_web
has android && build_android
has ios && build_ios
has windows && build_windows
has game && build_game
has assets && build_assets
has presentation && build_presentation
has zip && build_zip
has upload && upload
log "تم"
