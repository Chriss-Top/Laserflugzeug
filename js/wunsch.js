'use strict';
// ===================================================================
//  Wunschball (Beute vom Chefflieger): Auf den Wunschknöpfen sind die
//  Teile aus dem Weltall. Der Ball fliegt los und holt, worauf man
//  drückt. Mit dem Krallenknopf jagt er alle Krallenflieger.
// ===================================================================
const WISHES = [...PARTS.star.map(p => p.id), 'jagd'];
const canWish = (p) => !!(p.st.gun && p.st.gun.wish);

// ---- Knöpfe ----
function buildWishBars() {
  document.querySelectorAll('.wishes').forEach((bar, pl) => {
    bar.innerHTML = WISHES.map((id, i) => '<button data-w="' + id + '" aria-label="' + (id === 'jagd' ? 'Alle abschießen' : PART['star.' + id].name + ' holen') + '">' + (id === 'jagd' ? icon('claw') : '<canvas></canvas>') + icon('check', 'ok') + '<kbd>' + (i + 1) + '</kbd></button>').join('');
    for (const b of bar.children) b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (F && F.ps[pl]) wish(F.ps[pl], b.dataset.w); });
  });
}
function showWishes() {
  document.querySelectorAll('.wishes').forEach((bar, pl) => {
    const p = F.ps[pl], was = bar.hidden; bar.hidden = !(p && canWish(p));
    if (bar.hidden) return;
    if (was) for (const b of bar.children) if (b.dataset.w !== 'jagd') { const q = PART['star.' + b.dataset.w]; drawThumb(b.firstChild, q.faces(DEFAULT_M), q.dyn && ((t) => q.dyn(DEFAULT_M, t)), PAINTS[paintOf(pl)]); }
    for (const b of bar.children) {
      const id = b.dataset.w;
      b.classList.toggle('have', id !== 'jagd' && buildOf(p.id).star.includes(id));
      b.classList.toggle('busy', id === 'jagd' ? p.hunt : F.wishes.some(w => w.p === p && w.id === id));
    }
  });
}
function wishKey(code) {
  const m = /^(Digit|Numpad)([1-7])$/.exec(code); if (!m) return;
  const p = save.two && m[1] === 'Numpad' ? F.ps[1] : F.ps[0]; if (p) wish(p, WISHES[m[2] - 1]);
}
function wish(p, id) {
  if (!canWish(p) || F.over || p.out || paused()) return;
  if (id === 'jagd') {
    p.hunt = !p.hunt; banner(p.hunt ? 'Der Wunschball jagt alle!' : 'Der Wunschball macht Pause', 1.8); if (p.hunt) say('Der Wunschball schießt jetzt alle ab!');
    sfx.roll(); return showWishes();
  }
  if (F.wishes.some(w => w.p === p && w.id === id)) return;
  F.wishes.push({ p, id, x: p.x, y: p.y - 30, vx: facing(p) * 320, vy: -260, t: 0, back: false, tail: [] });
  sfx.roll(); showWishes();
}

// ---- Fliegen ----
function moveTo(b, x, y, v, k) { const l = Math.hypot(x - b.x, y - b.y) || 1; b.vx += ((x - b.x) / l * v - b.vx) * k; b.vy += ((y - b.y) / l * v - b.vy) * k; return l; }
function trailOf(b) { b.tail.push([b.x, b.y]); if (b.tail.length > 10) b.tail.shift(); }
function updateWishes(dt) {
  for (const w of F.wishes) {
    const p = w.p; w.t += dt;
    if (!w.back) {                                      // hoch ins Weltall
      w.vy -= 1500 * dt;
      if (w.t > 1.3) { w.back = true; w.t = 0; w.x = p.x + facing(p) * 260; w.y = F.cam.y - 80; w.vx = 0; w.vy = 200; w.tail = []; }
    } else if (moveTo(w, p.x, p.y, 520 + w.t * 420, Math.min(1, dt * 7)) < 50 + 30 * p.size && !p.out) { w.gone = 1; bringGift(p, w.id, w.x, w.y); }
    w.x += w.vx * dt; w.y += w.vy * dt; trailOf(w);
  }
  if (F.wishes.some(w => w.gone)) { F.wishes = F.wishes.filter(w => !w.gone); showWishes(); }
  for (const p of F.ps) hunt(p, dt);
}
function bringGift(p, id, x, y) {
  if (buildOf(p.id).star.includes(id)) { gain(5, x, y); store(); return; }        // schon angebaut: bringt Münzen mit
  installStar(p, PART['star.' + id], x, y);
}
// Jagd: schießt aus der Kanone zum nächsten Gegner und kommt zurück, wenn keiner mehr da ist
function hunt(p, dt) {
  let b = p.hb, goal = null, best = 1e9;
  if (p.hunt && canWish(p) && !F.over && !p.out) for (const e of F.foes) {
    if (e.fall || e.wT > T || Math.hypot(e.x - p.x, e.y - p.y) > 1300) continue;
    const d = Math.hypot(e.x - (b || p).x, e.y - (b || p).y); if (d < best) { best = d; goal = e; }
  }
  if (!b) { if (!goal) return; b = p.hb = { x: p.x, y: p.y, vx: facing(p) * 700, vy: 0, tail: [] }; sfx.laser(2); }
  if (goal) moveTo(b, goal.x, goal.y, 900, Math.min(1, dt * 7));
  else if (moveTo(b, p.x, p.y, 1100, Math.min(1, dt * 8)) < 60 && !F.foes.some(e => e.wT > T && !e.fall)) { p.hb = null; return; }
  b.x += b.vx * dt; b.y = Math.min(b.y + b.vy * dt, groundY(b.x) - 26); trailOf(b);
  if (goal && Math.hypot(goal.x - b.x, goal.y - b.y) < goal.d.r * .8 + 26) { goal.wT = T + .5; hitFoe(goal, 3, b.x, b.y); }
}

// ---- Bild: oben rot, unten weiß, mit goldener Welle, goldenem Stern und kleinen Flügeln ----
function drawWishBall(x, y, r, tail) {
  if (tail) tail.forEach(([a, b], i) => { const k = i / tail.length; ctx.fillStyle = rgb([255, 225, 120], k * .4); ctx.beginPath(); ctx.arc(a, b, r * (.2 + k * .55), 0, TAU); ctx.fill(); });
  glowDot(x, y, r * 2, [255, 190, 120], .9);
  const flap = Math.sin(T * 18) * .35;
  ctx.fillStyle = '#fff4e4'; ctx.strokeStyle = '#ffc933'; ctx.lineWidth = 2;
  for (const s of [-1, 1]) { ctx.save(); ctx.translate(x + s * r * .75, y - r * .2); ctx.scale(s, 1); ctx.rotate(-.5 + flap); for (const [l, a] of [[1.15, 0], [.85, .45]]) { ctx.beginPath(); ctx.ellipse(r * l * .5, 0, r * l * .55, r * .24, a, 0, TAU); ctx.fill(); ctx.stroke(); } ctx.restore(); }
  const wave = () => ctx.bezierCurveTo(x - r * .4, y - r * .4, x + r * .4, y + r * .4, x + r, y);
  ctx.fillStyle = '#fffaf2'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f0383f'; ctx.beginPath(); ctx.moveTo(x - r, y); wave(); ctx.arc(x, y, r, 0, Math.PI, true); ctx.fill();
  ctx.strokeStyle = '#ffc933'; ctx.lineWidth = r * .13; ctx.beginPath(); ctx.moveTo(x - r, y); wave(); ctx.stroke();
  const g = ctx.createRadialGradient(x - r * .35, y - r * .45, 1, x, y, r);
  g.addColorStop(0, 'rgba(255,255,255,.7)'); g.addColorStop(.4, 'rgba(255,255,255,0)'); g.addColorStop(.7, 'rgba(60,10,60,0)'); g.addColorStop(1, 'rgba(60,10,60,.45)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffd94a'; ctx.strokeStyle = '#a85a00'; ctx.lineWidth = 2; ctx.lineJoin = 'round'; starPath(x, y + r * .04, r * .62); ctx.fill(); ctx.stroke();
}
function drawWishes(vis) {
  for (const w of F.wishes) if (vis(w, 200)) { if (w.back) { glowDot(w.x, w.y + 52, 60, [255, 214, 80], .7); drawGift(PART['star.' + w.id], w.x, w.y + 52, 64); } drawWishBall(w.x, w.y, 27, w.tail); }
  for (const p of F.ps) if (p.hb && vis(p.hb, 200)) drawWishBall(p.hb.x, p.hb.y, 27, p.hb.tail);
}

// ---- Nach jedem Sieg über Chef oder König: Ball aussuchen ----
let choiceKeys = null;
function later(sec, fn) { const f = F, go = () => { if (F !== f || scene !== 'fly' || F.over) return; paused() ? setTimeout(go, 400) : fn(); }; setTimeout(go, sec * 1000); }
function chooseBall(id = 0) {
  const p = F.ps[id]; if (!p) return;
  const old = buildOf(id).gun, set = (gun) => () => {
    const b = buildOf(id); if (gun) b.gun = gun;
    p.st = planeStats(b); p.model = planeModel(b); p.hunt = false; choiceKeys = null; store(); hud();
    if (gun === 'wunsch') say('Wunschball! Drück auf ein Bild, dann holt er es dir.');
    chooseBall(id + 1);
  };
  const list = [['Krallenball', 'ball', 'Fliegt durch alle hindurch'], ['Wunschball', 'wunsch', 'Holt dir, was du willst']];
  if (old && !PART['gun.' + old].ball) list.push([PART['gun.' + old].name, old, 'Behalten']);
  dialog('<h2>' + (save.two ? 'Spieler ' + (id + 1) + ', welchen' : 'Welchen') + ' Ball möchtest du?</h2>', list.map(([n, g]) => [n, set(g)]));
  say('Welchen Ball möchtest du?');
  const bs = [...$('dialog').querySelectorAll('button')];
  bs.forEach((b, i) => {
    b.className = 'pick'; b.innerHTML = '<canvas></canvas><span>' + list[i][0] + '<small>' + list[i][2] + '</small></span><kbd>' + (i + 1) + '</kbd>';
    const q = PART['gun.' + list[i][1]]; drawThumb(b.firstChild, q.faces(DEFAULT_M), null, PAINTS[paintOf(id)]);
    b.disabled = true; setTimeout(() => { b.disabled = false; }, 700);         // nicht aus Versehen beim Schießen wählen
  });
  document.activeElement.blur();
  choiceKeys = (code) => { const m = /^(?:Digit|Numpad)([1-3])$/.exec(code); if (m && bs[m[1] - 1]) bs[m[1] - 1].click(); };
}
