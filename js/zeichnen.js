'use strict';
// ===================================================================
//  Zeichnen: 3D-Modelle aus Laserlinien und die Welt draußen
// ===================================================================
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, T = 0, sharp = 2;     // sharp: höchste Bildschärfe, sinkt auf langsamen Tablets
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, sharp);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
}
window.addEventListener('resize', resize);
resize();
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

const rgb = (c, a = 1) => 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')';
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function hue(h) { const f = (n) => { const k = (n + h * 6) % 6; return 255 * (1 - .62 * clamp(Math.min(k, 4 - k), 0, 1)); }; return [f(5), f(3), f(1)]; }
function hash(k) { const s = Math.sin(k * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); }

const VIEW_EL = 0.36;   // Blick leicht von oben, wie beim Vogelspiel
function makeProj(yaw, pitch, roll) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll), ce = Math.cos(VIEW_EL), se = Math.sin(VIEW_EL);
  return (p) => {
    const x = p[0], y = p[1], z = p[2];
    const y1 = y * cr - z * sr, z1 = y * sr + z * cr;
    const x2 = x * cp - y1 * sp, y2 = x * sp + y1 * cp;
    const x3 = x2 * cy - z1 * sy, z3 = x2 * sy + z1 * cy;
    return [x3, -(y2 * ce - z3 * se), y2 * se + z3 * ce];
  };
}

function path(g, q, close) {
  g.beginPath();
  g.moveTo(q[0][0], q[0][1]);
  for (let i = 1; i < q.length; i++) g.lineTo(q[i][0], q[i][1]);
  if (close) g.closePath();
}

// o: x, y, sc, yaw, pitch, roll, pal, rainbow, st, power, flash, alpha, grow: {Bauteil: 0..1}
// Gibt die Punkte zurück, an denen gerade ein Laser baut.
function drawModel(g, model, o) {
  const pr = makeProj(o.yaw || 0, o.pitch || 0, o.roll || 0), items = [], tips = [];
  const col = (c, x) => typeof c === 'number' ? (o.rainbow && c < 2 ? hue((((x + c * 40) / 150 - T * .25) % 1 + 1) % 1) : o.pal[c]) : c;
  for (const part of model.parts) {
    let list = part.faces, k = o.grow ? o.grow[part.key] : undefined;
    if (k === undefined) k = 1;
    if (k >= 1 && part.dyn) list = list.concat(part.dyn(T, o.st));
    const n = list.length * k;
    for (let i = 0; i < list.length && i < n; i++) {
      const f = list[i], q = f.p.map(pr);
      let d = 0; for (const v of q) d += v[2]; d /= q.length;
      const now = k < 1 && i + 1 >= n;
      if (now) tips.push([o.x + q[0][0] * o.sc, o.y + q[0][1] * o.sc], [o.x + q[q.length - 1][0] * o.sc, o.y + q[q.length - 1][1] * o.sc]);
      items.push({ f, q, d, now });
    }
  }
  items.sort((a, b) => a.d - b.d);
  g.save();
  g.translate(o.x, o.y); if (o.rot) g.rotate(o.rot); g.scale(o.sc, o.sc);
  if (o.alpha !== undefined) g.globalAlpha = o.alpha;
  g.lineJoin = 'round';
  const back = Math.cos(o.yaw || 0) < 0 ? -1 : 1;
  for (const { f, q, now } of items) {
    if (f.flame) {
      const [x, y] = q[0], pw = (o.power || 0) * (1 + .18 * Math.sin(T * 47 + f.r)), e = pr([f.p[0][0] - f.r * (1.5 + 4 * pw), f.p[0][1], f.p[0][2]]);
      const c = f.c || [120, 220, 255];
      for (const [w, cc, l] of [[f.r * 1.7, rgb(c, .35), 1], [f.r, rgb(c, .8), .8], [f.r * .45, '#fff', .55]]) {
        g.strokeStyle = cc; g.lineWidth = w; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x, y); g.lineTo(lerp(x, e[0], l), lerp(y, e[1], l)); g.stroke();
      }
      g.lineCap = 'butt';
    } else if (f.pilot) drawPilot(g, q[0][0], q[0][1], f.r, back);
    else if (f.eye) {
      const [x, y] = q[0], r = f.r;
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      g.fillStyle = '#20062e'; g.beginPath(); g.arc(x + back * r * .3, y + r * .15, r * .48, 0, TAU); g.fill();
      g.strokeStyle = '#20062e'; g.lineWidth = r * .55;                 // böse Augenbraue
      g.beginPath(); g.moveTo(x - back * r * 1.1, y - r * 1.05); g.lineTo(x + back * r * 1.1, y - r * .25); g.stroke();
    } else {
      let c = col(f.c, f.p[0][0]);
      const a = q[0], b = q[1], e = q[q.length - 1];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = e[0] - a[0], vy = e[1] - a[1], vz = e[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1, li = Math.abs((nx * .25 - ny * .75 + nz * .6) / l);
      if (o.flash || now) c = [255, 255, 255];
      path(g, q, true);
      g.fillStyle = f.c === 2 ? rgb(c, .1 + li * .16) : rgb(mix([24, 8, 48], c, .16 + li * .5), .93);
      g.fill();
      if (f.c !== 2 || now) { g.strokeStyle = rgb(c, .26); g.lineWidth = now ? 9 : 5; g.stroke(); }
      g.strokeStyle = rgb(mix(c, [255, 255, 255], .35), f.c === 2 ? .5 : 1); g.lineWidth = f.c === 2 ? .9 : 1.5; g.stroke();
    }
  }
  g.restore();
  return tips;
}

function drawPilot(g, x, y, r, dir) {
  g.fillStyle = '#ff8a3d'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();                              // Helm
  g.fillStyle = '#ffd9b0'; g.beginPath(); g.ellipse(x + dir * r * .25, y + r * .22, r * .66, r * .58, 0, 0, TAU); g.fill();
  g.fillStyle = '#2a1442';
  for (const s of [0, .55]) { g.beginPath(); g.arc(x + dir * r * (.12 + s), y + r * .08, r * .13, 0, TAU); g.fill(); }
  g.strokeStyle = '#2a1442'; g.lineWidth = r * .13; g.beginPath(); g.arc(x + dir * r * .38, y + r * .3, r * .28, .25, Math.PI - .25); g.stroke();
}

// kleines Vorschaubild eines Bauteils
function drawThumb(canvas, faces, dyn, paint, yaw = .75) {
  const w = canvas.clientWidth || 130, h = canvas.clientHeight || 72, d = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = w * d; canvas.height = h * d;
  const g = canvas.getContext('2d'), pr = makeProj(yaw, 0, 0);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const f of faces.concat(dyn ? dyn(0) : [])) for (const v of f.p) { const q = pr(v); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  const sc = Math.min((w - 12) / (x1 - x0), (h - 10) / (y1 - y0), 1.6);
  g.scale(d, d);
  drawModel(g, { parts: [{ faces, dyn }] }, { x: w / 2 - (x0 + x1) / 2 * sc, y: h / 2 - (y0 + y1) / 2 * sc, sc, yaw, pal: paint.p, rainbow: paint.rainbow, power: .5 });
}

function glowDot(x, y, r, c, a = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgb([255, 255, 255], a)); g.addColorStop(.18, rgb(mix(c, [255, 255, 255], .5), a)); g.addColorStop(.4, rgb(c, .4 * a)); g.addColorStop(1, rgb(c, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
function beam(x0, y0, x1, y1, c, w = 1) {
  ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
  ctx.strokeStyle = rgb(c, .3); ctx.lineWidth = 9 * w; ctx.stroke();
  ctx.strokeStyle = rgb(c, .9); ctx.lineWidth = 4 * w; ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.7 * w; ctx.stroke();
  ctx.lineCap = 'butt';
}
function starPath(x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .48 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  ctx.closePath();
}

// ===================================================================
//  Welt draußen: Abendhimmel, Berge, Dorf
// ===================================================================
let WORLD_H = 720;            // sichtbare Höhe, zu zweit 920 (weiter weg)
const TOP_Y = -4700;
let STAGE = null;              // gerade geflogene Welt (welten.js), sonst zu Hause
function groundY(x) { if (STAGE) return stageFloor(x); return 610 + 28 * Math.sin(x * .0021) + 18 * Math.sin(x * .0053 + 1.3) + 8 * Math.sin(x * .013 + .4); }

const skyTop = (up, sp) => rgb(mix(mix([44, 22, 92], [12, 5, 34], up), [8, 3, 24], sp));
function drawSky(w, h, up, sp = 0) {   // up: 0 = am Boden, 1 = ganz oben; sp: 1 = Weltall
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, skyTop(up, sp));
  g.addColorStop(.45, rgb(mix(mix([136, 48, 128], [40, 18, 84], up), [18, 8, 46], sp)));
  g.addColorStop(.78, rgb(mix(mix([240, 104, 104], [96, 36, 120], up), [36, 14, 74], sp)));
  g.addColorStop(1, rgb(mix(mix([255, 182, 112], [176, 62, 124], up), [58, 20, 92], sp)));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}
function drawStars(w, h, cx, cy, up) {
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 90; i++) {
    const x = ((hash(i) * w * 1.1 - cx * .03) % (w * 1.1) + w * 1.1) % (w * 1.1), y = (hash(i + 500) * h * 1.2 - cy * .06) % (h * 1.2);
    const a = clamp((.2 + up) * (1.2 - y / h * (cy < -1700 ? .3 : 1)), 0, 1) * (.6 + .4 * Math.sin(T * 2 + i));
    if (a <= .02) continue;
    ctx.globalAlpha = a; const r = 1 + hash(i + 90) * 2; ctx.fillRect(x, y, r, r);
  }
  ctx.globalAlpha = 1;
}
function drawRange(w, h, cx, base, amp, f, seed, c) {
  ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, h + 5);
  for (let x = 0; x <= w + 24; x += 24) { const u = (x + cx) * f + seed; ctx.lineTo(x, base - amp * (.5 * Math.sin(u) + .3 * Math.sin(u * 2.3 + 1) + .2 * Math.abs(Math.sin(u * 5.1)))); }
  ctx.lineTo(w + 24, h + 5); ctx.fill();
}
function drawCloud(x, y, s, a) {
  ctx.fillStyle = 'rgba(255,190,170,' + a + ')';
  ctx.beginPath();
  for (const [dx, dy, r] of [[-60, 8, 26], [-26, -6, 36], [18, -14, 42], [58, 4, 30]]) { ctx.moveTo(x + (dx + r) * s, y + dy * s); ctx.arc(x + dx * s, y + dy * s, r * s, 0, TAU); }
  ctx.rect(x - 60 * s, y + 6 * s, 118 * s, 28 * s);
  ctx.fill();
}

// alles in Weltkoordinaten, cam = linke obere Ecke
function drawWorld(cam, vw) {
  if (STAGE) return drawStage(cam, vw);
  const up = clamp((720 - WORLD_H - cam.y) / 1700, 0, 1);
  const sp = clamp((-1500 - cam.y) / 700, 0, 1);
  drawSky(vw, WORLD_H, up, sp);
  drawStars(vw, WORLD_H, cam.x, cam.y, up);
  const sx = vw * .7, sy = 430 - cam.y * .22;
  if (sy < WORLD_H + 260) {
    const g = ctx.createRadialGradient(sx, sy, 60, sx, sy, 260);
    g.addColorStop(0, 'rgba(255,226,150,.55)'); g.addColorStop(1, 'rgba(255,180,120,0)');
    ctx.fillStyle = g; ctx.fillRect(sx - 260, sy - 260, 520, 520);
    ctx.fillStyle = '#ffe3a0'; ctx.beginPath(); ctx.arc(sx, sy, 82, 0, TAU); ctx.fill();
  }
  drawRange(vw, WORLD_H, cam.x * .12, 520 + (WORLD_H - 720) * .6 - cam.y * .3, 90, .006, 1, '#8c3a7c');
  drawRange(vw, WORLD_H, cam.x * .3, 580 + (WORLD_H - 720) * .5 - cam.y * .5, 60, .0045, 4, '#5c2468');
  ctx.save(); ctx.translate(-cam.x, -cam.y);
  for (let i = Math.floor((cam.x - 200) / 420); i <= (cam.x + vw + 200) / 420; i++)
    for (let j = 0; j < 4; j++) { const k = i * 4 + j; drawCloud(i * 420 + hash(k) * 300, 330 - j * 480 - hash(k + 7) * 380, .6 + hash(k + 3) * .9, .2 + .16 * hash(k + 9)); }
  if (cam.y > -260) drawLand(cam.x, vw);
  if (cam.y < -1400) for (const o of planetsIn(cam.x - 600, cam.x + vw + 600)) if (o.y + o.r * 2 > cam.y && o.y - o.r * 2 < cam.y + WORLD_H) drawPlanet(o);
  ctx.restore();
}
function drawLand(x0, vw) {
  const a = Math.floor((x0 - 150) / 150), b = Math.ceil((x0 + vw + 150) / 150);
  for (let i = a; i <= b; i++) {
    const h = hash(i * 3 + 1), x = i * 150 + hash(i) * 80, y = groundY(x) + 6;
    if (Math.abs(x) < 330) continue;
    if (h < .55) {                                            // Tanne
      const s = .8 + hash(i + 40) * .7;
      ctx.fillStyle = '#26103f'; ctx.fillRect(x - 5 * s, y - 20 * s, 10 * s, 22 * s);
      ctx.fillStyle = h < .3 ? '#2f5a5c' : '#24474f';
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x - (34 - k * 8) * s, y - (16 + k * 24) * s); ctx.lineTo(x, y - (62 + k * 24) * s); ctx.lineTo(x + (34 - k * 8) * s, y - (16 + k * 24) * s); ctx.fill(); }
    } else if (h < .8) {                                      // Häuschen mit Licht
      const w = 60 + hash(i + 11) * 30;
      ctx.fillStyle = '#4b2563'; ctx.fillRect(x - w / 2, y - 48, w, 52);
      ctx.fillStyle = '#b13f5c'; ctx.beginPath(); ctx.moveTo(x - w / 2 - 10, y - 46); ctx.lineTo(x, y - 86); ctx.lineTo(x + w / 2 + 10, y - 46); ctx.fill();
      ctx.fillStyle = '#ffd36b'; ctx.fillRect(x - w * .3, y - 34, 15, 16); ctx.fillRect(x + w * .3 - 15, y - 34, 15, 16);
    }
  }
  if (x0 < 500 && x0 + vw > -500) drawHangar();
  ctx.beginPath(); ctx.moveTo(x0 - 30, 1000);
  for (let x = x0 - 30; x <= x0 + vw + 30; x += 24) ctx.lineTo(x, groundY(x));
  ctx.lineTo(x0 + vw + 30, 1000); ctx.closePath();
  ctx.fillStyle = '#2d1548'; ctx.fill(); ctx.strokeStyle = '#ff8f7a'; ctx.lineWidth = 5; ctx.stroke();
}
function drawHangar() {
  const y = groundY(0) + 12;
  ctx.fillStyle = '#43206a'; ctx.beginPath(); ctx.moveTo(-210, y); ctx.lineTo(-210, y - 110); ctx.quadraticCurveTo(0, y - 270, 210, y - 110); ctx.lineTo(210, y); ctx.fill();
  ctx.strokeStyle = '#ffc933'; ctx.lineWidth = 6; ctx.stroke();
  ctx.fillStyle = '#170a28'; ctx.beginPath(); ctx.moveTo(-150, y); ctx.lineTo(-150, y - 90); ctx.quadraticCurveTo(0, y - 200, 150, y - 90); ctx.lineTo(150, y); ctx.fill();
  glowDot(0, y - 70, 90, [60, 235, 255], .7);
  if (F && F.turret) return;
  ctx.fillStyle = '#ffc933'; ctx.font = '700 25px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Werkstatt', 0, y - 200);
}
function drawCoin(x, y, r, t) {
  const k = Math.cos(t), a = Math.max(.16, Math.abs(k));
  ctx.fillStyle = '#a86500'; ctx.beginPath(); ctx.ellipse(x + (k > 0 ? 3 : -3) * (1 - a), y, r * a, r, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffc933'; ctx.beginPath(); ctx.ellipse(x, y, r * a * .93, r * .93, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#fff3b8'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(x, y, r * a * .68, r * .68, 0, 0, TAU); ctx.stroke();
}
