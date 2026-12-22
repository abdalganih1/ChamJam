// خامات مرسومة إجرائياً على Canvas (بدون صور مولدة): فسيفساء الأموي، رخام الصحن، حجر أبلق
import * as THREE from 'three';

function tex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

// فسيفساء ذهبية بأشجار وقصور خضراء، بروح فسيفساء الجامع الأموي
export const mosaic = (rep = [8, 1]) => tex(512, 128, (g, w, h) => {
  g.fillStyle = '#c9952e'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1600; i++) { // تسيرات
    g.fillStyle = `hsl(${40 + Math.random() * 10},${60 + Math.random() * 25}%,${45 + Math.random() * 20}%)`;
    g.fillRect(Math.random() * w, Math.random() * h, 3, 3);
  }
  for (let k = 0; k < 6; k++) {
    const x = 20 + k * 86;
    if (k % 2 === 0) { // شجرة
      g.fillStyle = '#6b4a22'; g.fillRect(x + 18, 70, 6, 50);
      g.fillStyle = '#1f6b45';
      for (let j = 0; j < 4; j++) { g.beginPath(); g.ellipse(x + 21, 30 + j * 12, 20 - j * 3, 14, 0, 0, 7); g.fill(); }
      g.fillStyle = '#2f8f5f'; g.beginPath(); g.ellipse(x + 15, 36, 8, 6, 0, 0, 7); g.fill();
    } else { // قصر بقناطر
      g.fillStyle = '#e8dcc0'; g.fillRect(x, 50, 50, 60);
      g.fillStyle = '#2a6f8f'; g.fillRect(x - 4, 44, 58, 8);
      g.fillStyle = '#1f4f3a';
      for (let j = 0; j < 3; j++) { g.beginPath(); g.moveTo(x + 5 + j * 15, 110); g.lineTo(x + 5 + j * 15, 74); g.arc(x + 10 + j * 15, 74, 5, Math.PI, 0); g.lineTo(x + 15 + j * 15, 110); g.fill(); }
      g.fillStyle = '#e8dcc0'; g.beginPath(); g.arc(x + 25, 44, 12, Math.PI, 0); g.fill();
    }
  }
  g.fillStyle = '#7a1f2a'; g.fillRect(0, 0, w, 6); g.fillRect(0, h - 6, w, 6);
}, rep);

export const marble = (rep = [6, 3]) => tex(256, 256, (g, w, h) => {
  g.fillStyle = '#e9e4d8'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = `rgba(140,130,115,${Math.random() * 0.25})`; g.lineWidth = 1 + Math.random() * 2;
    g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 60; y += (Math.random() - 0.5) * 60; g.lineTo(x, y); }
    g.stroke();
  }
  g.strokeStyle = 'rgba(90,80,70,.5)'; g.lineWidth = 2;
  g.strokeRect(0, 0, w, h);
  g.strokeStyle = 'rgba(110,40,40,.35)'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28);
}, rep);

// حجر أبلق: صفوف بيضاء وسوداء متناوبة كما في عمارة دمشق
export const ablaq = (rep = [4, 2]) => tex(256, 256, (g, w, h) => {
  for (let r = 0; r < 8; r++) {
    g.fillStyle = r % 3 === 2 ? '#3b3734' : '#d8c8a8'; g.fillRect(0, r * 32, w, 32);
    for (let c = 0; c < 6; c++) {
      g.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; g.fillRect(c * 44 + (r % 2) * 22, r * 32, 44, 32);
      g.strokeStyle = 'rgba(60,50,40,.35)'; g.strokeRect(c * 44 + (r % 2) * 22, r * 32, 44, 32);
    }
  }
}, rep);

export const stone = (rep = [4, 2]) => tex(256, 256, (g, w, h) => {
  g.fillStyle = '#d6c4a0'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 5; c++) {
    g.fillStyle = `rgba(${90 + Math.random() * 40},${70 + Math.random() * 30},40,${0.05 + Math.random() * 0.1})`;
    g.fillRect(c * 52 + (r % 2) * 26, r * 32, 52, 32);
    g.strokeStyle = 'rgba(80,65,45,.3)'; g.strokeRect(c * 52 + (r % 2) * 26, r * 32, 52, 32);
  }
}, rep);

// نافذة مقوسة مضيئة (شفافة الأطراف)
export const archGlow = () => tex(64, 128, (g, w, h) => {
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#ffe7a8'); grd.addColorStop(1, '#ff9a3c');
  g.fillStyle = grd;
  g.beginPath(); g.moveTo(6, h); g.lineTo(6, 34); g.arc(32, 34, 26, Math.PI, 0); g.lineTo(58, h); g.fill();
  g.strokeStyle = '#4a3020'; g.lineWidth = 3; g.beginPath(); g.moveTo(32, 10); g.lineTo(32, h); g.moveTo(6, 70); g.lineTo(58, 70); g.stroke();
});
