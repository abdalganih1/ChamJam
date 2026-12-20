#!/bin/sh
# builds «تروس» into ./index.html (one self-contained file)
set -e
D="$(cd "$(dirname "$0")" && pwd)"
cd "$D/src"
{ cat head.html body.html
  echo '<script>'
  cat engine.js levels.js sol.js sound.js draw.js game.js | grep -v "^if (typeof module !== 'undefined')"
  echo '</script>'; echo '</body></html>'; } > "$D/index.html"
echo "built $(wc -c < "$D/index.html") bytes"
