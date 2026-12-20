#!/bin/sh
# builds «مدينة البتّات» into ./index.html (one file; three.js from the CDN import map)
set -e
D="$(cd "$(dirname "$0")" && pwd)"
cd "$D/src"
{ cat head.html body.html
  echo '<script>setTimeout(function(){var b=document.getElementById("boot");if(b&&!b.classList.contains("off"))document.getElementById("bootTxt").textContent="تعذّر تحميل المحرك — تحقّق من الاتصال ثم أعد المحاولة";},20000)</script>'
  echo '<script type="module">'
  echo "import * as THREE from 'three';"
  echo "import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';"
  echo "import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';"
  echo "import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';"
  echo "import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';"
  echo "import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';"
  echo "import { loadModel, find, piece, bake } from '../glbkit.js';"
  cat logic.js levels.js sound.js svg.js r3.js hall3d.js board3d.js city3d.js ui.js tutor.js game.js | grep -v "^if (typeof module !== 'undefined')"
  echo '</script>'; echo '<script src="../radaa.js" data-mission="1" data-key="idlib.bits.save" data-field="done" data-n="3" data-ids="night,door,fire"></script>'; echo '</body></html>'; } > "$D/index.html"
echo "built $(wc -c < "$D/index.html") bytes"
