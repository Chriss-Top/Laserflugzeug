'use strict';
// ===================================================================
//  Ballkanone (Beute von König Kralle): Ein Ball verschwindet nie. Er holt
//  sich einen Gegner nach dem anderen, bis man zurück in die Werkstatt geht
// ===================================================================
const MAX_BALLS = 8;          // so viele Bälle je Spieler; danach wird der nächste eigene Ball wieder geladen und neu geschossen

function throwBall(p, st, pal, dir, tilt) {
  const a = p.tower ? p.aim : (dir > 0 ? tilt : Math.PI - tilt) + (p.land ? p.rot : 0), c = Math.cos(a), n = Math.sin(a), z = p.size;
  const mine = F.balls.filter(b => b.p === p), near = (b) => (b.free ? 0 : 1e6) + Math.hypot(b.x - p.x, b.y - p.y);
  const ball = mine.length < MAX_BALLS ? {} : mine.sort((a, b) => near(a) - near(b))[0];
  if (!ball.p) F.balls.push(ball);
  Object.assign(ball, { x: p.x + c * 70 * z, y: p.y + 8 + n * 70 * z, vx: c * 800, vy: n * 800, t: 2.2, free: false, p,
    c: pal.rainbow ? hue(T * .5 % 1) : pal.p[0], dmg: st.gun.dmg + (p.giant ? 1 : 0), r: p.giant ? 40 : 26, frost: st.frost, wob: Math.random() * TAU, tail: [] });
}
function updateBalls(dt) {
  for (const b of F.balls) {
    const p = b.p;
    let goal = null, v = 800;
    if (b.free) {                                       // jagt den nächsten Gegner, sonst kreist er um das Flugzeug
      let best = 1200;
      if (!F.over) for (const e of F.foes) if (!e.fall && !(e.ballT > T) && Math.hypot(e.x - p.x, e.y - p.y) < 1300) { const d = Math.hypot(e.x - b.x, e.y - b.y); if (d < best) { best = d; goal = e; } }
      if (!goal) {
        const a = T * 2.4 + b.wob, r = 150 * p.size; goal = { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r * .75 };
        v = clamp(Math.hypot(goal.x - b.x, goal.y - b.y) * 5, 120, 1500);
      }
    } else {
      if ((b.t -= dt) < 0) b.free = true;               // daneben: kommt zurück und sucht selbst weiter
      const e = nearest(b.x, b.y, Math.sign(b.vx), 700); if (e && Math.abs(e.y - b.y) < 200) goal = e;      // Zielhilfe
    }
    if (goal) { const l = Math.hypot(goal.x - b.x, goal.y - b.y) || 1, k = Math.min(1, dt * (b.free ? 6 : 4)); b.vx += ((goal.x - b.x) / l * v - b.vx) * k; b.vy += ((goal.y - b.y) / l * v - b.vy) * k; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    const g = groundY(b.x) - b.r; if (b.y > g) { b.y = g; b.vy = -Math.abs(b.vy) * .8; }                    // hüpft am Boden
    b.tail.push([b.x, b.y]); if (b.tail.length > 12) b.tail.shift();
    if (!F.over) for (const e of F.foes) {
      if (e.fall || e.ballT > T || Math.hypot(e.x - b.x, e.y - b.y) > e.d.r * .8 + b.r) continue;
      e.ballT = T + .5; hitFoe(e, b.dmg, b.x, b.y);
      if (b.frost && !e.fall) { e.ice = e.d.boss ? 1.2 : 3; e.dance = 0; }
      b.free = true;
    }
    for (const q of F.bombs) if (q.t > 0 && Math.hypot(q.x - b.x, q.y - b.y) < 30 + b.r) { q.t = 0; puff(q.x, q.y, [220, 130, 255], 14, 260, 6); sfx.hit(); }
  }
}
// König Kralle ist besiegt: Sein Ball wird sofort eingebaut und kann gleich geschossen werden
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
