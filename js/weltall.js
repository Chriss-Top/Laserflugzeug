'use strict';
// ===================================================================
//  Weltall: Kugelplaneten mit eigener Schwerkraft und besondere Teile,
//  die es nur auf dem jeweiligen Planeten gibt
// ===================================================================
const SPACE_Y = -1700;        // darüber ist Weltall: keine Krallenflieger
const PERIOD = 7800;          // danach wiederholen sich die Planeten, man findet also immer welche
const PLANETS = [             // gift: Winkel, an dem das Geschenk steht
  { id: 'zoom', name: 'Riesenplanet', x: 700, y: -2650, r: 270, gift: .35, c: [96, 214, 120], d: [28, 110, 92], spot: [170, 245, 130] },
  { id: 'frost', name: 'Eisplanet', x: 2000, y: -3350, r: 215, gift: -2.6, c: [150, 225, 255], d: [52, 96, 190], spot: [235, 250, 255] },
  { id: 'feuer', name: 'Feuerplanet', x: 3300, y: -2700, r: 240, gift: 2.4, c: [255, 122, 62], d: [122, 18, 52], spot: [255, 214, 80] },
  { id: 'regenbogen', name: 'Bonbonplanet', x: 4600, y: -3700, r: 225, gift: .9, c: [255, 150, 210], d: [150, 48, 150], spot: [255, 225, 245] },
  { id: 'ringe', name: 'Ringplanet', x: 5900, y: -2800, r: 235, gift: -.3, c: [255, 212, 110], d: [170, 82, 60], spot: [255, 240, 185], ring: 1 },
  { id: 'disco', name: 'Discoplanet', x: 7200, y: -3500, r: 210, gift: 2.9, c: [186, 132, 255], d: [70, 30, 140], spot: [120, 240, 255] }
];
// alle Planeten (mit Wiederholungen) zwischen zwei x-Werten
function planetsIn(x0, x1) {
  const out = [];
  for (const q of PLANETS) for (let k = Math.ceil((x0 - q.x) / PERIOD); q.x + k * PERIOD <= x1; k++) out.push({ q, x: q.x + k * PERIOD, y: q.y, r: q.r });
  return out;
}
const giftOf = (o) => PART['star.' + o.q.id];
const giftAt = (o) => ({ x: o.x + Math.cos(o.q.gift) * (o.r + 46), y: o.y + Math.sin(o.q.gift) * (o.r + 46) });

// ---- Schwerkraft und Landen ----
function pullOf(p, dt) {
  if (p.esc > 0) {                                  // gerade gestartet: weg vom Planeten
    p.esc -= dt; p.x += p.ex * 430 * p.esc * dt; p.y += p.ey * 430 * p.esc * dt;
    return;
  }
  if (p.y > SPACE_Y || F.over) return;
  for (const o of planetsIn(p.x - 900, p.x + 900)) {
    const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy) || 1, on = o.r + 30 * p.size;
    if (d < on) {
      p.land = { o, a: Math.atan2(dy, dx), t: 0, free: false }; p.vy = 0; p.circ = 0; p.roll = 0;
      p.yaw = facing(p) * -Math.sin(p.land.a) >= 0 ? 0 : Math.PI;          // rollt in Flugrichtung weiter
      puff(o.x + dx / d * o.r, o.y + dy / d * o.r, o.q.spot, 16, 220, 7); sfx.land();
      banner(o.q.name + '!', 1.8); say('Gelandet auf dem ' + o.q.name + (owns(giftOf(o)) ? '' : '. Fahr zum Geschenk!'));
      return;
    }
    if (d < o.r * 2.3) { const g = 230 * clamp(1 - (d - o.r) / (o.r * 1.3), 0, 1); p.x -= dx / d * g * dt; p.y -= dy / d * g * dt; }
  }
}
function onPlanet(p, i, turn, dt) {
  const l = p.land, o = l.o, on = o.r + 30 * p.size;
  l.t += dt;
  if (!i.flap) l.free = true;
  if (turn) l.a += turn * 210 / on * dt;
  if (turn) p.want = turn > 0 ? 0 : Math.PI;
  else if (l.t < .1) p.want = p.yaw;
  p.yaw += ((p.want || 0) - p.yaw) * Math.min(1, dt * 9);
  p.x = o.x + Math.cos(l.a) * on; p.y = o.y + Math.sin(l.a) * on;
  let r = l.a + Math.PI / 2; while (r - p.rot > Math.PI) r -= TAU; while (r - p.rot < -Math.PI) r += TAU;
  p.rot += (r - p.rot) * Math.min(1, dt * 14);
  p.vy = 0; p.bank = 0; p.z *= .9; p.power += ((turn ? .6 : .1) - p.power) * Math.min(1, dt * 6);
  p.look += (facing(p) * .4 - p.look) * Math.min(1, dt);
  if (i.flap && l.free && l.t > .4) {                // abheben
    const c = Math.cos(l.a), s = Math.sin(l.a), sx = facing(p) * -s;
    p.land = null; p.esc = 1.5; p.ex = c; p.ey = s; p.vy = s * 200;
    p.yaw = (Math.abs(sx) > .3 ? sx : c) >= 0 ? 0 : Math.PI;
    p.rot = Math.atan2(Math.sin(p.rot), Math.cos(p.rot));
    puff(p.x, p.y, o.q.spot, 14, 260, 7); sfx.roll();
  }
}
function takeGifts(p) {
  if (p.y > SPACE_Y || p.out || F.over) return;
  for (const o of planetsIn(p.x - 700, p.x + 700)) {
    const g = giftOf(o); if (owns(g)) continue;
    const a = giftAt(o);
    if (Math.hypot(p.x - a.x, p.y - a.y) > 74 + 20 * p.size) continue;
    installStar(p, g, a.x, a.y);
  }
}
function installStar(p, g, x, y) {                    // Weltraumteil bekommen und sofort einbauen
  save.own[g.key] = 1;
  const b = buildOf(p.id); if (!b.star.includes(g.id)) b.star.push(g.id);
  p.st = planeStats(b); p.model = planeModel(b);
  puff(x, y, [255, 230, 120], 40, 460, 9); sfx.loot(); store(); hud();
  banner(g.name + '!', 3.4, g); say(g.name + '! ' + g.tip);
}

// ---- Was die Planetenteile im Flug tun ----
function starPower(p, i, dt) {
  const st = p.st;
  if (i.big && !p.prevBig && st.big) { p.giant = !p.giant; tone(p.giant ? 160 : 700, p.giant ? 700 : 160, .5, 'triangle', .12); puff(p.x, p.y, [255, 230, 120], 18, 320, 7); }
  p.prevBig = i.big;
  p.size += ((p.giant ? GIANT : 1) - p.size) * Math.min(1, dt * 6);
  p.beat = (p.beat || 0) - dt; p.burnT = (p.burnT || 0) - dt;
  if (st.fire && p.burnT < 0 && !F.over && !p.land) { p.burnT = .045; F.trail.push({ x: p.x - facing(p) * 60 * p.size, y: p.y + 4, t: .9, r: 15 * p.size }); }
  if (st.rainbow) { p.rib = p.rib || []; p.rib.push([p.x - Math.cos(p.yaw) * 40 * p.size * Math.cos(p.rot), p.y - Math.cos(p.yaw) * 40 * p.size * Math.sin(p.rot)]); if (p.rib.length > 70) p.rib.splice(0, p.rib.length - 70); }
  if (st.rings && !F.over) {
    for (const e of F.foes) if (!e.fall && !(e.zap > T) && Math.hypot(e.x - p.x, e.y - p.y) < 95 * p.size + e.d.r * .6) { e.zap = T + .6; hitFoe(e, 1, e.x, e.y); }
    for (const b of F.bombs) if (Math.hypot(b.x - p.x, b.y - p.y) < 115 * p.size) { b.t = 0; puff(b.x, b.y, [220, 130, 255], 12, 240, 6); }
  }
  if (st.disco && !F.over && p.beat < 0) {
    const near = F.foes.filter(e => !e.fall && Math.hypot(e.x - p.x, e.y - p.y) < 620);
    p.beat = near.length ? 8 : .5;
    if (near.length) { for (const e of near) e.dance = 2.8; label(p.x, p.y - 110 * p.size, 'Disco!', '#ffe35c'); tune([523, 523, 659, 784, 659, 784], .14, .09); }
  }
}
function updateTrail(dt) {
  for (const f of F.trail) {
    f.t -= dt; f.y -= 12 * dt;
    for (const e of F.foes) if (!e.fall && !(e.burn > T) && Math.hypot(e.x - f.x, e.y - f.y) < e.d.r * .7 + f.r) { e.burn = T + .5; hitFoe(e, 1, f.x, f.y); }
  }
  F.trail = F.trail.filter(f => f.t > 0);
}
const GIANT = 2.45;           // so groß wie König Kralle

// ---- Bild ----
function drawBehind(p) {      // Spuren und Lichter hinter dem Flugzeug
  if (p.st.rainbow && p.rib && p.rib.length > 2) {
    const n = p.rib.length; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let c = 0; c < 6; c++) for (let s = 0; s < 3; s++) {
      ctx.strokeStyle = rgb(hue(c / 6.6), .35 + s * .27); ctx.lineWidth = 7.5 * p.size; ctx.beginPath();
      for (let k = Math.floor(n * s / 3); k < Math.min(n, Math.floor(n * (s + 1) / 3) + 1); k++) ctx.lineTo(p.rib[k][0], p.rib[k][1] + (c - 2.5) * 7 * p.size + Math.sin(k * .3 + T * 4) * 3);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  if (p.st.disco) for (let k = 0; k < 8; k++) {
    const a = k / 8 * TAU + T * .9, l = (p.beat > 5.2 ? 420 : 190) * p.size, c = hue((k / 8 + T * .2) % 1);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, l); g.addColorStop(0, rgb(c, .55)); g.addColorStop(1, rgb(c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(a - .13) * l, p.y + Math.sin(a - .13) * l); ctx.lineTo(p.x + Math.cos(a + .13) * l, p.y + Math.sin(a + .13) * l); ctx.fill();
  }
}
function drawRings(p, front) {
  if (!p.st.rings) return;
  for (let k = 0; k < 3; k++) {
    const r = 100 * p.size, t = k * Math.PI / 3 + T * .5, c = hue((k / 3 + .5) % 1);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(t); ctx.strokeStyle = rgb(c, .3); ctx.lineWidth = 8;
    for (const w of [8, 2.5]) { ctx.lineWidth = w; ctx.strokeStyle = rgb(c, w > 5 ? .28 : .95); ctx.beginPath(); ctx.ellipse(0, 0, r, r * .3, 0, front ? 0 : Math.PI, front ? Math.PI : TAU); ctx.stroke(); }
    const a = T * 4 + k * 2; if (Math.sin(a) > 0 === front) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r * .3, 7, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
}
function drawTrail() {
  for (const f of F.trail) { const k = f.t / .9; ctx.fillStyle = rgb(k > .6 ? [255, 236, 130] : k > .3 ? [255, 150, 50] : [225, 60, 60], k * .85); ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1.5 - k * .7), 0, TAU); ctx.fill(); }
}
const DECOR = {               // kleine Sachen auf der Oberfläche, y nach außen negativ
  zoom(h) { ctx.fillStyle = '#ffeccd'; ctx.fillRect(-7, -34 * h, 14, 38 * h); ctx.fillStyle = '#ff6a5e'; ctx.beginPath(); ctx.ellipse(0, -34 * h, 30, 22, 0, Math.PI, TAU); ctx.fill(); ctx.fillStyle = '#fff'; for (const x of [-14, 2, 15]) { ctx.beginPath(); ctx.arc(x, -42 * h + Math.abs(x) * .3, 4, 0, TAU); ctx.fill(); } },
  frost(h) { for (const [x, l, c] of [[-13, 34, '#9be2ff'], [12, 42, '#c9f1ff'], [0, 62, '#ffffff']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - 9, 5); ctx.lineTo(x - 5, -l * h); ctx.lineTo(x + 3, -l * h - 11); ctx.lineTo(x + 9, 5); ctx.fill(); } },
  feuer(h) { ctx.fillStyle = '#6a1638'; ctx.beginPath(); ctx.moveTo(-36, 6); ctx.lineTo(-11, -40 * h); ctx.lineTo(11, -40 * h); ctx.lineTo(36, 6); ctx.fill(); ctx.fillStyle = '#ffd650'; ctx.beginPath(); ctx.ellipse(0, -40 * h, 11, 4, 0, 0, TAU); ctx.fill(); for (let k = 0; k < 3; k++) { const t = (T * .7 + k / 3 + h) % 1; ctx.fillStyle = rgb([255, 170, 60], 1 - t); ctx.beginPath(); ctx.arc(Math.sin(k * 9) * 20 * t, -44 * h - 52 * t, 6 * (1 - t) + 2, 0, TAU); ctx.fill(); } },
  regenbogen(h) { ctx.fillStyle = '#fff'; ctx.fillRect(-3, -40 * h, 6, 44 * h); for (let k = 0; k < 6; k++) { ctx.fillStyle = rgb(hue(k / 6 + h)); ctx.beginPath(); ctx.moveTo(0, -56 * h); ctx.arc(0, -56 * h, 21, k / 6 * TAU + T * .6, (k + 1) / 6 * TAU + T * .6); ctx.fill(); } },
  ringe(h) { ctx.fillStyle = '#a8523c'; ctx.beginPath(); ctx.ellipse(0, 4, 30 * h, 17 * h, 0, Math.PI, TAU); ctx.fill(); ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.ellipse(-5, -4, 11 * h, 5, 0, 0, TAU); ctx.fill(); },
  disco(h) { ctx.fillStyle = '#2a1442'; ctx.fillRect(-13, -36 * h, 26, 40 * h); const c = hue((T * .5 + h) % 1); ctx.fillStyle = rgb(c); ctx.beginPath(); ctx.arc(0, -36 * h, 13, Math.PI, TAU); ctx.fill(); ctx.fillStyle = rgb(c, .22); ctx.beginPath(); ctx.moveTo(-8, -38 * h); ctx.lineTo(-34 + Math.sin(T * 2 + h * 9) * 20, -140); ctx.lineTo(34 + Math.sin(T * 2 + h * 9) * 20, -140); ctx.lineTo(8, -38 * h); ctx.fill(); }
};
function planetRing(o, front) {
  if (!o.q.ring) return;
  ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(-.25);
  for (const [k, w, c] of [[1.55, 26, '#ffdf9a'], [1.78, 15, '#e08a6a'], [1.95, 9, '#fff0c4']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.globalAlpha = .85; ctx.beginPath(); ctx.ellipse(0, 0, o.r * k, o.r * k * .2, 0, front ? 0 : Math.PI, front ? Math.PI : TAU); ctx.stroke(); }
  ctx.restore();
}
function drawPlanet(o) {
  const { q, x, y, r } = o;
  let g = ctx.createRadialGradient(x, y, r * .95, x, y, r * 1.45);                      // Lufthülle zeigt die Schwerkraft
  g.addColorStop(0, rgb(q.c, .42)); g.addColorStop(1, rgb(q.c, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 1.45, 0, TAU); ctx.fill();
  planetRing(o, false);
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * TAU + hash(k + q.x) * .4; let da = Math.abs(a - ((q.gift + TAU) % TAU)); da = Math.min(da, TAU - da);
    if (da < .33) continue;
    ctx.save(); ctx.translate(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.rotate(a + Math.PI / 2); DECOR[q.id](.75 + hash(k * 3 + q.x) * .4); ctx.restore();
  }
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  ctx.fillStyle = rgb(q.c); ctx.fillRect(x - r, y - r, r * 2, r * 2);
  for (let k = 0; k < 13; k++) {                                                     // Flecken wandern um die Kugel: sieht rund aus
    const la = (hash(k + q.x) - .5) * 2.4, lo = hash(k * 7 + q.x) * TAU + T * .16, z = Math.cos(lo) * Math.cos(la);
    if (z < .05) continue;
    const s = r * (.1 + hash(k * 5 + 2) * .13);
    ctx.fillStyle = rgb(k % 3 ? mix(q.c, q.spot, .7) : mix(q.c, q.d, .45));
    ctx.beginPath(); ctx.ellipse(x + Math.sin(lo) * Math.cos(la) * r, y + Math.sin(la) * r, s * Math.max(.15, Math.cos(lo)), s * Math.max(.3, Math.cos(la)), 0, 0, TAU); ctx.fill();
  }
  g = ctx.createRadialGradient(x - r * .4, y - r * .45, r * .1, x - r * .15, y - r * .15, r * 1.25);
  g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(.35, 'rgba(255,255,255,0)'); g.addColorStop(.62, rgb(q.d, .25)); g.addColorStop(1, rgb(mix(q.d, [14, 5, 34], .5), .95));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
  planetRing(o, true);
  // Geschenk oder, wenn schon geholt, ein Fähnchen
  const gift = giftOf(o), a = giftAt(o);
  ctx.save(); ctx.translate(x + Math.cos(q.gift) * r, y + Math.sin(q.gift) * r); ctx.rotate(q.gift + Math.PI / 2);
  if (owns(gift)) { ctx.fillStyle = '#fff4e4'; ctx.fillRect(-3, -70, 6, 74); ctx.fillStyle = rgb(PAINTS[save.paint].p[0]); ctx.beginPath(); ctx.moveTo(3, -70); ctx.lineTo(44, -56 + Math.sin(T * 5) * 4); ctx.lineTo(3, -42); ctx.fill(); }
  else { const b = ctx.createLinearGradient(0, 0, 0, -210); b.addColorStop(0, 'rgba(255,225,120,.75)'); b.addColorStop(1, 'rgba(255,225,120,0)'); ctx.fillStyle = b; ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(-52, -210); ctx.lineTo(52, -210); ctx.lineTo(24, 0); ctx.fill(); ctx.fillStyle = '#ffc933'; ctx.beginPath(); ctx.ellipse(0, 0, 34, 11, 0, 0, TAU); ctx.fill(); }
  ctx.restore();
  if (!owns(gift)) { glowDot(a.x, a.y, 62, [255, 214, 80], .8); drawGift(gift, a.x, a.y, 78); }
}
function drawGift(part, x, y, size) {
  if (!part.icon3d) {                                 // Teil um seine eigene Mitte drehen
    const f = part.faces(DEFAULT_M), v = f.flatMap(q => q.p), mid = [0, 1, 2].map(k => (Math.min(...v.map(q => q[k])) + Math.max(...v.map(q => q[k]))) / 2);
    const rad = Math.max(...v.map(q => Math.hypot(q[0] - mid[0], q[1] - mid[1], q[2] - mid[2])));
    part.icon3d = { rad, m: { parts: [{ key: 'g', faces: f.map(q => Object.assign({}, q, { p: q.p.map(w => w.map((n, k) => n - mid[k])) })) }] } };
  }
  drawModel(ctx, part.icon3d.m, { x, y, sc: size / 2 / part.icon3d.rad * 1.2, yaw: T * 1.8, pal: PAINTS[save.paint].p });
}
// Pfeile am Rand zu den nächsten Planeten
function drawPlanetArrows(cam, vw) {
  const p = F.p; if (p.y > SPACE_Y + 300 || p.land) return;
  const mid = { x: cam.x + vw / 2, y: cam.y + WORLD_H / 2 };
  const list = planetsIn(mid.x - 4200, mid.x + 4200).map(o => ({ o, d: Math.hypot(o.x - mid.x, o.y - mid.y) + (owns(giftOf(o)) ? 3000 : 0) }))
    .filter(({ o }) => o.x + o.r < cam.x || o.x - o.r > cam.x + vw || o.y + o.r < cam.y || o.y - o.r > cam.y + WORLD_H).sort((a, b) => a.d - b.d).slice(0, 2);
  for (const { o } of list) {
    const X = clamp(o.x - cam.x, 62, vw - 62), Y = clamp(o.y - cam.y, 200, WORLD_H - 180), a = Math.atan2(o.y - cam.y - Y, o.x - cam.x - X);
    ctx.save(); ctx.translate(X, Y); ctx.fillStyle = rgb(o.q.c); ctx.strokeStyle = '#fff4e4'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 21, 0, TAU); ctx.fill(); ctx.stroke();
    if (o.q.ring) { ctx.beginPath(); ctx.ellipse(0, 0, 33, 8, -.3, 0, TAU); ctx.stroke(); }
    ctx.rotate(a); ctx.fillStyle = '#fff4e4'; ctx.beginPath(); ctx.moveTo(48 + Math.sin(T * 6) * 4, 0); ctx.lineTo(30, -13); ctx.lineTo(30, 13); ctx.fill(); ctx.restore();
  }
}
