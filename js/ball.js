'use strict';
// ===================================================================
//  Ballkanone (Beute vom ersten Chefflieger): Der Ball fliegt geradeaus
//  wie ein Laser, geht aber durch jeden getroffenen Gegner hindurch und
//  hüpft am Boden weiter. Er verschwindet erst weit außerhalb des Bildes.
// ===================================================================
function throwBall(p, st, pal, dir, tilt) {
  const a = p.tower ? p.aim : (dir > 0 ? tilt : Math.PI - tilt) + (p.land ? p.rot : 0), c = Math.cos(a), n = Math.sin(a), z = p.size;
  F.balls.push({ x: p.x + c * 70 * z, y: p.y + 8 + n * 70 * z, vx: c * 900, vy: n * 900,
    c: pal.rainbow ? hue(T * .5 % 1) : pal.p[0], dmg: st.gun.dmg + (p.giant ? 1 : 0), r: p.giant ? 40 : 26, aim: p.tower ? 0 : st.aim, frost: st.frost, hit: new Set(), tail: [] });
}
function updateBalls(dt) {
  for (const b of F.balls) {
    if (b.aim && !b.hit.size) {                         // gleiche kleine Zielhilfe wie beim Laser, nur bis zum ersten Treffer
      const e = nearest(b.x, b.y, Math.sign(b.vx), 620);
      if (e && Math.abs(e.y - b.y) < 90 + b.aim * 55) b.vy += clamp((e.y - b.y) * 9, -1, 1) * 900 * b.aim * dt;
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
    const g = groundY(b.x) - b.r; if (b.y > g) { b.y = g; b.vy = -Math.max(60, Math.abs(b.vy) * .8); }
    b.tail.push([b.x, b.y]); if (b.tail.length > 10) b.tail.shift();
    for (const e of F.foes) {
      if (e.fall || b.hit.has(e) || Math.hypot(e.x - b.x, e.y - b.y) > e.d.r * .8 + b.r) continue;
      b.hit.add(e); hitFoe(e, b.dmg, b.x, b.y);
      if (b.frost && !e.fall) { e.ice = e.d.boss ? 1.2 : 3; e.dance = 0; }
    }
    for (const q of F.bombs) if (q.t > 0 && Math.hypot(q.x - b.x, q.y - b.y) < 30 + b.r) { q.t = 0; puff(q.x, q.y, [220, 130, 255], 14, 260, 6); sfx.hit(); }
  }
  F.balls = F.balls.filter(b => F.ps.some(p => Math.hypot(b.x - p.x, b.y - p.y) < 3200));      // längst nicht mehr zu sehen
}
// Der erste Chefflieger ist besiegt: Der Ball wird sofort eingebaut und kann gleich geschossen werden
function takeKingBall() {
  save.ballIn = 1;
  for (const p of F.ps) { const b = buildOf(p.id); b.gun = 'ball'; p.st = planeStats(b); p.model = planeModel(b); p.cd = 0; }
}
function drawBall(b) {          // sieht aus wie der Ball von König Kralle, mit Ring in der Farbe des Spielers
  const c = [200, 90, 255];
  b.tail.forEach(([x, y], i) => { const k = i / b.tail.length; ctx.fillStyle = rgb(c, k * .35); ctx.beginPath(); ctx.arc(x, y, b.r * (.3 + k * .6), 0, TAU); ctx.fill(); });
  drawClawBall(b.x, b.y, b.r / 24);
  ctx.strokeStyle = rgb(b.c); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 1.2, 0, TAU); ctx.stroke();
}
function drawClawBall(x, y, z = 1) {
  glowDot(x, y, 46 * z, [200, 90, 255]); ctx.save(); ctx.translate(x, y); ctx.rotate(T * 5); ctx.scale(z, z); ctx.fillStyle = '#ffeccd';
  for (let i = 0; i < 3; i++) { ctx.rotate(TAU / 3); ctx.beginPath(); ctx.moveTo(8, -7); ctx.quadraticCurveTo(28, -6, 22, 14); ctx.quadraticCurveTo(20, 2, 8, 5); ctx.fill(); }
  ctx.restore();
}
