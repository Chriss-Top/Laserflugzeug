'use strict';
// ===================================================================
//  Welten: langer Flug nach rechts durch Engstellen bis zum Zieltor.
//  Jede Welt hat eigene Landschaft, eigene Gegner und einen Torwächter.
// ===================================================================
const WORLDS = [
  { id: 'wueste', name: 'Wüstenwelt', len: 40000, foes: ['skorpion', 'sandvogel'], guard: 'g0', coins: 100, gap: 350,
    sky: ['#3b2a7a', '#c4567c', '#ff9a5c', '#ffd98a'], sun: [255, 236, 170], far: '#c96a5e', mid: '#a04a58', rock: '#7a3348', edge: '#ffc46b', dust: [255, 214, 140] },
  { id: 'eis', name: 'Eiswelt', len: 48000, foes: ['eisvogel', 'schneeball'], guard: 'g1', coins: 150, gap: 330,
    sky: ['#0b1c52', '#1f5a9c', '#5fb4d8', '#d2f3ff'], sun: [235, 250, 255], far: '#5b9fcb', mid: '#3c78b0', rock: '#23508c', edge: '#e2fbff', dust: [255, 255, 255] },
  { id: 'dschungel', name: 'Dschungelwelt', len: 56000, foes: ['wespe', 'kaefer'], guard: 'g2', coins: 200, gap: 315,
    sky: ['#0c2f3d', '#13685e', '#5cb06a', '#e8f09a'], sun: [250, 255, 190], far: '#2f8a62', mid: '#1d6650', rock: '#143f35', edge: '#8df07a', dust: [230, 255, 120] },
  { id: 'vulkan', name: 'Vulkanwelt', len: 64000, foes: ['lavamaus', 'magma'], guard: 'g3', coins: 300, gap: 300,
    sky: ['#14060f', '#4a0f26', '#a92a2c', '#ff8a3c'], sun: [255, 120, 60], far: '#6e2233', mid: '#4a1427', rock: '#230a16', edge: '#ff6a2a', dust: [255, 150, 60] }
];
{
  const W1 = ['tail.krallen', 'cock.krallen', 'wing.krallen', 'eng.krallen'], W2 = ['gun.krallen', 'body.krallen', 'wing.krallen'], add = (id, o) => { FOES[id] = Object.assign({ wave: 1, coins: 4, loot: W1 }, o); };
  add('skorpion', { name: 'Krallenskorpion', hp: 3, speed: 140, r: 52, sc: 1, spit: 3.4, orb: [190, 255, 90], loot: W2, pal: [[255, 190, 80], [190, 90, 60], [255, 240, 170]],
    model: foe([[46, -4, 6, 8], [26, 0, 14, 17], [-4, 0, 15, 18], [-34, 4, 8, 9]], 6, [...mirror([face([[44, -2, 8], [66, 4, 22], [80, -2, 14], [62, -8, 12]], 1), face([[10, 4, 16], [4, 14, 40], [-6, 2, 44]], 1), face([[-8, 4, 16], [-16, 14, 38], [-26, 2, 40]], 1)]), ...[[-34, 8], [-52, 22], [-58, 42], [-46, 58], [-26, 60]].flatMap(([x, y], i, a) => i ? [face([[a[i - 1][0], a[i - 1][1], 5], [x, y, 4], [x, y, -4], [a[i - 1][0], a[i - 1][1], -5]], i % 2)] : []), face([[-28, 66, 3], [-6, 54, 0], [-28, 55, -3]], BONE)], { fx: 12, fy: -13, fz: 10, h: 9, claw: 24, ex: 34, ey: 11, ez: 9, er: 7 }) });
  add('sandvogel', { name: 'Sandkralle', hp: 3, speed: 215, r: 46, sc: .95, zig: 90, pal: [[255, 226, 140], [255, 130, 80], [255, 250, 210]],
    model: foe([[66, 2, 1, 1], [38, 4, 8, 8], [2, 0, 12, 12], [-46, 2, 4, 4]], 6, [...batWing(6, 8, 96, .3, 30), fin([[34, 10], [16, 32], [10, 10]], 1, 1)], { fx: 8, fy: -9, fz: 8, h: 13, claw: 26, ex: 40, ey: 9, ez: 7, er: 6 }) });
  add('eisvogel', { name: 'Eiskralle', hp: 3, speed: 200, r: 48, sc: .95, zig: 50, pal: [[150, 230, 255], [90, 140, 255], [235, 250, 255]],
    model: foe([[70, 0, 1, 1], [34, 0, 11, 11], [-4, 0, 13, 12], [-52, 0, 1, 1]], 4, [...mirror([0, 1, 2].map(i => face([[14 - i * 16, 2, 9], [-10 - i * 18, 14 + i * 8, 80 - i * 18], [2 - i * 16, 2, 9]], i % 2 ? 1 : 0))), fin([[0, 12], [-24, 44], [-28, 8]], 2, 1)], { fx: 12, fy: -9, fz: 8, h: 10, claw: 26, ex: 38, ey: 7, ez: 8, er: 6 }) });
  add('schneeball', { name: 'Schneebrummer', hp: 5, speed: 115, r: 62, sc: 1.15, coins: 6, spit: 3.2, orb: [225, 245, 255], loot: W2, pal: [[240, 250, 255], [120, 190, 255], [255, 255, 255]],
    model: foe([[42, 0, 10, 10], [26, 0, 24, 23], [-2, 0, 30, 30], [-30, 0, 22, 22], [-46, 0, 6, 6]], 8, [...batWing(4, 18, 66, .3, 6), ...[-1, 0, 1].map(i => face([[4 + i * 14, 28, 4], [0 + i * 14, 46, 0], [-6 + i * 14, 28, -4]], 1))], { fx: 8, fy: -25, fz: 14, h: 8, claw: 30, ex: 34, ey: 10, ez: 14, er: 9 }) });
  add('wespe', { name: 'Krallenwespe', hp: 3, speed: 265, r: 44, sc: .9, zig: 150, pal: [[255, 225, 60], [60, 40, 50], [220, 255, 250]],
    model: foe([[44, 2, 9, 9], [24, 2, 11, 11], [12, 2, 5, 5], [-8, 0, 14, 13], [-32, -4, 11, 10], [-60, -12, 1, 1]], 6, mirror([face([[18, 11, 4], [30, 34, 60], [2, 34, 64], [4, 11, 4]], 2), face([[6, 11, 4], [-6, 26, 48], [-24, 24, 46], [-4, 11, 4]], 2)]), { fx: 8, fy: -10, fz: 6, h: 9, claw: 20, ex: 46, ey: 7, ez: 8, er: 7 }) });
  add('kaefer', { name: 'Krallenkäfer', hp: 6, speed: 125, r: 60, sc: 1.15, coins: 6, spit: 3.6, orb: [150, 255, 110], loot: W2, pal: [[80, 220, 110], [200, 80, 200], [220, 255, 190]],
    model: foe([[48, -4, 8, 9], [34, 0, 16, 18], [4, 2, 25, 27], [-36, 0, 14, 16], [-48, 0, 4, 4]], 8, [...mirror([face([[16, 24, 3], [26, 40, 44], [-34, 34, 50], [-36, 14, 6]], 1)]), face([[50, 2, 3], [84, 22, 0], [50, 8, -3]], BONE), face([[72, 13, 2], [80, 34, 0], [66, 11, -2]], BONE)], { fx: 10, fy: -21, fz: 15, h: 8, claw: 30, ex: 42, ey: 9, ez: 12, er: 8 }) });
  add('lavamaus', { name: 'Lavafledermaus', hp: 3, speed: 235, r: 48, sc: .95, zig: 110, pal: [[255, 90, 40], [120, 20, 50], [255, 220, 100]],
    model: foe([[34, 2, 5, 5], [22, 4, 13, 12], [0, 0, 13, 13], [-24, -2, 4, 4]], 6, [...batWing(6, 10, 108, .35, 10), ...batWing(-12, 8, 70, .1, 16), ...mirror([face([[24, 14, 4], [18, 36, 12], [12, 14, 11]], 0)])], { fx: 4, fy: -11, fz: 7, h: 10, claw: 26, ex: 28, ey: 9, ez: 9, er: 7 }) });
  add('magma', { name: 'Magmabrummer', hp: 7, speed: 120, r: 66, sc: 1.25, coins: 8, spit: 2.8, fire: 1, loot: W2, pal: [[90, 40, 60], [255, 120, 30], [255, 230, 120]],
    model: foe([[48, -4, 6, 6], [36, 0, 22, 20], [4, 0, 29, 27], [-34, 4, 18, 17], [-54, 8, 6, 6]], 5, [...batWing(4, 18, 82, .15, 10), ...[-1, 0, 1].map(i => face([[8 + i * 18, 24, 6], [2 + i * 18, 50, 0], [-6 + i * 18, 24, -6]], 1))], { fx: 10, fy: -23, fz: 16, h: 10, claw: 36, ex: 38, ey: 11, ez: 14, er: 9, fl: [[-52, 8, 0, 12]] }) });
  [['Wüstenwächter', [[255, 200, 90], [170, 70, 60], [255, 245, 190]], [190, 255, 90]], ['Eiswächter', [[170, 235, 255], [70, 110, 235], [245, 255, 255]], [225, 245, 255]],
    ['Dschungelwächter', [[90, 230, 100], [170, 70, 190], [235, 255, 180]], [150, 255, 110]], ['Vulkanwächter', [[255, 80, 40], [110, 20, 50], [255, 225, 110]], null]]
    .forEach(([name, pal, orb], i) => { FOES['g' + i] = Object.assign({}, FOES.chef, { name, pal, orb, fire: orb ? 0 : 1, guard: 1, hp: 12 + i * 3, bombs: 1 + (i > 1), sc: 2.1 + i * .15, r: 108 + i * 7, coins: 30 }); });
}

// ---- Gelände ----
const SKY_TOP = -460, STEP = 2400;
const smooth = (t) => t * t * (3 - 2 * t);
// Engstelle bei x: w = wie eng (0 offen, 1 ganz eng), c = Mitte, g = Höhe der Öffnung
function narrow(w, x) {
  const k = Math.round((x - 2300) / STEP), xk = 2300 + k * STEP;
  if (k < 0 || xk > w.len - 3200) return null;
  const half = 160 + hash(k * 3.7 + w.len) * 620, t = clamp((half + 420 - Math.abs(x - xk)) / 420, 0, 1);
  if (!t) return null;
  return { t: smooth(t), c: 230 + hash(k * 1.9 + w.len) * 190 + Math.sin(x * .0042 + k) * 65, g: w.gap + (save.two ? 80 : 0) - 30 * x / w.len };
}
const baseY = (x) => 600 + 34 * Math.sin(x * .0019) + 20 * Math.sin(x * .0061 + 2) + 8 * Math.sin(x * .015);
function stageFloor(x) { const n = narrow(STAGE, x); return n ? lerp(baseY(x), n.c + n.g / 2, n.t) : baseY(x); }
function rockTop(x) { const n = narrow(STAGE, x); return n ? lerp(-1100, n.c - n.g / 2, n.t) : -1100; }
const ceilY = (x) => STAGE ? Math.max(SKY_TOP, rockTop(x)) : -1e9;
const foeTop = (x, m) => STAGE ? ceilY(x) + m : SPACE_Y + 200;

function stageChunk(i) {                 // Münzen führen durch die Engstellen
  const x0 = i * 760, r = (n) => hash(i * 9.1 + n + F.seed); if (x0 < 400 || x0 > STAGE.len - 900) return;
  const k = Math.floor(r(1) * 3), big = r(2) < .15;
  for (let j = 0; j < (big ? 3 : 7); j++) {
    const x = x0 + 60 + j * (big ? 95 : 64), n = narrow(STAGE, x), open = 250 + r(3) * 220 + [0, -80 * Math.sin(j / 6 * Math.PI), Math.sin(j * 1.1) * 60][k];
    F.coins.push({ x, y: n ? lerp(open, n.c, n.t) : open, a: j * .5, v: big ? 5 : 1 });
  }
}

// ---- Ablauf ----
const MARKS = [.25, .5, .75, .95];
function startStage(i) {
  if (scene === 'shop' && (shop.launch || !ready())) return;
  if (scene === 'shop') { store(); shop.grow = {}; }
  startFlight(false, i); sfx.start();
  banner(STAGE.name + '!', 2.6); say(STAGE.name + '! Flieg nach rechts bis zum Ziel!');
}
function updateStage(dt, foes) {
  if (F.over || F.done) return;
  const lead = alive().reduce((a, b) => a.x > b.x ? a : b, F.p), w = STAGE;
  for (const m of MARKS) if (lead.x > w.len * m && (save.cp[w.id] || 0) < m) {
    save.cp[w.id] = m; store(); banner(['Super, weiter so!', 'Halbzeit!', 'Super, weiter so!', 'Gleich geschafft!'][MARKS.indexOf(m)], 2.2); say(m === .5 ? 'Halbzeit!' : 'Super, weiter so!'); sfx.done();
    for (const q of F.ps) F.items.push({ heart: 1, x: lead.x, y: lead.y - 90, vy: -80, t: 0 });
  }
  const hs = Math.floor(lead.x / 4000);                    // ab und zu ein Herz, wenn eins fehlt
  if (F.hs === undefined) F.hs = hs; else if (hs > F.hs) { F.hs = hs; if (F.ps.some(q => q.hp < q.st.hp)) F.items.push({ heart: 1, x: lead.x + facing(lead) * 260, y: lead.y - 40, vy: -40, t: 0 }); }
  $('king').querySelector('b').style.width = clamp(lead.x / w.len * 100, 0, 100) + '%';
  if (!F.guard && lead.x > w.len - 1500) {                 // Torwächter
    F.guard = 1; const e = spawnFoe(w.guard); e.x = w.len - 150; e.y = 250; e.yaw = Math.PI; e.key = 1;
    if (save.cp['g' + w.id]) e.hp = clamp(save.cp['g' + w.id], 3, e.max);        // bleibt nach einer Reparatur angeschlagen
    banner(e.d.name + '!', 2.8); say('Achtung, ' + e.d.name + '! Besiege ihn, dann geht das Tor auf.'); sfx.boss();
  } else if (F.guard === 1) {
    const e = F.foes.find(q => q.key && !q.fall); if (e) { save.cp['g' + w.id] = e.hp; return; }
    F.guard = 2; banner('Das Tor ist offen!', 2.6); say('Das Tor ist offen! Flieg hindurch!'); sfx.win();
  }
  if (F.guard === 2 && lead.x > w.len) return finishStage();
  if (F.guard || (F.spawn -= dt) > 0) return;
  F.spawn = 2.6 + Math.random() * 2.4;
  if (foes.length < 2 + (lead.x > w.len * .5) + (save.two ? 1 : 0)) {
    const n = Math.random() < .6 ? 0 : 1, e = spawnFoe(w.foes[n]), seen = 'w' + e.type;
    if (!save.cp[seen]) { save.cp[seen] = 1; banner('Achtung, ' + e.d.name + '!', 2.2, null); say('Achtung, ' + e.d.name + '!'); sfx.warn(); }
  }
}
function finishStage() {
  const i = WORLDS.indexOf(STAGE), w = STAGE, first = !save.worlds[w.id], next = WORLDS[i + 1];
  F.done = 1; save.worlds[w.id] = 1; save.cp[w.id] = save.cp['g' + w.id] = 0;
  gain(w.coins * (first ? 2 : 1), F.p.x, F.p.y); store(); sfx.win(); say('Du hast die ' + w.name + ' geschafft!');
  dialog(icon('flag', 'big') + '<h2>' + w.name + ' geschafft!</h2><p>Dafür gibt es ' + w.coins * (first ? 2 : 1) + ' Münzen.' + (next ? '' : ' Du hast alle Welten geschafft!') + '</p>',
    [...(next ? [['Weiter: ' + next.name, () => startStage(i + 1), 1]] : []), ['Zur Werkstatt', goHome, !next]]);
}
function chooseWorld() {
  if (scene !== 'shop' || shop.launch) return;
  if (!ready()) { banner('Bau zuerst dein Flugzeug fertig!', 2); return say('Bau zuerst dein Flugzeug fertig!'); }
  const open = (i) => !i || save.worlds[WORLDS[i - 1].id];
  dialog('<h2>Wohin fliegen wir?</h2>', [...WORLDS.map((w, i) => [w.name, () => startStage(i)]), ['Zurück', null]]);
  const box = $('dialog').firstElementChild, bs = [...box.querySelectorAll('button')]; box.classList.add('wide');
  WORLDS.forEach((w, i) => {
    const b = bs[i], m = save.cp[w.id]; b.className = 'pick'; b.disabled = !open(i);
    b.innerHTML = '<canvas></canvas><span>' + w.name + '<small>' + (!open(i) ? 'Erst ' + WORLDS[i - 1].name + ' schaffen' : save.worlds[w.id] ? 'Geschafft!' : m ? 'Weiter ab ' + 'Fahne ' + (MARKS.indexOf(m) + 1) : 'Los gehts!') + '</small></span>' + (save.worlds[w.id] ? icon('check', 'ok') : '');
    const c = b.firstChild, d = FOES[w.foes[0]]; c.style.background = 'linear-gradient(' + w.sky.join() + ')';
    const part = d.model.parts[0]; drawThumb(c, part.faces, t => part.dyn(t, {}), { p: d.pal });
  });
  choiceKeys = (code) => { const m = /^(?:Digit|Numpad)([1-4])$/.exec(code); if (m && !bs[m[1] - 1].disabled) bs[m[1] - 1].click(); };
}

// ---- Bild ----
function drawStage(cam, vw) {
  const w = STAGE, h = WORLD_H, v = w.id, x0 = cam.x, up = cam.y;
  let g = ctx.createLinearGradient(0, 0, 0, h); w.sky.forEach((c, i) => g.addColorStop(i / 3, c)); ctx.fillStyle = g; ctx.fillRect(0, 0, vw, h);
  if (v !== 'wueste') drawStars(vw, h, cam.x, 0, v === 'dschungel' ? 0 : .35);
  const sx = vw * .72 - x0 * .002, sy = 190 - up * .1;
  g = ctx.createRadialGradient(sx, sy, 40, sx, sy, 230); g.addColorStop(0, rgb(w.sun, .6)); g.addColorStop(1, rgb(w.sun, 0)); ctx.fillStyle = g; ctx.fillRect(sx - 230, sy - 230, 460, 460);
  ctx.fillStyle = rgb(w.sun); ctx.beginPath(); ctx.arc(sx, sy, 62, 0, TAU); ctx.fill();
  for (const [f, col, by, sz] of [[.12, w.far, 540, 1], [.32, w.mid, 620, .8]]) {        // zwei Reihen in der Ferne
    const o = x0 * f, yb = by + (h - 720) * .6 - up * f;
    for (let i = Math.floor((o - 400) / 260); i <= (o + vw + 400) / 260; i++) farShape(v, i * 260 - o + hash(i + f * 99) * 120, yb, (150 + hash(i * 3 + f * 50) * 210) * sz, col, i);
    ctx.fillStyle = col; ctx.fillRect(0, yb - 2, vw, h);
  }
  ctx.save(); ctx.translate(-cam.x, -cam.y);
  const a = x0 - 40, b = x0 + vw + 40, bot = up + h + 40;
  for (let i = Math.floor((a - 120) / 170); i <= (b + 120) / 170; i++) {
    const x = i * 170 + hash(i) * 90, r = hash(i * 5 + 3); if (r < .72) decor(v, x, stageFloor(x) + 6, .7 + hash(i + 8) * .7, r, 1);
    const t = rockTop(x + 60); if (t > SKY_TOP && r > .3) decor(v, x + 60, t - 6, .6 + hash(i + 4) * .6, r, -1);
  }
  for (const [fn, end] of [[stageFloor, bot], [rockTop, up - 40]]) {
    if (fn === rockTop && ![0, .25, .5, .75, 1].some(k => rockTop(lerp(a, b, k)) > up - 40) ) { let any = false; for (let x = a; x < b; x += 60) if (rockTop(x) > up - 40) any = true; if (!any) continue; }
    for (const [d, fill, line] of [[0, w.rock, 5], [26, null, 2]]) {
      ctx.beginPath(); if (fill) ctx.moveTo(a, end);
      for (let x = Math.floor(a / 24) * 24; x <= b + 24; x += 24) ctx.lineTo(x, fn === rockTop ? Math.max(up - 60, fn(x) - d) : fn(x) + d);
      if (fill) { ctx.lineTo(b + 24, end); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
      ctx.globalAlpha = fill ? 1 : .35; ctx.strokeStyle = w.edge; ctx.lineWidth = line; ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
  for (const m of MARKS) { const x = w.len * m; if (x > a - 60 && x < b + 60) drawMark(x, (save.cp[v] || 0) >= m); }
  if (b > w.len - 200) drawGoal(w.len);
  ctx.restore();
  for (let i = 0; i < 34; i++) {                                                         // Sand, Schnee, Glühwürmchen, Funken
    const s = hash(i + 3), dir = v === 'vulkan' ? -1 : v === 'eis' ? 1 : .15, wrap = (q, m) => ((q % m) + m) % m;
    const x = wrap(hash(i) * vw * 1.3 - x0 * (.5 + s * .5) - T * (v === 'wueste' ? 260 : 40) * (.5 + s), vw + 40) - 20, y = wrap(hash(i + 50) * h + T * dir * (40 + s * 70) - up * .6 + Math.sin(T * 2 + i) * 14, h);
    ctx.fillStyle = rgb(w.dust, v === 'dschungel' ? .35 + .5 * Math.sin(T * 3 + i) ** 2 : .6); ctx.beginPath(); ctx.arc(x, y, 1.6 + s * 2.6, 0, TAU); ctx.fill();
  }
}
function farShape(v, x, y, s, c, i) {
  ctx.fillStyle = c; ctx.beginPath();
  if (v === 'wueste') { if (i % 3) { ctx.ellipse(x, y + 10, s * 1.5, s * .45, 0, 0, TAU); } else { ctx.moveTo(x - s * .9, y); ctx.lineTo(x, y - s * .85); ctx.lineTo(x + s * .9, y); } }
  else if (v === 'dschungel') { ctx.rect(x - 7, y - s * .6, 14, s * .6); for (const [dx, dy, r] of [[-.3, .55, .26], [0, .75, .33], [.32, .58, .27]]) { ctx.moveTo(x + dx * s + r * s, y - dy * s); ctx.arc(x + dx * s, y - dy * s, r * s, 0, TAU); } }
  else if (v === 'vulkan' && i % 2) { ctx.moveTo(x - s, y); ctx.lineTo(x - s * .22, y - s * .95); ctx.lineTo(x + s * .22, y - s * .95); ctx.lineTo(x + s, y); }
  else { ctx.moveTo(x - s * .8, y); ctx.lineTo(x - s * .15, y - s); ctx.lineTo(x + s * .1, y - s * .7); ctx.lineTo(x + s * .3, y - s * .85); ctx.lineTo(x + s * .9, y); }
  ctx.fill();
  if (v === 'eis') { ctx.fillStyle = 'rgba(240,252,255,.75)'; ctx.beginPath(); ctx.moveTo(x - s * .15, y - s); ctx.lineTo(x - s * .34, y - s * .71); ctx.lineTo(x - s * .14, y - s * .77); ctx.lineTo(x + s * .02, y - s * .81); ctx.fill(); }
  if (v === 'vulkan' && i % 2) { ctx.fillStyle = rgb([255, 120, 40], .7 + .3 * Math.sin(T * 3 + i)); ctx.beginPath(); ctx.ellipse(x, y - s * .95, s * .22, s * .04, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = s * .05; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + s * .08, y - s * .93); ctx.lineTo(x + s * .2, y - s * .72); ctx.lineTo(x + s * .14, y - s * .55); ctx.lineTo(x + s * .3, y - s * .34); ctx.stroke(); ctx.lineCap = 'butt'; }
}
function decor(v, x, y, s, r, up) {      // up 1 = steht am Boden, -1 = hängt von der Decke
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s * up); const F1 = (c) => { ctx.fillStyle = c; };
  if (v === 'wueste' && up > 0 && r < .45) { ctx.strokeStyle = '#3f8f63'; ctx.lineCap = 'round'; ctx.lineWidth = 20; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -86); ctx.stroke(); ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(0, -36); ctx.lineTo(-26, -40); ctx.lineTo(-26, -64); ctx.moveTo(0, -24); ctx.lineTo(25, -30); ctx.lineTo(25, -50); ctx.stroke(); F1('#ff7aa8'); ctx.beginPath(); ctx.arc(0, -98, 7, 0, TAU); ctx.fill(); }
  else if (v === 'eis') for (const [dx, l, c] of [[-15, 44, '#8fd8f6'], [14, 56, '#bdeeff'], [0, 84, '#f2fdff']]) { F1(c); ctx.beginPath(); ctx.moveTo(dx - 11, 4); ctx.lineTo(dx, -l); ctx.lineTo(dx + 11, 4); ctx.fill(); }
  else if (v === 'dschungel') {
    if (up > 0 && r < .3) { F1('#5a3b2a'); ctx.beginPath(); ctx.moveTo(-9, 4); ctx.quadraticCurveTo(10, -60, 2, -120); ctx.lineTo(12, -120); ctx.quadraticCurveTo(22, -60, 9, 4); ctx.fill(); F1('#4fd06a'); for (let k = 0; k < 6; k++) { ctx.save(); ctx.translate(7, -120); ctx.rotate(-.5 + k * .85); ctx.beginPath(); ctx.ellipse(34, 0, 36, 9, .25, 0, TAU); ctx.fill(); ctx.restore(); } }
    else { ctx.strokeStyle = '#46b85e'; ctx.lineWidth = 5; for (let k = -1; k < 2; k++) { const l = up > 0 ? 42 : 90 + k * 24; ctx.beginPath(); ctx.moveTo(k * 11, 4); ctx.quadraticCurveTo(k * 24 + Math.sin(T * 1.5 + x) * 5, -l * .6, k * 26 + Math.sin(T * 1.5 + x) * 9, -l); ctx.stroke(); } if (up < 0 || r > .5) { F1(r > .6 ? '#ff6fae' : '#ffd84a'); ctx.beginPath(); ctx.arc(Math.sin(T * 1.5 + x) * 9, up > 0 ? -46 : -92, 9, 0, TAU); ctx.fill(); } }
  } else if (v === 'vulkan' && up > 0 && r < .3) { F1('#8a2c3a'); ctx.beginPath(); ctx.moveTo(-44, 6); ctx.lineTo(-13, -46); ctx.lineTo(13, -46); ctx.lineTo(44, 6); ctx.fill(); F1('#ffb23c'); ctx.beginPath(); ctx.ellipse(0, -46, 13, 5, 0, 0, TAU); ctx.fill(); for (let k = 0; k < 4; k++) { const t = (T * .8 + k / 4 + r) % 1; F1(rgb([255, 140, 50], 1 - t)); ctx.beginPath(); ctx.arc(Math.sin(k * 9) * 30 * t, -48 - 80 * t, 8 * (1 - t) + 2, 0, TAU); ctx.fill(); } }
  else { F1(v === 'vulkan' ? '#5c1a26' : '#94455a'); ctx.beginPath(); ctx.moveTo(-26, 6); ctx.lineTo(-12, -34); ctx.lineTo(2, -(up > 0 ? 44 : 78)); ctx.lineTo(16, -26); ctx.lineTo(28, 6); ctx.fill(); }
  ctx.restore();
}
function drawMark(x, on) {               // Fahne: ab hier geht es nach einer Reparatur weiter
  const y = stageFloor(x); ctx.fillStyle = '#fff4e4'; ctx.fillRect(x - 5, y - 170, 10, 176); ctx.fillStyle = on ? '#6bea7c' : '#ffc933';
  ctx.beginPath(); ctx.moveTo(x + 5, y - 170); ctx.lineTo(x + 92, y - 142 + Math.sin(T * 5) * 6); ctx.lineTo(x + 5, y - 112); ctx.fill(); ctx.fillStyle = '#fff'; starPath(x + 30, y - 141, 13); ctx.fill();
}
function drawGoal(x) {
  const y = stageFloor(x), top = y - 560, open = F.guard === 2;
  if (open) for (let k = 0; k < 6; k++) { ctx.fillStyle = rgb(hue((k / 6 + T * .2) % 1), .3); ctx.beginPath(); ctx.ellipse(x, y - 280, 70 - k * 10 + Math.sin(T * 5 + k) * 5, 270 - k * 38, 0, 0, TAU); ctx.fill(); }
  else for (let k = 0; k < 7; k++) beam(x - 60, top + 60 + k * 76, x + 60, top + 60 + ((k + 1) % 2 ? 40 : -10) + k * 76, [255, 80, 90], 1.2);
  for (const s of [-1, 1]) for (let k = 0; k < 14; k++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (k + j) % 2 ? '#fff4e4' : '#2a1442'; ctx.fillRect(x + s * 85 - 20 + j * 20, top + k * 40, 20, 40); }
  ctx.fillStyle = '#ffc933'; ctx.fillRect(x - 125, top - 74, 250, 76); ctx.fillStyle = '#3a1500'; ctx.font = '700 54px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('ZIEL', x, top - 17);
}
function drawOrb(b) { glowDot(b.x, b.y, 46, b.col); ctx.fillStyle = rgb(b.col); ctx.beginPath(); ctx.arc(b.x, b.y, 17, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(b.x - 5, b.y - 6, 5, 0, TAU); ctx.fill(); }

// ---- Riesenlaser ----
function shootMega(p, ang, x, y) {
  const c = Math.cos(ang), n = Math.sin(ang), v = 1500 + (p.tower ? 0 : Math.abs(extra(p)));
  F.shots.push({ x, y, vx: c * v, vy: n * v, dmg: 999, c: p.pal.rainbow ? hue(T * .5 % 1) : p.pal.p[0], aim: 0, mega: 1, hit: new Set(), t: 1.6 });
  F.shake = Math.max(F.shake, 5); puff(x, y, [255, 255, 255], 12, 420, 9); sfx.mega();
}
function drawMega(q) {
  const l = Math.hypot(q.vx, q.vy) || 1, ux = q.vx / l, uy = q.vy / l;
  beam(q.x - ux * 330, q.y - uy * 330, q.x, q.y, q.c, 11 + Math.sin(T * 60) * 1.5); glowDot(q.x, q.y, 105, q.c);
}
