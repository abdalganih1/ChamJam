#!/bin/sh
# builds «تيّار» into ./index.html (one self-contained file)
set -e
D="$(cd "$(dirname "$0")" && pwd)"
cd "$D/src"
{ cat head.html body.html
  echo '<script>'
  cat engine.js levels.js sound.js draw.js ui.js tutor.js game.js
  echo '</script>'; echo '<script src="../radaa.js" data-mission="1" data-key="idlib.orchard.prog" data-field="s" data-n="7"></script>'; echo '</body></html>'; } > "$D/index.html"
echo "built $(wc -c < "$D/index.html") bytes"
