#!/bin/sh
# builds «ورشة الروبوت» into ./index.html (one file, no external JS)
set -e
D="$(cd "$(dirname "$0")" && pwd)"
cd "$D/src"
{ cat head.html body.html
  echo '<script>'
  cat core.js levels.js car.js view3d.js arm.js labs.js ui.js game.js
  echo '</script>'; echo '<script src="../radaa.js" data-mission="2" data-key="idlib.bara.prog" data-field="s" data-n="6"></script>'; echo '</body></html>'; } > "$D/index.html"
echo "built $(wc -c < "$D/index.html") bytes"
