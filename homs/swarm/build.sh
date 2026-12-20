#!/bin/sh
# builds «سرب» into ./index.html (one file; three.js from ../vendor via import map)
set -e
D="$(cd "$(dirname "$0")" && pwd)"
cd "$D/src"
{ cat head.html body.html
  echo '<script>setTimeout(function(){var b=document.getElementById("boot");if(b&&!b.classList.contains("off"))document.getElementById("bootTxt").textContent="تعذّر تحميل المحرك — تحقّق من الاتصال ثم أعد المحاولة";},20000)</script>'
  echo '<script>/* ChamJam no-scroll rule: shrink screens and sheets to fit */(function(){function fit(){document.querySelectorAll(".scroll").forEach(function(s){var w=s.firstElementChild;if(!w||!s.offsetParent)return;w.style.transform="";w.style.transformOrigin="top center";var k=Math.min(1,s.clientHeight/w.scrollHeight);if(k<1)w.style.transform="scale("+k.toFixed(3)+")";});document.querySelectorAll(".sheet .card").forEach(function(c){c.style.scale="";var k=Math.min(1,(innerHeight*0.94)/c.scrollHeight);if(k<1)c.style.scale=k.toFixed(3);});}addEventListener("resize",fit);new MutationObserver(function(){requestAnimationFrame(fit)}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["class"]});if(document.fonts)document.fonts.ready.then(fit);setTimeout(fit,500);})();</script>'
  echo '<script type="module">'
  echo "import * as THREE from 'three';"
  cat engine.js levels.js sound.js view3d.js editor.js game.js | grep -v "^if (typeof module !== 'undefined')"
  echo '</script>'; echo '</body></html>'; } > "$D/index.html"
echo "built $(wc -c < "$D/index.html") bytes"
