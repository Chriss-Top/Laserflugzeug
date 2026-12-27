'use strict';
// ===================================================================
//  Laserturm: auf dem Dach der Werkstatt, zum Abschießen der
//  Krallenflieger, die draußen herumfliegen. Zu zweit gibt es zwei.
//  Tippen oder Maus halten = dorthin schießen, Tasten links/rechts = zielen
// ===================================================================
const TOWER_CD = .24;
function towerize(p) {                  // macht aus einem Piloten einen Turm
  p.tower = true; p.x = save.two ? (p.id ? 78 : -78) : 0;
  p.y = groundY(0) - (save.two ? 205 : 217); p.vy = 0; p.aim = -Math.PI / 2 + (p.id ? .5 : -.1); p.inv = 1e9; p.kick = 0;
}
function startTower() { if (scene === 'shop' && !shop.launch) { store(); shop.grow = {}; startFlight(true); sfx.start(); say('Laserturm! Tippe auf die Krallenflieger.'); } }

// Punkt auf dem Bildschirm anvisieren
function aimAt(pl, px, py) {
  const p = F.ps[pl]; if (!p) return;
  const { s, oy } = view(), a = Math.atan2(F.cam.y + (py - oy) / s - p.y, F.cam.x + px / s - p.x);
  p.aim = a > Math.PI / 2 ? -Math.PI + .06 : clamp(a, -Math.PI + .06, -.06);
}
function updateTower(p, i, dt) {
  p.cd -= dt; p.kick *= Math.exp(-dt * 14);
  const finger = [...pointers.values()].find(q => q.pl === p.id);
  if (finger) aimAt(p.id, finger.cx, finger.cy);
  else {
    const t = i.left ? -1 : i.right ? 1 : 0;
    p.spin = t ? Math.min(1, (p.spin || .35) + dt * 1.6) : .35;       // erst langsam, dann schneller
    p.aim = clamp(p.aim + t * p.spin * 2.1 * dt, -Math.PI + .06, -.06);
  }
  if (!(finger || i.fire || i.flap) || p.cd > 0) return;
  p.kick = 1;
  if (p.st.gun && p.st.gun.mega) { p.cd = p.st.gun.cd; return shootMega(p, p.aim, p.x + Math.cos(p.aim) * 110, p.y + Math.sin(p.aim) * 110); }
  if (p.st.gun && p.st.gun.ball) { p.cd = p.st.gun.cd; throwBall(p, p.st, p.pal, 1, 0); return sfx.laser(3); }
  p.cd = TOWER_CD;
  // Zielhilfe: ist ein Gegner fast in der Schusslinie, dorthin schießen
  let a = p.aim, best = .16;
  for (const e of F.foes) if (!e.fall) { const q = Math.atan2(e.y - p.y, e.x - p.x), d = Math.abs(q - p.aim); if (d < best) { best = d; a = q; } }
  const c = Math.cos(a), n = Math.sin(a), col = p.pal.rainbow ? hue(T * .5 % 1) : p.pal.p[0];
  F.shots.push({ x: p.x + c * 85, y: p.y + n * 85, vx: c * 1150, vy: n * 1150, dmg: 1, c: col, aim: 0, w: 1.6, t: 1.3 });
  puff(p.x + c * 88, p.y + n * 88, col, 3, 120, 4); sfx.laser(1);
}
// Krallenflieger kreisen über der Werkstatt
function orbit(e) {
  const w = view().vw * .4;
  return { x: Math.sin(T * .45 + e.wob) * w, y: F.p.y - 215 + Math.sin(T * .8 + e.wob * 2) * 110, size: 1, roll: 0, inv: 1, hp: 1 };
}
function drawTower(p) {
  const c = p.pal.rainbow ? hue(T * .1 % 1) : p.pal.p[0], x = p.x, y = p.y;
  ctx.strokeStyle = rgb(c, .16); ctx.lineWidth = 5; ctx.setLineDash([4, 22]); ctx.lineCap = 'round';                // Ziellinie
  ctx.beginPath(); ctx.moveTo(x + Math.cos(p.aim) * 95, y + Math.sin(p.aim) * 95); ctx.lineTo(x + Math.cos(p.aim) * 900, y + Math.sin(p.aim) * 900); ctx.strokeStyle = rgb(c, .55); ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'butt';
  ctx.fillStyle = '#43206a'; ctx.strokeStyle = '#ffc933'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x - 38, y + 44); ctx.lineTo(x - 22, y + 4); ctx.lineTo(x + 22, y + 4); ctx.lineTo(x + 38, y + 44); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.translate(x, y); ctx.rotate(p.aim); ctx.translate(-p.kick * 12, 0);
  ctx.fillStyle = '#2a1442'; ctx.strokeStyle = rgb(c); ctx.lineWidth = 4;
  for (const [a, b, h] of [[8, 58, 14], [58, 84, 8]]) { ctx.beginPath(); ctx.rect(a, -h, b - a, h * 2); ctx.fill(); ctx.stroke(); }
  for (const q of [22, 36, 50]) { ctx.beginPath(); ctx.moveTo(q, -14); ctx.lineTo(q, 14); ctx.stroke(); }
  ctx.restore();
  glowDot(x + Math.cos(p.aim) * 84, y + Math.sin(p.aim) * 84, 20 + 22 * p.kick, c);
  ctx.fillStyle = '#54287a'; ctx.strokeStyle = rgb(c); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, 29, 0, TAU); ctx.fill(); ctx.stroke();
  drawPilot(ctx, x, y - 1, 19, Math.cos(p.aim) < 0 ? -1 : 1);
  if (save.two) { ctx.fillStyle = rgb(c); ctx.beginPath(); ctx.arc(x, y + 62, 16, 0, TAU); ctx.fill(); ctx.fillStyle = '#170a28'; ctx.font = '700 24px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(p.id + 1, x, y + 70); }
}
