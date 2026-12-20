#!/bin/sh
# builds «معصرة إدلب» (نسخة الخط والنظام صفر) into ./index.html (one self-contained file)
set -e
D="$(cd "$(dirname "$0")" && pwd)"
cd "$D/src"
{ cat head.html body.html
  echo '<script>'
  cat engine.js levels.js sol.js sound.js draw.js game.js | grep -v "^if (typeof module !== 'undefined')"
  echo '</script>'
  echo '<script type="module">'; cat room3d.js; echo '</script>'; echo '<script src="../radaa.js" data-mission="0" data-key="idlib.press2.prog" data-field="done" data-n="99" data-ids="1,2,3"></script>'; echo '</body></html>'; } > "$D/index.html"
echo "built $(wc -c < "$D/index.html") bytes"
