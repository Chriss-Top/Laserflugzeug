'use strict';
// ===================================================================
//  Ballkanone (Beute von König Kralle): Ein Ball verschwindet nie. Er holt
//  sich einen Gegner nach dem anderen, bis man zurück in die Werkstatt geht
// ===================================================================
const MAX_BALLS = 8;          // so viele Bälle je Spieler; danach wird der nächste eigene Ball wieder geladen und neu geschossen

function throwBall(p, st, pal, dir, tilt) {
  const a = (dir > 0 ? tilt : Math.PI - tilt) + (p.land ? p.rot : 0), c = Math.cos(a), n = Math.sin(a), z = p.size;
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
function drawBall(b) {
  b.tail.forEach(([x, y], i) => { const k = i / b.tail.length; ctx.fillStyle = rgb(b.c, k * .35); ctx.beginPath(); ctx.arc(x, y, b.r * (.3 + k * .6), 0, TAU); ctx.fill(); });
  glowDot(b.x, b.y, b.r * 2.1, b.c);
  const g = ctx.createRadialGradient(b.x - b.r * .35, b.y - b.r * .4, 1, b.x, b.y, b.r);
  g.addColorStop(0, '#fff'); g.addColorStop(.4, rgb(b.c)); g.addColorStop(1, rgb(mix(b.c, [24, 8, 48], .55)));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#ffc933'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r, b.r * .35, T * 5, 0, TAU); ctx.stroke();
}
