'use strict';
// ===================================================================
//  Flug: gleiche Steuerung wie beim Vogelspiel
//  (ziehen = steigen, drücken = Sturzflug, links/rechts = 3D-Drehung,
//  Taste in Flugrichtung = schneller)
// ===================================================================
const SINK = 38, DIVE = 260;
const FAST = 2.3;             // so viel schneller mit Taste in Flugrichtung
const extra = (p) => (p.land || p.loop || p.nose ? 0 : p.st.speed * (p.boost - 1) * Math.cos(p.yaw));   // Geschosse nehmen das Tempo mit
const KING_AT = 15;           // so viele Krallenflieger bis König Kralle kommt
const BOSS_CALLS = 3;         // so oft darf man pro Flug den Chef rufen
let F = null;                 // alles, was zu einem Flug gehört

const facing = (p) => Math.cos(p.yaw) >= 0 ? 1 : -1;
const view = () => { const s = Math.min(H / WORLD_H, W / 560); return { s, vw: W / s, oy: H - WORLD_H * s }; };

const alive = () => F.ps.filter(p => !p.out);
const closest = (o) => { const a = alive(); return a.length < 2 ? a[0] || F.p : Math.hypot(a[0].x - o.x, a[0].y - o.y) < Math.hypot(a[1].x - o.x, a[1].y - o.y) ? a[0] : a[1]; };
function newPilot(id) {
  const st = planeStats(buildOf(id)), x = save.two ? 60 + id * 110 : 60;
  return { id, st, model: planeModel(buildOf(id)), pal: PAINTS[paintOf(id)], x, y: groundY(x) - 60, vy: -190 - id * 60, yaw: 0, circ: 0, left: 0, z: 0, bank: 0, look: 1,
    hp: st.hp, inv: 3, cd: 0, roll: 0, rollCd: 0, sh: st.shield ? 1 : 0, shT: 0, rocket: 3, drone: 1, power: 1, out: 0, land: null, esc: 0, rot: 0, size: 1, giant: false, boost: 1, steep: 0, tapT: 9, quick: 0, tapDir: 0, loop: 0, nose: 0, hunt: false, hb: null };
}
function startFlight(turret = false, world = -1) {
  STAGE = WORLDS[world] || null;
  scene = 'fly';
  WORLD_H = save.two ? 920 : 720;
  const ps = crew().map(newPilot);
  F = {
    turret, ps, p: ps[0], seed: Math.random() * 99, t: 0, over: 0, calls: BOSS_CALLS, spawn: 9, king: false, kingT: 4, wave: null, riT: 14, guard: 0, done: 0, help: touch ? 5 : 11, shake: 0,
    foes: [], shots: [], bombs: [], coins: [], items: [], bits: [], fx: [], texts: [], trail: [], balls: [], wishes: [], tip: 22, chunks: new Set(), cam: { x: 60 - view().vw * .3, y: 720 - WORLD_H }
  };
  if (turret) { ps.forEach(towerize); F.spawn = .8; F.cam = { x: -view().vw / 2, y: 720 - WORLD_H }; }
  if (STAGE) {                                       // ab der letzten Fahne
    const x = STAGE.len * Math.min(.9, save.cp[STAGE.id] || 0); F.spawn = 5; F.cam.x += x;
    for (const p of ps) { p.x += x; p.y = groundY(p.x) - 60; }
  }
  document.body.classList.toggle('turret', turret); document.body.classList.toggle('stage', !!STAGE);
  $('king').querySelector('use').setAttribute('href', STAGE ? '#i-flag' : '#i-crown');
  $('hud').hidden = false; $('shop').hidden = true;
  document.querySelectorAll('.pad').forEach((d, i) => { if (save.two) d.style.setProperty('--pc', rgb(PAINTS[paintOf(i)].p[0])); else d.style.removeProperty('--pc'); });
  document.querySelectorAll('.wishes').forEach(b => { b.hidden = true; });
  showHelp();
  document.querySelectorAll('.pad .big kbd').forEach((k, i) => { k.textContent = i ? '.' : save.two ? 'R' : 'G'; });
  clearInput(); hud();
}
function showHelp() {
  const [a, b] = save.flip ? '↑↓' : '↓↑', k = (...c) => c.map(x => '<kbd>' + x + '</kbd>').join('');
  $('help').className = save.two && !touch ? 'duo' : '';
  if (F.turret) {
    $('help').className = '';
    $('help').innerHTML = '<span><b>' + (touch ? 'Tippen oder halten:' : 'Maus halten:') + '</b> dorthin schießen</span>' + (touch ? '' : save.two ? '<span><b>Spieler 1</b>' + k('A', 'D', 'E') + '</span><span><b>Spieler 2</b>' + k('←', '→', 'Enter') + '</span>' : '<span>' + k('←', '→') + ' zielen</span><span>' + k('Enter') + ' Laser</span>');
    $('help').style.opacity = 1;
    return;
  }
  if (save.two && !touch) {
    const [c, d] = save.flip ? 'WS' : 'SW';
    $('help').innerHTML = [['1', c, d, 'A', 'D', 'E', 'Q'], ['2', a, b, '←', '→', 'Enter', 'Shift rechts']].map(v => '<div><span><b>Spieler ' + v[0] + '</b></span><span>' + k(v[1]) + ' steigen</span><span>' + k(v[2]) + ' Sturzflug</span><span>' + k(v[3], v[4]) + ' drehen</span><span>' + k(v[5]) + ' Laser</span><span>' + k(v[6]) + ' Rolle</span></div>').join('');
    $('help').style.opacity = 1;
    return;
  }
  $('help').innerHTML = touch
    ? '<span><b>Finger halten:</b> steigen</span><span><b>Wischen:</b> drehen und tauchen</span><span><b>Gelber Knopf:</b> Laser</span>'
    : '<span><kbd>' + a + '</kbd> steigen</span><span><kbd>' + b + '</kbd> Sturzflug</span><span><kbd>←</kbd><kbd>→</kbd> drehen</span><span><kbd>Enter</kbd> Laser</span><span><kbd>Shift</kbd> Rolle</span>';
  $('help').style.opacity = 1;
}
function hud() {
  $('hearts').innerHTML = F.ps.map(p => {
    let h = save.two ? '<b style="background:' + rgb(p.pal.p[0]) + '">' + (p.id + 1) + '</b>' : '';
    for (let i = 0; i < p.st.hp; i++) h += icon('heart', i < p.hp ? '' : 'gone');
    if (p.st.shield) h += icon('heart', p.sh ? 'sh' : 'gone');
    return '<div class="' + (p.out ? 'out' : '') + '">' + h + '</div>';
  }).join('');
  document.querySelectorAll('.pad .big').forEach((b, i) => { b.hidden = !(F.ps[i] && F.ps[i].st.big); });
  showWishes();
  $('fCoins').textContent = save.coins;
  [...$('bBoss').querySelectorAll('i')].forEach((d, i) => d.classList.toggle('used', i >= F.calls));
  $('bBoss').disabled = !F.calls;
  if (!STAGE) $('king').querySelector('b').style.width = (F.wave ? (1 - waveFoes().filter(e => !e.fall).length / F.wave.w.n) * 100 : Math.min(100, save.kills / KING_AT * 100)) + '%';
  $('wave').textContent = F.wave ? 'noch ' + waveFoes().filter(e => !e.fall).length : '';
}
function goHome() { if (scene === 'fly') { if (STAGE) document.body.classList.remove('stage'); for (const e of F.foes.filter(e => e.fall)) crash(e); store(); openShop(); sfx.tick(); } }

// ---- Münzen und Himmel ----
function fillChunk(i) {
  if (F.chunks.has(i)) return;
  F.chunks.add(i);
  if (STAGE) return stageChunk(i);
  const r = (n) => hash(i * 17.3 + n * 3.1 + F.seed), S = 760, x0 = i * S;
  
  for (let band = 0; band < 11; band++) {
    if (band && r(band + 20) < (band > 2 ? .55 : .35)) continue;
    const y = band === 0 ? 470 - r(1) * 300 : 470 - 380 * band - r(band + 1) * 320, x = x0 + r(band + 5) * 300, k = Math.floor(r(band + 9) * 4), big = band === 2 || band > 2 && r(band + 40) < .2;
    const put = (dx, dy) => { const X = x + dx, Y = Math.min(y + dy, groundY(X) - 70); if (Y < SPACE_Y && planetsIn(X - 600, X + 600).some(o => Math.hypot(o.x - X, o.y - Y) < o.r + 110)) return; F.coins.push({ x: X, y: Y, a: dx * .01, v: big ? 5 : 1 }); };
    if (big) { put(0, 0); put(90, 0); put(180, 0); }
    else if (k === 0) for (let j = 0; j < 6; j++) put(j * 56, 0);
    else if (k === 1) for (let j = 0; j < 7; j++) put(j * 54, -90 * Math.sin(j / 6 * Math.PI));
    else if (k === 2) for (let j = 0; j < 8; j++) put(75 + Math.cos(j / 8 * TAU) * 75, Math.sin(j / 8 * TAU) * 75);
    else for (let j = 0; j < 6; j++) put(j * 52, -j * 34);
  }
}

// ---- Effekte ----
const puff = (x, y, c, n = 8, v = 200, r = 5) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = v * (.3 + Math.random() * .7); F.fx.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: .7, m: .7, c, r: r * (.5 + Math.random()) }); } };
const smoke = (x, y, c, r) => F.fx.push({ x, y, vx: 0, vy: -30, t: .9, m: .9, c, r, grow: 1 });
const label = (x, y, s, c = '#fff') => F.texts.push({ x, y, s, c, t: 1.3 });

// ---- Gegner ----
function spawnFoe(type, lvl = 1) {
  const d = FOES[type], { vw } = view(), p = alive()[Math.floor(Math.random() * alive().length)] || F.p, side = Math.random() < .3 ? -facing(p) : facing(p);
  const e = {
    type, d, x: F.cam.x + vw / 2 + side * (vw / 2 + 200 + d.r), y: clamp(p.y + (Math.random() - .6) * 320, foeTop(p.x, 50), groundY(p.x) - (STAGE ? 90 : 220)),
    vy: 0, yaw: side > 0 ? Math.PI : 0, circ: 0, left: 0, z: 0, bank: 0, hp: Math.round((d.hp + (d.boss ? (lvl - 1) * 2 : 0)) * (d.boss && save.two ? 1.5 : 1)), flee: 0, open: 0, hurt: 0, wob: Math.random() * TAU, bomb: 3, model: d.model, fall: 0, spin: 0
  };
  e.max = e.hp;
  F.foes.push(e);
  return e;
}
function callBoss() {
  if (scene !== 'fly' || F.over || !F.calls || STAGE) return;
  if (F.p.y < SPACE_Y) return banner('Im Weltall ist es ruhig. Der Chef wartet unten!', 2.4);
  if (F.wave) return banner('Erst den ' + F.wave.w.name + ' schaffen!', 2);
  F.calls--;
  spawnFoe('chef', BOSS_CALLS - F.calls);
  banner('Ein Chefflieger kommt!', 2.4); say('Achtung, ein Chefflieger!'); sfx.boss(); hud();
}
function turnStep(e, omega, dt) {
  if (!e.circ) { e.z -= e.z * Math.min(1, dt * 1.3); return; }
  const step = omega * dt;
  e.yaw += e.circ * step; e.left -= step;
  e.z = clamp(e.z + Math.sin(e.yaw) * omega * .5 * dt, -.2, 1.2);
  if (e.left <= 0) { e.yaw = facing(e) > 0 ? 0 : Math.PI; e.circ = 0; }
}
const banked = (e, dt) => { e.bank += ((e.circ ? e.circ * .5 : 0) - e.bank) * Math.min(1, dt * 6); };

function updateFoe(e, dt) {
  const p = F.turret ? orbit(e) : e.wave && !e.attack && e.flee <= 0 ? waitPoint(e, closest(e)) : closest(e), d = e.d;
  e.hurt -= dt; e.ice -= dt; e.dance -= dt;
  if (e.fall) {                                     // abgeschossen: trudelt zu Boden
    e.fall += dt; e.vy = Math.min(560, e.vy + 420 * dt); e.spin += dt * 5;
    e.x += facing(e) * d.speed * .8 * dt; e.y += e.vy * dt;
    if (Math.random() < dt * 34) smoke(e.x + (Math.random() - .5) * 30, e.y, Math.random() < .4 ? [255, 150, 60] : [90, 50, 110], 9 * d.sc);
    if (e.y > groundY(e.x) - 14) crash(e);
    return;
  }
  if (e.ice > 0) { e.y = Math.min(e.y + 25 * dt, groundY(e.x) - 55 * d.sc); return; }      // eingefroren
  if (e.dance > 0) {                                                                    // tanzt zur Discokugel
    e.yaw += dt * 6; e.y += Math.sin(T * 10) * 130 * dt; e.bank = Math.sin(T * 10) * .4; e.open = .5 + .5 * Math.sin(T * 10); e.circ = 0;
    if (e.dance <= dt) e.yaw = facing(e) > 0 ? 0 : Math.PI;
    return;
  }
  const dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy), f = facing(e);
  if (e.flee > 0) e.flee -= dt;
  const want = e.flee > 0 ? -Math.sign(dx) : Math.sign(dx);
  if (!e.circ && want && want !== f && (Math.abs(dx) > 170 || e.flee > 0)) { e.circ = f; e.left = Math.PI; }
  turnStep(e, 2.6, dt); banked(e, dt);
  const far = Math.abs(dx) > 700 ? 1.45 : 1;
  e.x += d.speed * far * Math.cos(e.yaw) * dt;
  const ty = e.flee > 0 ? p.y - 260 : p.y + Math.sin(T * 1.7 + e.wob) * 55 + (d.zig ? Math.sin(T * 4.5 + e.wob) * d.zig : 0);
  e.vy += (clamp((ty - e.y) * 1.3, -d.speed * .8, d.speed * .8) - e.vy) * Math.min(1, dt * 2.2);
  e.y = Math.max(foeTop(e.x, 50 * d.sc), Math.min(e.y + e.vy * dt, groundY(e.x) - 55 * d.sc));        // ins Weltall kommen sie nicht
  for (const o of F.foes) if (o !== e && !o.fall && Math.hypot(o.x - e.x, o.y - e.y) < (o.d.r + d.r) * .9) e.y += (e.y < o.y ? -1 : 1) * 60 * dt;
  e.open += ((dist < 330 && e.flee <= 0 ? .75 + .25 * Math.sin(T * 9) : .1) - e.open) * Math.min(1, dt * 6);
  if (Math.abs(dx) > 2300) { e.x = p.x + facing(p) * 1300; e.yaw = facing(p) > 0 ? Math.PI : 0; e.circ = 0; }
  // zuschnappen
  if (dist < d.r * .78 + 26 * p.size && e.flee <= 0 && !F.over && !F.turret) {
    if (p.roll > 0) { e.flee = 1.4; label(p.x, p.y - 60, 'Ausgewichen!'); }
    else if (p.giant && !d.boss) { hitFoe(e, 99, e.x, e.y); label(p.x, p.y - 170, 'Rums!', '#ffe35c'); }     // Riesen rammen kleine Flieger weg
    else if (p.inv <= 0) { hurtMe(p); e.flee = d.boss ? 2.2 : 2.8; e.open = 0; }
  }
  if ((d.boss || d.spit) && dist < 1000 && (e.bomb -= dt) < 0 && !F.over) {
    e.bomb = d.spit || (d.king ? 2.4 : 3.2);
    throwBomb(e, d.bombs || 1);
  }
}
function hitFoe(e, dmg, x, y) {
  e.hp -= dmg; e.hurt = .09; puff(x, y, [255, 230, 140], 5, 220, 4); sfx.hit();
  if (e.hp > 0 || e.fall) return;
  e.fall = .001; e.vy = -140; e.spin = 0; sfx.fall();
  puff(e.x, e.y, [255, 170, 70], 20, 340, 8);
  label(e.x, e.y - 70 * e.d.sc, ['Treffer!', 'Super!', 'Volltreffer!', 'Klasse!'][Math.floor(Math.random() * 4)], '#ffe35c');
  if (Math.random() < .4 && F.ps.some(p => p.hp < p.st.hp) || e.d.boss) F.items.push({ heart: 1, x: e.x, y: e.y - 30, vy: -80, t: 0 });
}
// am Boden zerschellen: jede Fläche fliegt als eigenes Trümmerteil davon
function crash(e) {
  F.foes.splice(F.foes.indexOf(e), 1);
  const gy = groundY(e.x), pr = makeProj(e.yaw, -.6, e.spin), sc = e.d.sc;
  for (const part of e.model.parts) for (const f of part.faces) {
    const q = f.p.map(pr); let mx = 0, my = 0;
    for (const v of q) { mx += v[0]; my += v[1]; } mx /= q.length; my /= q.length;
    F.bits.push({ x: e.x + mx * sc, y: gy - 20 + my * sc * .5, q: q.map(v => [(v[0] - mx) * sc, (v[1] - my) * sc]), c: typeof f.c === 'number' ? e.d.pal[f.c] : f.c,
      vx: mx * 5 + (Math.random() - .5) * 260 + facing(e) * 90, vy: -160 - Math.random() * 380, a: 0, va: (Math.random() - .5) * 14, t: 3 + Math.random() * 1.5 });
  }
  puff(e.x, gy - 14, [255, 190, 90], 34, 460, 11); puff(e.x, gy - 14, [255, 255, 255], 12, 260, 7);
  F.fx.push({ ring: 1, x: e.x, y: gy, t: .6, m: .6, r: 150 * sc, c: [255, 220, 150] });
  F.shake = e.d.boss ? 16 : 7; sfx.crash();
  for (let i = 0; i < e.d.coins; i++) F.items.push({ x: e.x, y: gy - 30, vx: (Math.random() - .5) * 340, vy: -260 - Math.random() * 240, t: 0 });
  if (!e.d.boss && !e.d.wave) save.kills++;
  // Beute: Bauteile landen in der Werkstatt
  const won = [], take = (p) => { save.own[p.key] = 1; save.fresh[p.key] = 1; won.push(p); };
  if (e.d.boss) {
    save.bosses++;
    for (const k of ['gun.ball', 'gun.wunsch']) if (!owns(PART[k])) take(PART[k]);
    save.ballIn = 1;
    for (let i = 0; i < (e.d.king || e.d.giant ? 2 : 1); i++) { const g = ['gun', 'wing', 'eng', 'body', 'cock', 'tail'].map(k => PART[k + '.gold']).find(p => !owns(p)); if (g) take(g); }
  } else {
    const l = e.d.loot.map(k => PART[k]).find(p => !owns(p));
    if (l) take(l);
    else if (Math.random() < .4) { const rest = Object.values(PART).filter(p => typeof p.price === 'number' && p.price < 500 && !owns(p)); if (rest.length) take(rest[Math.floor(Math.random() * rest.length)]); }
  }
  won.forEach((p, i) => F.items.push({ part: p, x: e.x + i * 60, y: gy - 40, vy: -170, t: 0 }));
  if (won.length) { const names = won.map(p => p.name).join(' und '); setTimeout(() => { if (scene === 'fly') { banner('Neues Teil: ' + names + '!', 3.2, won[0]); say('Neues Bauteil in der Werkstatt: ' + names); sfx.loot(); } }, 700); }
  if (e.d.king) { save.kings++; save.kills = 0; save.wave = save.waveLeft = 0; save.riese = 1; F.riT = 14; F.king = false; F.kingT = 6; setTimeout(function win() { paused() ? setTimeout(win, 400) : winKing(); }, 3600); }
  else if (e.d.boss && !e.d.guard) later(3.6, () => chooseBall());
  if (e.d.giant) save.riese = 0;
  if (e.d.boss && !e.d.king) setTimeout(() => { if (scene === 'fly' && !won.length) banner(e.d.name + ' besiegt!', 2.4); }, 500);
  store(); hud();
}
function winKing() {
  sfx.win(); say('Du hast König Kralle erwischt!');
  dialog(icon('crown', 'big') + '<h2>Du hast König Kralle erwischt!</h2><p>Du bist der beste Laserflieger der Welt.' + (save.kings > 1 ? ' Schon ' + save.kings + ' Mal gewonnen!' : '') + '</p>', [['Weiterfliegen', () => { if (scene === 'fly' && !F.over) chooseBall(); }, 1], ['Zur Werkstatt', goHome]]);
}
function hurtMe(p) {
  p.inv = 2; F.shake = 8;
  if (p.sh) { p.sh = 0; p.shT = 12; puff(p.x, p.y, [110, 225, 255], 22, 380, 6); sfx.shield(); hud(); return; }
  p.hp--; sfx.ouch(); puff(p.x, p.y, [255, 90, 110], 14, 280, 6); hud();
  if (p.hp <= 0 && alive().length > 1) {             // zu zweit: der andere fliegt weiter, gleich geht es wieder los
    p.out = .001; p.roll = 0; hud();
    banner('Spieler ' + (p.id + 1) + ' ist gleich wieder da!', 2.4); say('Spieler ' + (p.id + 1) + ' ist gleich wieder da!');
  } else if (p.hp <= 0) {
    F.over = .001; clearInput(); store();
    banner('Schnell in die Werkstatt!', 2.8); say('Schnell zurück in die Werkstatt! ' + (save.two ? 'Eure Flugzeuge werden' : 'Dein Flugzeug wird') + ' repariert.');
  }
}

// ---- Schießen ----
const nearest = (x, y, dir, range) => { let b = null, bd = range; for (const e of F.foes) { if (e.fall) continue; const dx = e.x - x, d = Math.hypot(dx, e.y - y); if (d < bd && (!dir || dx * dir > -30)) { b = e; bd = d; } } return b; };
function shoot(x, y, dir, ang, dmg, c, aim, o) { F.shots.push(Object.assign({ x, y, vx: Math.cos(ang) * dir * 980, vy: Math.sin(ang) * 980, dmg, c, aim, t: 1 }, o)); }
function fire(p, st, pal) {
  const n0 = F.shots.length, z = p.size, g = st.gun, dir = facing(p), tilt = p.loop || p.nose ? 0 : clamp(p.vy / 900, -.25, .25);
  p.cd = g.cd;
  if (g.mega) { const a = (dir > 0 ? 0 : Math.PI) + p.rot; return shootMega(p, a, p.x + Math.cos(a) * 90 * z, p.y + 12 + Math.sin(a) * 90 * z); }
  if (g.ball) throwBall(p, st, pal, dir, tilt);
  else g.rays.forEach((r, i) => {
    const off = Math.abs(r) > 1 ? r : 0, a = Math.abs(r) > 1 ? 0 : r;
    shoot(p.x + dir * 55 * z, p.y + 8 + off * z, dir, tilt + a, g.dmg + (p.giant ? 1 : 0), g.rainbow ? hue((T * .8 + i * .2) % 1) : g.id === 'gold' ? GOLD : pal.rainbow ? hue((T * .5) % 1) : pal.p[0], st.aim, { w: (g.dmg > 1 ? 1.5 : 1) * (p.giant ? 1.8 : 1), frost: st.frost });
  });
  if (st.rear) shoot(p.x - dir * 50, p.y - 10, -dir, 0, 1, pal.p[1], st.aim, { w: .9 });
  if (Math.abs(p.rot) > .05) for (const s of F.shots.slice(n0)) {     // schräg: auf Planeten, steil oder im Looping
    const c = Math.cos(p.rot), q = Math.sin(p.rot), x = s.x - p.x, y = s.y - p.y, vx = s.vx, vy = s.vy;
    s.x = p.x + x * c - y * q; s.y = p.y + x * q + y * c; s.vx = vx * c - vy * q; s.vy = vx * q + vy * c;
  }
  for (const s of F.shots.slice(n0)) s.vx += extra(p);
  sfx.laser(g.dmg);
}

// ---- Spieler ----
const BACK = 7;               // Sekunden, bis ein getroffener Mitspieler wieder da ist
function comeBack(p, dt) {
  const o = alive()[0];
  p.out += dt;
  if (p.out < 1.3 || !o) { p.vy += 300 * dt; p.x += p.st.speed * .5 * Math.cos(p.yaw) * dt; p.y = Math.min(p.y + p.vy * dt, groundY(p.x) - 34); if (Math.random() < .5) smoke(p.x, p.y, [120, 80, 150], 9); return; }
  const k = Math.min(1, dt * 3);                    // als Laserpunkt beim Partner
  p.x += (o.x - facing(o) * 130 - p.x) * k; p.y += (o.y - 50 - p.y) * k;
  if (p.out > BACK) {
    p.out = 0; p.hp = Math.ceil(p.st.hp / 2); p.inv = 3; p.vy = 0; p.z = 0; p.circ = 0; p.roll = 0; p.yaw = facing(o) > 0 ? 0 : Math.PI; p.look = facing(p);
    puff(p.x, p.y, p.pal.p[0], 26, 320, 6); sfx.done(); hud();
  }
}
// Kunstflug: Mehrmals hintereinander steigen oder tauchen drücken macht den Winkel jedes Mal steiler.
// Viermal schnell: nach oben ein Looping, nach unten ein gerader Sturzflug. Gibt true zurück, solange die Figur läuft.
const QUICK = .4, LOOP = 1.15;
function stunts(p, i, dt) {
  const dir = i.flap ? -1 : i.dive ? 1 : 0, f = facing(p);
  if (p.loop) {
    p.loop += dt; const a = Math.min(1, p.loop / LOOP) * TAU;
    p.x += Math.cos(a) * 640 * f * dt; p.y = Math.min(p.y - Math.sin(a) * 640 * dt, groundY(p.x) - 34 * p.size); p.y = Math.max(p.y, ceilY(p.x) + 34 * p.size); p.rot = -f * a; p.vy = 0; p.power = 1.4;
    if (p.loop >= LOOP) { p.loop = 0; p.rot = 0; p.steep = 0; p.tapT = 9; p.vy = -60; }
  } else if (p.nose) {
    p.nose += dt; p.vy = Math.min(820, p.vy + 1900 * dt); p.y += p.vy * dt; p.x += f * 40 * dt; p.power = 1.4;
    p.rot += (f * Math.PI / 2 - p.rot) * Math.min(1, dt * 14);
    if (groundY(p.x) - p.y < 230 || p.nose > .9 && !i.dive || dir < 0 && p.nose > .2) { p.nose = 0; p.steep = 0; p.quick = 0; p.tapT = 9; p.vy = 160; }     // fängt sich vor dem Boden ab
    pullOf(p, dt);
  } else {
    p.tapT += dt;
    if (dir && dir !== p.was && F.t > 1.3) {
      const on = dir === p.tapDir;
      p.steep = on && p.tapT < .8 ? Math.min(3, p.steep + 1) : 0;
      p.quick = on && p.tapT < QUICK ? p.quick + 1 : 1; p.tapDir = dir; p.tapT = 0;
      if (p.quick >= 4 && !p.circ && !F.over) {
        p.quick = 0;
        if (dir < 0) { p.loop = .001; label(p.x, p.y - 100, 'Looping!', '#ffe35c'); sfx.roll(); }
        else if (groundY(p.x) - p.y > 300) { p.nose = .001; p.vy = Math.max(p.vy, 200); label(p.x, p.y - 100, 'Sturzflug!', '#ffe35c'); sfx.roll(); }
      }
    } else if (dir === p.tapDir && dir) p.tapT = Math.min(p.tapT, .3);            // gehalten: Winkel bleibt
    else if (p.tapT > .8 || dir) p.steep = 0;
  }
  p.was = dir;
  return p.loop || p.nose;
}
function updateMe(p, i, dt) {
  const st = p.st, pal = p.pal;
  if (F.over) i = {}; else if (p.out) { p.loop = p.nose = p.steep = 0; return comeBack(p, dt); }
  p.inv -= dt; p.cd -= dt; p.rollCd -= dt;
  if (F.t < 1.1) i.flap = true;                                   // Start aus der Werkstatt
  const turn = i.left ? -1 : i.right ? 1 : 0;
  starPower(p, i, dt);
  if (p.land && F.over) p.land = null;
  if (p.land) { p.loop = p.nose = p.steep = 0; onPlanet(p, i, turn, dt); }
  else if (!stunts(p, i, dt)) {
  // Taste gegen die Flugrichtung: umdrehen. Taste in Flugrichtung: schneller, solange sie gedrückt ist.
  if (!p.circ && turn && turn !== facing(p)) { p.circ = facing(p); p.left = Math.PI; }
  const fast = !p.circ && turn === facing(p);
  p.boost += ((fast ? FAST : 1) - p.boost) * Math.min(1, dt * 5);
  turnStep(p, st.omega, dt); banked(p, dt);
  p.look += (facing(p) - p.look) * Math.min(1, dt * 1.2);
  if (i.roll && p.roll <= 0 && p.rollCd <= 0) { p.roll = .8; p.rollCd = 1.6; p.inv = Math.max(p.inv, .9); sfx.roll(); }
  if (p.roll > 0) p.roll -= dt;

  if (F.over) p.vy += 260 * dt;
  else if ((i.flap || p.steep && p.tapDir < 0 && p.tapT < .4 && !i.dive) && !(p.esc > .4 && p.ey > .3)) p.vy = Math.max(-st.climb * (1 + .3 * p.steep), p.vy - 900 * (1 + p.steep) * dt);
  else {
    const room = groundY(p.x) - 60 - p.y, target = i.dive || p.steep && p.tapDir > 0 && p.tapT < .4 ? lerp(20, DIVE * (1 + .4 * p.steep), clamp((room - 20) / 140, 0, 1)) : lerp(-10, SINK, clamp((room - 40) / 120, 0, 1)) * (p.y < SPACE_Y ? .25 : 1);
    p.vy += (target - p.vy) * Math.min(1, dt * (i.dive ? 4 : 2.6));
  }
  p.power += ((i.flap ? 1.25 : i.dive ? .5 : .75) + (fast ? .7 : 0) - p.power) * Math.min(1, dt * 6);
  p.x += st.speed * (i.dive ? 1.15 : 1) * p.boost * Math.cos(p.yaw) * [1, .88, .72, .55][p.steep] * dt; p.y += p.vy * dt;
  if (p.y < TOP_Y) { p.y = TOP_Y; p.vy = Math.max(0, p.vy); }
  const cy = ceilY(p.x) + 34 * p.size; if (p.y < cy) { p.y = cy; p.vy = Math.max(p.vy, 70); }
  p.rot += ((p.circ || F.over ? 0 : facing(p) * p.tapDir * p.steep * .24) - p.rot) * Math.min(1, dt * 6); pullOf(p, dt);
  const gy = groundY(p.x) - 34 * p.size;
  if (p.y > gy) { p.y = gy; if (p.vy > 60 && !F.over) sfx.nope(); p.vy = F.over ? 0 : -170; puff(p.x, gy + 26 * p.size, [255, 200, 120], 6, 200, 4); }   // federt weich ab
  }
  if (STAGE) p.x = clamp(p.x, 40, F.guard === 2 ? 1e9 : STAGE.len - 110);          // Tor zu, bis der Wächter besiegt ist
  takeGifts(p);

  if (i.fire && st.gun && p.cd <= 0) fire(p, st, pal);
  if (i.fire && !st.gun && !F.noGun) { F.noGun = 1; banner('Bau dir in der Werkstatt eine Laserkanone ein!', 2.8); }
  if (st.shield && !p.sh && (p.shT -= dt) < 0) { p.sh = 1; sfx.done(); hud(); }
  if (st.rockets && (p.rocket -= dt) < 0) { const e = nearest(p.x, p.y, 0, 800); p.rocket = .5; if (e && !F.over) { p.rocket = 4; for (const s of [-1, 1]) F.shots.push({ x: p.x, y: p.y + 12, vx: facing(p) * 260, vy: s * 160, dmg: 2, c: [255, 120, 90], rocket: 1, t: 3 }); sfx.roll(); } }
  if (st.drone && (p.drone -= dt) < 0) { const e = nearest(p.x, p.y, 0, 560); p.drone = .3; if (e && !F.over) { p.drone = 1; const dx = e.x - p.x, dy = e.y - p.y + 40; shoot(p.x, p.y - 40, Math.sign(dx) || 1, Math.atan2(dy, Math.abs(dx)), 1, pal.p[1], 2, { w: .8 }); sfx.laser(1); } }

  for (const c of F.coins) {
    const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy);
    if (st.magnet && d < 250 && !F.over) { c.x += dx / d * 520 * dt; c.y += dy / d * 520 * dt; }
    if (d < 30 + 32 * p.size && !F.over && !c.gone) { c.gone = 1; gain(c.v, c.x, c.y); }
  }
}
function gain(v, x, y) {
  save.coins += v; $('fCoins').textContent = save.coins;
  const e = $('fCoins').parentNode; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop');
  puff(x, y, [255, 214, 80], v > 1 ? 14 : 5, 180, 4); if (v > 1) label(x, y - 30, '+' + v, '#ffe35c'); sfx.coin();
}

function updateFlight(dt) {
  F.t += dt; F.shake *= Math.exp(-dt * 6);
  const { vw } = view();
  if (F.over && (F.over += dt) > 3) { goHome(); return; }
  if (F.help > 0 && (F.help -= dt) <= 0) $('help').style.opacity = 0;
  if (!F.turret) for (let i = Math.floor((F.cam.x - 1500) / 760); i <= (F.cam.x + vw + 1500) / 760; i++) fillChunk(i);
  const ins = inputs();
  for (const q of F.ps) (F.turret ? updateTower : updateMe)(q, ins[q.id], dt);
  if (!F.turret && F.ps.length > 1 && alive().length > 1) {       // zusammenbleiben: keiner fliegt aus dem Bild
    const [a, b] = F.ps, dx = b.x - a.x, dy = b.y - a.y, ox = Math.abs(dx) - (vw - 260), oy = Math.abs(dy) - 600, ka = a.land ? 0 : b.land ? 1 : .5, kb = 1 - ka;
    if (ox > 0) { a.x += Math.sign(dx) * ox * ka; b.x -= Math.sign(dx) * ox * kb; }
    if (oy > 0) { a.y += Math.sign(dy) * oy * ka; b.y -= Math.sign(dy) * oy * kb; }
  }

  // Nachschub an Krallenfliegern
  const foes = F.foes.filter(e => !e.fall), boss = foes.some(e => e.d.boss), total = save.kills + save.kings * KING_AT;
  const calm = alive().every(q => q.y < SPACE_Y + 300);         // im Weltall ist Ruhe
  if (STAGE) { updateStage(dt, foes); if (scene !== 'fly' || F.done) return; }
  if (!F.over && !F.turret && !STAGE && !PLANETS.some(q => save.own['star.' + q.id]) && !boss && F.p.y > SPACE_Y && (F.tip -= dt) < 0) { F.tip = 90; banner('Flieg ganz nach oben! Im Weltall gibt es Planeten.', 3.4); say('Flieg ganz nach oben! Im Weltall gibt es Planeten.'); }
  if (!STAGE) updateWaves(dt, boss, calm);
  if (!STAGE && !F.over && !calm && !F.wave && (F.spawn -= dt) < 0) {
    F.spawn = F.turret ? 1.6 + Math.random() * 1.6 : 3.5 + Math.random() * 3;
    if (foes.length < (boss ? 1 : Math.min(3, 1 + Math.floor(total / 4))) + (save.two ? 1 : 0) + (F.turret ? 1 : 0)) {
      const pool = ['spatz', 'spatz', total > 1 && 'falke', total > 1 && 'falke', total > 3 && 'geier', total > 3 && 'geier', total > 5 && 'brummer', total > 5 && 'brummer'].filter(Boolean);
      const e = spawnFoe(pool[Math.floor(Math.random() * pool.length)]);
      if (!save.met) { save.met = 1; banner('Achtung, ' + e.d.name + '!', 2.2); sfx.warn(); }
    }
  }
  if (!STAGE && !F.over && save.kills >= KING_AT && save.wave >= WAVES.length && !F.wave && !F.king && !boss && !calm && (F.kingT -= dt) < 0) { F.king = true; spawnFoe('koenig'); banner('König Kralle kommt!', 3); say('Achtung! König Kralle kommt!'); sfx.boss(); }
  for (const e of [...F.foes]) updateFoe(e, dt);
  updateTrail(dt); updateBalls(dt); updateWishes(dt);

  for (const s of F.shots) {
    s.t -= dt;
    if (s.rocket) {
      const e = nearest(s.x, s.y, 0, 1000);
      if (e) { const l = Math.hypot(e.x - s.x, e.y - s.y) || 1; s.vx += ((e.x - s.x) / l * 620 - s.vx) * dt * 4; s.vy += ((e.y - s.y) / l * 620 - s.vy) * dt * 4; }
      if (Math.random() < dt * 40) smoke(s.x, s.y, [255, 190, 150], 5);
    } else if (s.aim) {                                               // Zielhilfe
      const e = nearest(s.x, s.y, Math.sign(s.vx), 620);
      if (e && Math.abs(e.y - s.y) < 90 + s.aim * 55) s.vy += clamp((e.y - s.y) * 9, -1, 1) * 900 * s.aim * dt;
    }
    s.x += s.vx * dt; s.y += s.vy * dt;
    for (const e of F.foes) if (!e.fall && Math.hypot(e.x - s.x, (e.y - s.y) * 1.15) < e.d.r * .8 + (s.mega ? 75 : 14) && !(s.hit && s.hit.has(e))) { if (s.mega) { s.hit.add(e); hitFoe(e, s.dmg, e.x, e.y); continue; } s.t = 0; hitFoe(e, s.dmg, s.x, s.y); if (s.frost && !e.fall) { e.ice = e.d.boss ? 1.2 : 3; e.dance = 0; } break; }
    if (s.t > 0) for (const b of F.bombs) if (Math.hypot(b.x - s.x, b.y - s.y) < (s.mega ? 110 : 44)) { b.t = 0; puff(b.x, b.y, [220, 130, 255], 14, 260, 6); sfx.hit(); }      // Ball zerplatzt, der Laser fliegt weiter
    if (!s.mega && (s.y > groundY(s.x) || s.y < ceilY(s.x))) { s.t = 0; puff(s.x, s.y - 4, s.c, 4, 150, 3); }
  }
  for (const b of F.bombs) {
    b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
    for (const p of alive()) if (Math.hypot(b.x - p.x, b.y - p.y) < 20 + 28 * p.size && !F.over && b.t > 0 && p.roll <= 0) { b.t = 0; if (p.inv <= 0) hurtMe(p); }
    if (b.y > groundY(b.x)) b.t = 0;
  }
  for (const i of F.items) {
    i.t += dt;
    if (i.part) { i.y += i.vy * dt; i.vy *= Math.exp(-dt * 1.2); if (i.t > 2.6) { i.gone = 1; puff(i.x, i.y, [255, 230, 120], 16, 260, 5); } continue; }
    if (i.t < .8) { i.x += (i.vx || 0) * dt; i.y += i.vy * dt; i.vy += 420 * dt; i.y = Math.min(i.y, groundY(i.x) - 24); continue; }
    const p = closest(i), dx = p.x - i.x, dy = p.y - i.y, d = Math.hypot(dx, dy) || 1, v = 380 + i.t * 260;     // fliegt von selbst zum Spieler
    i.x += dx / d * v * dt; i.y += dy / d * v * dt;
    if (d < 55) { i.gone = 1; if (i.heart) { const q = alive().sort((a, b) => a.hp / a.st.hp - b.hp / b.st.hp)[0]; if (q && q.hp < q.st.hp && !F.over) q.hp++; sfx.heart(); hud(); } else gain(1, i.x, i.y); }
  }
  for (const b of F.bits) { b.t -= dt; b.vy += 800 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; const g = groundY(b.x) - 4; if (b.y > g) { b.y = g; b.vy *= -.35; b.vx *= .6; b.va *= .5; } }
  for (const f of F.fx) { f.t -= dt; if (!f.ring) { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= Math.exp(-dt * 2); f.vy *= Math.exp(-dt * 2); } }
  for (const x of F.texts) { x.t -= dt; x.y -= 45 * dt; }
  for (const k of ['shots', 'bombs', 'bits', 'fx', 'texts']) F[k] = F[k].filter(o => o.t > 0);
  F.coins = F.coins.filter(o => !o.gone); F.items = F.items.filter(o => !o.gone);

  if (F.turret) { F.cam.x = -vw / 2; return; }
  const L = alive().length ? alive() : F.ps, xs = L.map(q => q.x), ys = L.map(q => q.y), hi = Math.max(...xs), lo = Math.min(...xs);
  const look = L.reduce((a, q) => a + q.look, 0) / L.length;
  const tx = L.length < 2 ? hi - vw * (.5 - .2 * look) : clamp((hi + lo) / 2 - vw * (.5 - .12 * look), hi - vw + 110, lo - 110);
  const ty = Math.min(720 - WORLD_H, (Math.min(...ys) + Math.max(...ys)) / 2 - WORLD_H * .46);
  F.cam.x += (tx - F.cam.x) * Math.min(1, dt * 2.6); F.cam.y += (ty - F.cam.y) * Math.min(1, dt * 3);
}

// ---- Bild ----
function pose(e, sc, extra) {
  const depth = clamp(e.z, -1, 1);
  return Object.assign({ x: e.x, y: e.y, sc: sc * (1 + .32 * depth), yaw: e.yaw, pitch: clamp(-e.vy / 420, -.7, .5), roll: e.bank }, extra);
}
const ICE = [[150, 225, 255], [215, 245, 255], [240, 250, 255]];
function drawFlight() {
  const { s, vw, oy } = view(), cam = F.cam, pal = F.p.pal, sh = CALM ? 0 : F.shake;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (oy > 0) { ctx.fillStyle = skyTop(clamp((720 - WORLD_H - cam.y) / 1700, 0, 1), clamp((-1500 - cam.y) / 700, 0, 1)); ctx.fillRect(0, 0, W, oy + 1); }
  ctx.setTransform(DPR * s, 0, 0, DPR * s, (Math.random() - .5) * sh * DPR, (oy + (Math.random() - .5) * sh) * DPR);
  drawWorld(cam, vw);
  ctx.save(); ctx.translate(-cam.x, -cam.y);
  const vis = (o, m = 60) => o.x > cam.x - m && o.x < cam.x + vw + m && o.y > cam.y - m && o.y < cam.y + WORLD_H + m;
  drawTrail();
  for (const c of F.coins) if (vis(c)) { drawCoin(c.x, c.y, c.v > 1 ? 30 : 21, T * 3 + c.a); if (c.v > 1) { ctx.fillStyle = '#fff3b8'; starPath(c.x, c.y, 13); ctx.fill(); } }
  for (const f of F.fx) if (vis(f, 200)) {
    const k = f.t / f.m;
    if (f.ring) { ctx.strokeStyle = rgb(f.c, k); ctx.lineWidth = 14 * k; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (1 - k), f.r * (1 - k) * .4, 0, 0, TAU); ctx.stroke(); continue; }
    ctx.fillStyle = rgb(f.c, f.grow ? k * .6 : k); ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (f.grow ? 2 - k : k), 0, TAU); ctx.fill();
  }
  for (const b of F.bits) if (vis(b, 100)) {
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); ctx.globalAlpha = clamp(b.t, 0, 1);
    path(ctx, b.q, true); ctx.fillStyle = rgb(mix([24, 8, 48], b.c, .5)); ctx.fill(); ctx.strokeStyle = rgb(b.c); ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
  }
  const list = F.foes.filter(e => vis(e, 260)).map(e => [e.z, () => {
    drawModel(ctx, e.model, pose(e, e.d.sc, { pal: e.ice > 0 ? ICE : e.d.pal, st: { open: e.fall ? 1 : e.open }, power: e.fall ? 0 : .8, flash: e.hurt > 0, roll: e.fall ? e.spin : e.bank, pitch: e.fall ? -.6 : clamp(-e.vy / 420, -.5, .5) }));
    drawAura(e);
    if (e.ice > 0 && !e.fall) {
      const q = e.d.r * 1.15; ctx.save(); ctx.translate(e.x, e.y); ctx.beginPath(); for (let k = 0; k < 7; k++) ctx.lineTo(Math.cos(k / 7 * TAU + .3) * q * (k % 2 ? 1.05 : 1.2), Math.sin(k / 7 * TAU + .3) * q * (k % 2 ? .85 : 1)); ctx.closePath();
      ctx.fillStyle = 'rgba(170,230,255,.32)'; ctx.fill(); ctx.strokeStyle = '#e8faff'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
    }
    if (!e.fall && (e.d.boss || e.hp < e.max)) {
      const w = e.d.giant ? 300 : e.d.boss ? 190 : 70, y = e.y - (e.d.king ? 175 : 66 * e.d.sc);
      ctx.fillStyle = '#170a28'; ctx.fillRect(e.x - w / 2 - 3, y - 3, w + 6, e.d.boss ? 18 : 13); ctx.fillStyle = e.d.boss ? '#ffc933' : '#ff6a5e'; ctx.fillRect(e.x - w / 2, y, w * clamp(e.hp / e.max, 0, 1), e.d.boss ? 12 : 7);
    }
  }]);
  for (const p of F.ps) list.push([p.z + .01, () => {
    if (F.turret) return drawTower(p);
    if (p.out > 1.3) {                               // wartet als Laserpunkt
      const c = p.pal.p[0]; glowDot(p.x, p.y, 58 + 8 * Math.sin(T * 5), c);
      ctx.strokeStyle = rgb(c); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(p.x, p.y, 40, -Math.PI / 2, -Math.PI / 2 + TAU * (p.out - 1.3) / (BACK - 1.3)); ctx.stroke();
      return;
    }
    if (save.two) {
      ctx.fillStyle = rgb(p.pal.p[0]); ctx.beginPath(); ctx.arc(p.x, p.y - 84 * p.size, 17, 0, TAU); ctx.fill();
      ctx.fillStyle = '#170a28'; ctx.font = '700 25px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(p.id + 1, p.x, p.y - 84 * p.size + 9);
    }
    if (p.inv > 0 && F.t > 3 && p.roll <= 0 && !F.over && !p.out && Math.sin(T * 32) > .3) return;
    drawBehind(p); drawRings(p, false);
    drawModel(ctx, p.model, pose(p, 1.02 * p.size, { rot: p.rot, ...(p.loop || p.nose ? { pitch: 0 } : {}), pal: p.pal.p, rainbow: p.pal.rainbow, power: F.over || p.out ? 0 : p.power, roll: p.roll > 0 ? (1 - p.roll / .8) * TAU * facing(p) : p.bank }));
    if (F.over && Math.random() < .5) smoke(p.x, p.y, [120, 80, 150], 9);
    drawRings(p, true);
    if (p.sh) { const a = .5 + .2 * Math.sin(T * 4); ctx.strokeStyle = rgb([110, 225, 255], a); ctx.lineWidth = 3; ctx.fillStyle = rgb([110, 225, 255], .09); ctx.beginPath(); ctx.ellipse(p.x, p.y - 8, 100 * p.size, 70 * p.size, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
  }]);
  list.sort((a, b) => a[0] - b[0]).forEach(l => l[1]());
  for (const q of F.shots) if (vis(q, q.mega ? 400 : 60)) {
    if (q.mega) { drawMega(q); continue; }
    const l = Math.hypot(q.vx, q.vy) || 1, n = q.rocket ? 20 : 46;
    beam(q.x - q.vx / l * n, q.y - q.vy / l * n, q.x, q.y, q.c, q.w || 1.3);
  }
  for (const b of F.balls) if (vis(b, 200)) drawBall(b);
  drawWishes(vis);
  for (const b of F.bombs) b.fire ? drawFireBall(b) : b.col ? drawOrb(b) : drawClawBall(b.x, b.y);
  for (const i of F.items) {
    if (i.part) {
      glowDot(i.x, i.y, 95, [255, 214, 80], .8);
      const m = i.model || (i.model = { parts: [{ key: 'x', faces: i.part.faces(DEFAULT_M) }] }); drawModel(ctx, m, { x: i.x, y: i.y, sc: .9, yaw: T * 3, pal: pal.p, rainbow: pal.rainbow });
    } else if (i.heart) { ctx.save(); ctx.translate(i.x, i.y); ctx.scale(1.6, 1.6); ctx.fillStyle = '#ff5470'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 11); ctx.bezierCurveTo(-18, -2, -9, -15, 0, -6); ctx.bezierCurveTo(9, -15, 18, -2, 0, 11); ctx.fill(); ctx.stroke(); ctx.restore(); }
    else drawCoin(i.x, i.y, 17, T * 6 + i.x);
  }
  ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.font = '700 32px Fredoka, sans-serif';
  for (const x of F.texts) { ctx.globalAlpha = clamp(x.t * 2, 0, 1); ctx.strokeStyle = '#170a28'; ctx.lineWidth = 7; ctx.strokeText(x.s, x.x, x.y); ctx.fillStyle = x.c; ctx.fillText(x.s, x.x, x.y); }
  ctx.globalAlpha = 1;
  ctx.restore();
  drawPlanetArrows(cam, vw);
  // Pfeile am Rand: von dort kommt ein Krallenflieger
  for (const e of F.foes) {
    if (e.fall || F.p.y < SPACE_Y) continue;
    const ex = e.x - cam.x, ey = e.y - cam.y;
    if (ex > -30 && ex < vw + 30 && ey > -30 && ey < WORLD_H + 30) continue;
    const X = clamp(ex, 46, vw - 46), Y = clamp(ey, 190, WORLD_H - 170), a = Math.atan2(ey - Y, ex - X), r = (e.d.boss ? 30 : 21) * (1 + .12 * Math.sin(T * 8));
    ctx.save(); ctx.translate(X, Y); ctx.rotate(a); ctx.fillStyle = e.d.boss ? '#ffc933' : '#ff6a5e'; ctx.strokeStyle = '#170a28'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(-r * .7, -r * .85); ctx.lineTo(-r * .3, 0); ctx.lineTo(-r * .7, r * .85); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
  }
  if (F.t < .5) { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = 'rgba(255,214,160,' + (1 - F.t * 2) + ')'; ctx.fillRect(0, 0, W, H); }
}
