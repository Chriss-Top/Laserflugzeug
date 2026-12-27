'use strict';
// ===================================================================
//  Werkstatt: Vom Laserpunkt zum Flugzeug
// ===================================================================
const $ = (id) => document.getElementById(id);
const icon = (n, cls = '') => '<svg class="' + cls + '"><use href="#i-' + n + '"/></svg>';

const shop = { cat: 'body', model: null, grow: {}, yaw: .5, spin: 0, drag: null, launch: 0, sparks: [], who: 0 };

// Bauplan und Farbe des Spielers, der gerade baut
const buildOf = (w) => w ? save.build2 : save.build, paintOf = (w) => w ? save.paint2 : save.paint;
const B = () => buildOf(shop.who), P = () => paintOf(shop.who);
const crew = () => save.two ? [0, 1] : [0];

const complete = (w) => NEEDED.every(k => buildOf(w)[k]);
const ready = () => crew().every(complete);
const isOn = (p) => MULTI.includes(p.cat) ? B()[p.cat].includes(p.id) : B()[p.cat] === p.id;
const owns = (p) => p.price === 0 || !!save.own[p.key];

function openShop() {
  scene = 'shop'; STAGE = null;
  shop.launch = 0; shop.grow = {}; shop.sparks = [];
  $('shop').hidden = false; $('hud').hidden = true;
  const fresh = Object.keys(save.fresh)[0];
  shop.cat = fresh ? fresh.split('.')[0] : CATS[0].k;
  if (!fresh) nextMissing();
  refreshShop(true);
}
function nextMissing() { const m = NEEDED.find(k => !B()[k]); if (m) shop.cat = m; }

function refreshShop(full) {
  shop.model = planeModel(B());
  $('sCoins').textContent = save.coins;
  const paint = PAINTS[P()];
  $('tabs').innerHTML = CATS.map(c => {
    const done = MULTI.includes(c.k) ? B()[c.k].length : B()[c.k];
    return '<button role="tab" data-k="' + c.k + '" aria-selected="' + (c.k === shop.cat) + '" class="' + (!done && NEEDED.includes(c.k) && c.k !== shop.cat ? 'todo' : '') + '"><canvas></canvas>' + c.name + (done ? icon('check', 'ok') : '') + '</button>';
  }).join('');
  for (const b of $('tabs').children) {
    const k = b.dataset.k, id = !MULTI.includes(k) && B()[k] || PARTS[k][0].id, p = PART[k + '.' + id];
    drawThumb(b.firstChild, p.faces(DEFAULT_M), p.dyn && ((t) => p.dyn(DEFAULT_M, t).filter(f => !f.pilot)), paint);
  }
  const x = $('cards').scrollLeft;
  $('cards').innerHTML = PARTS[shop.cat].map(p => {
    const own = owns(p), price = p.price, special = typeof price === 'string';
    const cls = ['card', isOn(p) && 'in', !own && special && 'lock', !own && !special && price > save.coins && 'poor', save.fresh[p.key] && 'fresh'].filter(Boolean).join(' ');
    const foot = isOn(p) ? 'Eingebaut' : own ? 'Einbauen' : price === 'loot' ? icon('claw') + 'Beute' : price === 'gold' ? icon('crown') + 'Vom Chef' : price === 'star' ? icon('planet') + p.from : icon('coin') + price;
    return '<button class="' + cls + '" data-key="' + p.key + '"><canvas></canvas><b>' + p.name + '</b><small>' + foot + '</small></button>';
  }).join('');
  for (const b of $('cards').querySelectorAll('.card')) { const p = PART[b.dataset.key]; drawThumb(b.querySelector('canvas'), p.faces(DEFAULT_M), p.dyn && ((t) => p.dyn(DEFAULT_M, t)), paint); }
  $('cards').scrollLeft = full ? 0 : x;

  const s = planeStats(B()), pips = (n) => '<span>' + Array.from({ length: 8 }, (_, i) => '<i class="' + (i < n ? 'on' : '') + '"></i>').join('') + '</span>';
  $('stats').hidden = !B().body;
  $('stats').innerHTML = [['Herzen', s.hp], ['Tempo', B().eng ? 2 + (s.speed - 205) / 19 : 0], ['Wendig', B().wing || B().tail ? 2 + (s.omega - 2.5) * 3.75 : 0], ['Laser', s.gun ? s.gun.pow : 0]]
    .map(([n, v]) => '<div>' + n + pips(Math.round(v)) + '</div>').join('');
  $('paint').innerHTML = PAINTS.map((p, i) => '<button aria-label="' + p.name + '" aria-pressed="' + (i === P()) + '" style="background-color:' + rgb(p.p[0]) + (p.rainbow ? ';background-image:conic-gradient(#ff6a6a,#ffe35c,#6bff8d,#5cd8ff,#c08bff,#ff6a6a)' : '') + '"></button>').join('');

  const empty = !CATS.some(c => MULTI.includes(c.k) ? B()[c.k].length : B()[c.k]);
  $('paint').hidden = $('bNew').hidden = empty;
  $('bFly').hidden = !ready();
  const miss = NEEDED.find(k => !B()[k]);
  const other = 1 - shop.who, wait = save.two && !miss && !complete(other);
  $('hint').hidden = !miss && !wait;
  document.body.classList.toggle('two', save.two);
  [...$('mode').children].forEach((b, i) => b.setAttribute('aria-pressed', (i === 1) === save.two));
  if (save.two) for (const b of document.querySelectorAll('.who')) {
    const w = +b.dataset.w, m = planeModel(buildOf(w));
    b.innerHTML = (w + 1) + '<canvas></canvas>'; b.setAttribute('aria-label', 'Spieler ' + (w + 1)); b.setAttribute('aria-pressed', w === shop.who);
    b.classList.toggle('todo', wait && w === other);
    const pp = PAINTS[paintOf(w)], fs = m.parts.flatMap(p => p.faces);
    if (fs.length) drawThumb(b.lastChild, fs, null, pp); else b.lastChild.style.background = 'radial-gradient(circle, #fff 5%, ' + rgb(pp.p[0]) + ' 14%, transparent 42%)';
  }
  $('hint').textContent = empty ? 'Das ist dein Laserpunkt. Tippe auf einen Rumpf!' : miss ? 'Jetzt fehlt noch: ' + CATS.find(c => c.k === miss).name : wait ? 'Super! Jetzt baut Spieler ' + (other + 1) + '!' : '';
}

function setMode(two) { save.two = two; if (!two) shop.who = 0; sfx.tick(); store(); shop.grow = {}; shop.cat = 'body'; nextMissing(); refreshShop(true); if (two) say('Zwei Spieler!'); }
function setWho(w) { shop.who = w; shop.grow = {}; sfx.tick(); shop.cat = 'body'; nextMissing(); refreshShop(true); say('Spieler ' + (w + 1)); }
[...$('mode').children].forEach((b, i) => { b.onclick = () => { setMode(i === 1); b.blur(); }; });
for (const b of document.querySelectorAll('.who')) b.onclick = () => { setWho(+b.dataset.w); b.blur(); };

function selectCat(k) {
  for (const p of PARTS[shop.cat]) delete save.fresh[p.key];
  shop.cat = k; refreshShop(true); sfx.tick();
}

function usePart(p, el) {
  const nope = (msg) => { if (el) { el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); } sfx.nope(); banner(msg, 1.9); say(msg); };
  if (!owns(p)) {
    if (p.price === 'loot') return nope('Hol dir das Teil von einem Krallenflieger!');
    if (p.price === 'gold') return nope('Dieses Teil hat der Chef!');
    if (p.price === 'star') return nope('Flieg ins Weltall zum ' + p.from + '!');
    if (p.price > save.coins) return nope('Noch ' + (p.price - save.coins) + (p.price - save.coins === 1 ? ' Münze sammeln!' : ' Münzen sammeln!'));
    save.coins -= p.price; save.own[p.key] = 1; sfx.buy();
  }
  delete save.fresh[p.key];
  const was = complete(shop.who);
  if (MULTI.includes(p.cat)) {
    const l = B()[p.cat], i = l.indexOf(p.id);
    if (i >= 0) { l.splice(i, 1); sfx.tick(); } else { l.push(p.id); startGrow(p); }
  } else if (B()[p.cat] === p.id) { B()[p.cat] = null; sfx.tick(); }
  else { B()[p.cat] = p.id; startGrow(p); }
  if (isOn(p) && !was) {
    if (complete(shop.who)) { shop.cat = B().gun ? shop.cat : 'gun'; setTimeout(() => { if (scene === 'shop' && !shop.launch) { sfx.win(); say(ready() ? 'Flugbereit!' : 'Super! Jetzt baut Spieler ' + (2 - shop.who) + '!'); } }, 1300); }
    else nextMissing();
  }
  store();
  refreshShop(shop.cat !== p.cat);
}
function startGrow(p) { shop.grow = { [p.key]: 0 }; sfx.build(); say(p.name); }

// ---- Bedienung: antippen oder aufs Flugzeug ziehen ----
$('tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) selectCat(b.dataset.k); });
$('paint').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; save[shop.who ? 'paint2' : 'paint'] = [...$('paint').children].indexOf(b); sfx.tick(); store(); refreshShop(); });
let pull = null, pulled = false;
$('cards').addEventListener('pointerdown', (e) => {
  pulled = false;
  const b = e.target.closest('.card'); if (!b) return;
  pull = { b, id: e.pointerId, x: e.clientX, y: e.clientY, el: null };
});
window.addEventListener('pointermove', (e) => {
  if (!pull || e.pointerId !== pull.id) return;
  if (!pull.el && pull.y - e.clientY > 14) {
    const src = pull.b.querySelector('canvas');
    pull.el = document.createElement('canvas'); pull.el.id = 'ghost';
    pull.el.width = src.width; pull.el.height = src.height; pull.el.getContext('2d').drawImage(src, 0, 0);
    document.body.append(pull.el); pulled = true;
  }
  if (pull.el) { pull.el.style.left = e.clientX + 'px'; pull.el.style.top = e.clientY + 'px'; }
});
const dropPull = (e) => {
  if (!pull || e.pointerId !== pull.id) return;
  const p = pull; pull = null;
  if (!p.el) return;
  p.el.remove();
  const part = PART[p.b.dataset.key];
  if (e.type === 'pointerup' && e.clientY < $('shelf').getBoundingClientRect().top && !isOn(part)) usePart(part, p.b);
};
window.addEventListener('pointerup', dropPull);
window.addEventListener('pointercancel', dropPull);
$('cards').addEventListener('click', (e) => {
  if (pulled) { pulled = false; return; }
  const b = e.target.closest('.card'); if (b) usePart(PART[b.dataset.key], b);
});
$('bNew').onclick = () => dialog('<h2>Neu bauen?</h2><p>Deine Münzen und Teile behältst du.</p>', [
  ['Zurück zum Laserpunkt', () => { save[shop.who ? 'build2' : 'build'] = emptyBuild(); shop.cat = 'body'; store(); refreshShop(true); }, 1],
  ['Ganz von vorn anfangen', () => dialog('<h2>Wirklich alles löschen?</h2><p>Auch alle Münzen und alle Teile sind dann weg.</p>', [
    ['Nein, behalten', null, 1], ['Ja, alles löschen', () => { const { flip, mute, two } = save; save = Object.assign(newSave(), { flip, mute, two }); shop.who = 0; shop.cat = 'body'; store(); refreshShop(true); }]])],
  ['Weiterbauen', null]]);
$('bFly').onclick = launch;
$('bWorlds').onclick = (e) => { e.currentTarget.blur(); chooseWorld(); };
$('bTower').onclick = (e) => { e.currentTarget.blur(); startTower(); };
function launch() {
  if (!ready() || shop.launch || scene !== 'shop') return;
  shop.launch = .001; shop.grow = {}; shop.mate = null; $('shop').hidden = true;
  store(); sfx.start(); say('Los gehts!');
}
function shopKey(c) {
  if (shop.launch) return;
  const i = CATS.findIndex(x => x.k === shop.cat);
  if (c === 'Tab' || c === 'KeyE') selectCat(CATS[(i + 1) % CATS.length].k);
  else if (c === 'KeyF' || c === 'KeyS') launch();
  else if (c === 'KeyL') startTower();
  else if (c === 'KeyW') chooseWorld();
  else if (c === 'KeyP' && save.two) setWho(1 - shop.who);
  else if (/^Digit[1-6]$/.test(c)) { const p = PARTS[shop.cat][+c[5] - 1]; if (p) usePart(p, $('cards').querySelectorAll('.card')[+c[5] - 1]); }
  else if (c === 'ArrowRight' || c === 'ArrowLeft') {
    const cs = [...$('cards').querySelectorAll('.card')], k = cs.indexOf(document.activeElement);
    const n = cs[k < 0 ? 0 : (k + (c === 'ArrowRight' ? 1 : -1) + cs.length) % cs.length];
    n.focus(); n.scrollIntoView({ block: 'nearest', inline: 'center' });
  } else if (c === 'ArrowUp' || c === 'ArrowDown') selectCat(CATS[(i + (c === 'ArrowDown' ? 1 : CATS.length - 1)) % CATS.length].k);
}

// ---- Bild ----
function updateShop(dt) {
  for (const k in shop.grow) { shop.grow[k] += dt / 1.1; if (shop.grow[k] >= 1) { delete shop.grow[k]; sfx.done(); } }
  if (!shop.drag && !shop.launch) shop.yaw += dt * .45;
  for (const s of shop.sparks) { s.t -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 500 * dt; }
  shop.sparks = shop.sparks.filter(s => s.t > 0);
  if (shop.launch) {
    shop.launch += dt;
    if (shop.launch > 2.5) startFlight();
  }
}
function drawShop() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const lt = shop.launch, bottom = lt ? shop.bottom : $('shelf').getBoundingClientRect().top;
  shop.bottom = bottom;
  const floor = bottom * .7, cx = W / 2, cy = bottom * .47, sc = Math.min(bottom / 250, W / 330), pal = PAINTS[P()];
  // Wand
  const wall = ctx.createLinearGradient(0, 0, 0, floor);
  wall.addColorStop(0, '#2a1442'); wall.addColorStop(1, '#5a2a70');
  ctx.fillStyle = wall; ctx.fillRect(0, 0, W, floor);
  // Tor nach draußen (öffnet sich beim Start)
  const gw = Math.min(W * .62, bottom * 1.25), gh = floor * .8, gx = cx - gw / 2, gy = floor - gh, open = clamp((lt - .1) / .9, 0, 1);
  ctx.save();
  const arch = () => { ctx.beginPath(); ctx.moveTo(gx, floor); ctx.lineTo(gx, gy + gh * .3); ctx.quadraticCurveTo(cx, gy - gh * .28, gx + gw, gy + gh * .3); ctx.lineTo(gx + gw, floor); ctx.closePath(); };
  arch();
  ctx.save(); ctx.clip();
  ctx.translate(gx, gy); drawSky(gw, gh * 1.02, 0);
  ctx.fillStyle = '#ffe3a0'; ctx.beginPath(); ctx.arc(gw * .72, gh * .72, gh * .16, 0, TAU); ctx.fill();
  drawRange(gw, gh * 1.02, 0, gh * .93, gh * .1, .02, 2, '#5c2468');
  const n = 7, dh = gh * 1.1 / n;
  for (let i = 0; i < n; i++) {
    const y = i * dh - open * gh * 1.15;
    ctx.fillStyle = i % 2 ? '#3a1b5a' : '#432066'; ctx.fillRect(0, y, gw, dh + 1);
    ctx.fillStyle = '#ffffff12'; ctx.fillRect(0, y, gw, 3);
  }
  ctx.restore();
  arch(); ctx.strokeStyle = '#ffc933'; ctx.lineWidth = 7; ctx.stroke(); ctx.restore();
  // Regale links und rechts
  if (gx > 150 && bottom > 370) for (const s of [0, 1]) {
    const bx = s ? gx + gw + 34 : 24, bw = gx - 58;
    for (let r = 0; r < 2; r++) {
      const y = floor - 34 - r * gh * .3;
      ctx.fillStyle = '#1d0c31'; ctx.fillRect(bx, y, bw, 9);
      for (let i = 0; i * 46 < bw - 40; i++) {
        const h = hash(i + r * 9 + s * 31), q = 18 + h * 18;
        ctx.fillStyle = ['#ff6a5e', '#7b46a8', '#ffc933', '#c24d86'][Math.floor(h * 97) % 4];
        if (h < .5) { ctx.beginPath(); ctx.arc(bx + 24 + i * 46, y - q / 2, q / 2, 0, TAU); ctx.fill(); } else ctx.fillRect(bx + 8 + i * 46, y - q, 30, q);
      }
    }
  }
  // Boden mit Drehscheibe
  const fl = ctx.createLinearGradient(0, floor, 0, bottom);
  fl.addColorStop(0, '#3a1b52'); fl.addColorStop(1, '#1d0c31');
  ctx.fillStyle = fl; ctx.fillRect(0, floor, W, H - floor);
  ctx.strokeStyle = '#ffffff10'; ctx.lineWidth = 2; ctx.beginPath();
  for (let i = -12; i <= 12; i++) { ctx.moveTo(cx + i * 60, floor); ctx.lineTo(cx + i * 190, bottom + 40); }
  ctx.stroke();
  const py = floor + (bottom - floor) * .36, pw = 118 * sc, ph = 30 * sc;
  ctx.fillStyle = '#160824'; ctx.beginPath(); ctx.ellipse(cx, py + 9 * sc, pw, ph, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#54287a'; ctx.beginPath(); ctx.ellipse(cx, py, pw, ph, 0, 0, TAU); ctx.fill();
  const main = pal.rainbow ? hue(T * .1 % 1) : pal.p[0];
  for (const [w, a] of [[8, .25], [2.5, 1]]) { ctx.strokeStyle = rgb(main, a); ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(cx, py, pw * .86, ph * .84, 0, 0, TAU); ctx.stroke(); }

  // Flugzeug (oder nur der Laserpunkt)
  const o = { x: cx, y: cy + Math.sin(T * 1.6) * 5, sc: sc * .98, yaw: shop.yaw, pal: pal.p, rainbow: pal.rainbow, power: .05, grow: shop.grow };
  if (lt) {
    const turn = clamp(lt / .7, 0, 1), go = clamp((lt - 1) / 1.4, 0, 1), y = ((shop.yaw % TAU) + TAU) % TAU;
    o.yaw = lerp(y, y > Math.PI ? TAU - .25 : -.25, turn * turn * (3 - 2 * turn)); o.power = clamp(lt - .4, 0, 1) * (1 + go);
    o.x += go * go * gw * .3; o.y -= go * go * gh * .34; o.sc *= 1 - go * .78; o.pitch = go * .35;
  }
  glowDot(o.x, o.y, (shop.model.parts.length ? 60 : 95 + 14 * Math.sin(T * 4)) * o.sc, main, shop.model.parts.length ? .5 : 1);
  if (!shop.model.parts.length) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + T * .5, r = 34 + 8 * Math.sin(T * 4 + i * 2); beam(o.x + Math.cos(a) * 16 * sc, o.y + Math.sin(a) * 16 * sc, o.x + Math.cos(a) * r * sc, o.y + Math.sin(a) * r * sc, main, .5); }
  if (lt && save.two) {                          // zu zweit starten beide nebeneinander
    const w = 1 - shop.who, q = PAINTS[paintOf(w)], d = clamp(lt / .5, 0, 1) * (1 - clamp((lt - 1) / 1.4, 0, 1) * .5);
    drawModel(ctx, shop.mate || (shop.mate = planeModel(buildOf(w))), Object.assign({}, o, { x: o.x - 60 * sc * d, y: o.y - 62 * sc * d, sc: o.sc * .8 * d + .01, pal: q.p, rainbow: q.rainbow }));
  }
  const tips = drawModel(ctx, shop.model, o);

  // Laserarme an der Decke
  if (!lt) for (const s of [-1, 1]) {
    const tip = tips[s < 0 ? 0 : 1], ax = cx + s * Math.min(105 * sc, W * .3), ay = Math.max(30, cy - 118 * sc);
    const to = tip || [cx, cy], a = Math.atan2(to[1] - ay, to[0] - ax), ex = ax + Math.cos(a) * 30 * sc, ey = ay + Math.sin(a) * 30 * sc;
    if (tip) {
      beam(ex, ey, tip[0], tip[1], main, .9); glowDot(tip[0], tip[1], 26, main);
      if (Math.random() < .7) shop.sparks.push({ x: tip[0], y: tip[1], vx: (Math.random() - .5) * 260, vy: -Math.random() * 190, t: .5 });
    }
    ctx.lineCap = 'round'; ctx.strokeStyle = '#160824'; ctx.lineWidth = 11 * sc; ctx.beginPath(); ctx.moveTo(ax + s * 26 * sc, -5); ctx.lineTo(ax, ay); ctx.stroke();
    ctx.strokeStyle = '#ff6a5e'; ctx.lineWidth = 9 * sc; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = '#ffc933'; ctx.beginPath(); ctx.arc(ax, ay, 8 * sc, 0, TAU); ctx.fill(); ctx.lineCap = 'butt';
  }
  for (const s of shop.sparks) { ctx.fillStyle = rgb([255, 240, 190], s.t * 2); ctx.fillRect(s.x, s.y, 4, 4); }
  if (lt > 2.1) { ctx.fillStyle = 'rgba(255,214,160,' + clamp((lt - 2.1) / .35, 0, 1) + ')'; ctx.fillRect(0, 0, W, H); }
}
