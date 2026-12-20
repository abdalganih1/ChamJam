#!/bin/sh
# builds «مطبخ الروبوت» into ./index.html (one file; three.js from the CDN import map)
set -e
D="$(cd "$(dirname "$0")" && pwd)"
cd "$D/src"
{ cat head.html body.html
  echo '<script>setTimeout(function(){var b=document.getElementById("boot");if(b&&!b.classList.contains("off"))document.getElementById("bootTxt").textContent="تعذّر تحميل المحرك — تحقّق من الاتصال ثم أعد المحاولة";},20000)</script>'
  echo '<script type="module">'
  echo "import * as THREE from 'three';"
  cat data.js engine.js levels.js sound.js view3d.js editor.js game.js unplug.js maker.js | grep -v "^if (typeof module !== 'undefined')"
  echo 'boot();'
  echo '</script>'; echo '</body></html>'; } > "$D/index.html"
echo "built $(wc -c < "$D/index.html") bytes"
