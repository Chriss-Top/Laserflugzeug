'use strict';
// ===================================================================
//  Spielstand, Töne, Eingabe, Hauptschleife
// ===================================================================
const KEY = 'laserflugzeug-v1';
const emptyBuild = () => ({ body: null, wing: null, tail: null, cock: null, eng: null, gun: null, def: [], star: [] });
const newSave = () => ({ coins: 0, own: {}, fresh: {}, build: emptyBuild(), paint: 0, two: false, build2: emptyBuild(), paint2: 3, kills: 0, bosses: 0, kings: 0, wave: 0, waveLeft: 0, riese: 0, worlds: {}, cp: {}, met: 0, mute: false, flip: false });
let save = newSave(), scene = 'shop', touch = navigator.maxTouchPoints > 0 && matchMedia('(any-pointer: coarse)').matches;
try {
  const s = JSON.parse(localStorage.getItem(KEY));
  if (s) {
    save = Object.assign(save, s);
    for (const k of ['build', 'build2']) {
      const b = save[k] = Object.assign(emptyBuild(), s[k]);
      for (const c of CATS) if (!MULTI.includes(c.k) && b[c.k] && !PART[c.k + '.' + b[c.k]]) b[c.k] = null;
      for (const c of MULTI) b[c] = (b[c] || []).filter(id => PART[c + '.' + id]);
    }
    if (save.kings || save.bosses) for (const k of ['gun.ball', 'gun.wunsch']) if (!save.own[k]) save.own[k] = save.fresh[k] = 1;      // Chef schon früher besiegt
    if (save.own['gun.ball'] && !save.ballIn) { save.ballIn = 1; for (const b of [save.build, save.build2]) if (b.gun) b.gun = 'ball'; }      // einmalig gleich einbauen
    if (save.kings && s.riese === undefined) save.riese = 1;                       // König schon früher besiegt: Riesenchef kommt
    if (!PAINTS[save.paint]) save.paint = 0;
    if (!PAINTS[save.paint2]) save.paint2 = 3;
  }
} catch (_) {}
function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (_) {} }

// ---- Töne (WebAudio, keine Dateien) ----
let ac = null;
function audio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) {} }
  if (ac && ac.state === 'suspended') ac.resume();
}
function tone(f1, f2, dur, type = 'sine', vol = .1, delay = 0) {
  if (!ac || save.mute) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + .05);
}
function noise(dur, vol) {
  if (!ac || save.mute) return;
  const b = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; f.type = 'lowpass'; f.frequency.value = 700; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(ac.destination); s.start();
}
const tune = (n, d, v = .1) => n.forEach((f, i) => tone(f, f * 1.01, .2, 'triangle', v, i * d));
const sfx = {
  tick: () => tone(700, 900, .06, 'triangle', .07), nope: () => tone(260, 170, .2, 'triangle', .1), buy: () => tune([988, 1319], .08),
  build: () => { for (let i = 0; i < 9; i++) tone(500 + i * 90, 900 + i * 120, .1, 'sawtooth', .018, i * .11); }, done: () => tune([784, 1175], .07, .08),
  start: () => { tone(90, 520, 2.2, 'sawtooth', .05); tone(180, 900, 2.2, 'triangle', .07); }, win: () => tune([523, 659, 784, 1047, 1319], .13, .12),
  laser: (d) => tone(d > 1 ? 1100 : 1500, 260, .14, 'sawtooth', .03), hit: () => tone(520, 200, .08, 'square', .035), land: () => { tone(300, 120, .25, 'triangle', .12); tone(500, 900, .2, 'sine', .07, .15); }, coin: () => { tone(1320, 1330, .07, 'sine', .08); tone(1760, 1770, .13, 'sine', .08, .06); },
  fall: () => tone(900, 140, 1.1, 'sine', .07), crash: () => { noise(.7, .5); tone(140, 45, .5, 'triangle', .18); }, ouch: () => { tone(420, 130, .3, 'square', .05); noise(.2, .2); }, shield: () => tone(1400, 500, .4, 'sine', .1),
  roll: () => tone(300, 1100, .4, 'triangle', .08), heart: () => tune([659, 880], .08), loot: () => tune([659, 784, 988, 1319], .09), warn: () => tune([440, 330, 440, 330], .14, .08),
  mega: () => { tone(1400, 90, .5, 'sawtooth', .07); tone(500, 60, .6, 'square', .05); noise(.35, .12); },
  boss: () => { tone(110, 70, .9, 'sawtooth', .08); tone(98, 60, .9, 'sawtooth', .08, .5); }, bomb: () => tone(220, 480, .25, 'triangle', .06)
};
// Vorlesen für Kinder, die noch nicht lesen: nur Stimmen, die auf dem Gerät liegen
function say(text) {
  try {
    if (save.mute) return;
    const v = speechSynthesis.getVoices().find(v => v.lang.startsWith('de') && v.localService);
    if (!v) return;
    const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = .95; speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch (_) {}
}
try { speechSynthesis.getVoices(); } catch (_) {}

// ---- Einblendungen ----
function banner(text, d, part) {
  const b = $('banner'); b.classList.remove('show'); b.textContent = '';
  if (part) { const c = document.createElement('canvas'); b.append(c); drawThumb(c, part.faces(DEFAULT_M), part.dyn && ((t) => part.dyn(DEFAULT_M, t)), PAINTS[P()]); }
  b.append(text); void b.offsetWidth; b.style.setProperty('--d', d + 's'); b.classList.add('show');
}
function dialog(html, buttons) {
  choiceKeys = null;
  const box = $('dialog').firstElementChild; box.className = ''; box.innerHTML = html; clearInput();
  for (const [label, fn, go] of buttons) {
    const b = document.createElement('button'); b.textContent = label; if (go) b.className = 'go';
    b.onclick = () => { $('dialog').hidden = true; if (fn) fn(); }; box.append(b);
  }
  $('dialog').hidden = false; box.querySelector('button').focus();
}
const paused = () => !$('dialog').hidden;

// ---- Eingabe: Tasten, Knöpfe, Gesten ----
const keys = {}, tapped = new Set(), pointers = new Map(), pad = new Map();
function clearInput() { for (const k in keys) keys[k] = false; tapped.clear(); pointers.clear(); pad.clear(); document.querySelectorAll('.pad .dn').forEach(b => b.classList.remove('dn')); }
// Tasten je Spieler. Allein gelten beide Belegungen.
const KEYMAP = [
  { down: ['KeyS'], up: ['KeyW'], left: ['KeyA'], right: ['KeyD'], fire: ['KeyE'], roll: ['KeyQ', 'ShiftLeft'], lift: ['Space'], big: ['KeyG', 'KeyR'] },
  { down: ['ArrowDown'], up: ['ArrowUp'], left: ['ArrowLeft'], right: ['ArrowRight'], fire: ['Enter', 'NumpadEnter'], roll: ['ShiftRight', 'ControlRight'], lift: [], big: ['Period'] }
];
function inputs() {
  const on = (c) => c.some(k => keys[k] || tapped.has(k));
  const act = (a, pl) => tapped.has(a + pl) || [...pointers.values(), ...pad.values()].some(p => p.act === a && p.pl === pl);
  const read = (maps, pl) => {
    const k = (n) => maps.some(m => on(m[n])), down = k('down'), upKey = k('up');      // save.flip: Hoch und Runter getauscht
    return { flap: (save.flip ? upKey : down) || k('lift') || act('flap', pl), dive: (save.flip ? down : upKey) || act('dive', pl),
      left: k('left') || act('left', pl), right: k('right') || act('right', pl), fire: k('fire') || act('fire', pl), roll: k('roll') || act('roll', pl), big: k('big') || act('big', pl) };
  };
  const r = save.two ? [read([KEYMAP[0]], 0), read([KEYMAP[1]], 1)] : [read(KEYMAP, 0)];
  tapped.clear();
  return r;
}
window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey && !(scene === 'fly' && save.two)) || e.metaKey || e.altKey) return;
  audio();
  if (paused()) { if (choiceKeys) choiceKeys(e.code); return; }
  if (/^(Arrow|Space|Tab)/.test(e.code) && !(scene === 'shop' && e.code === 'Space')) e.preventDefault();
  if (scene === 'fly' && /Enter|Space/.test(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyM') return toggleSound();
  if (e.code === 'KeyU') return flipKeys();
  if (scene === 'shop') return shopKey(e.code);
  keys[e.code] = true; tapped.add(e.code);
  wishKey(e.code);
  if (e.code === 'KeyB') callBoss();
  else if (e.code === 'Escape' || e.code === 'KeyH') goHome();
  else if (e.code === 'KeyF') toggleFull();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', clearInput);

const setTouch = (e) => { if (e.pointerType !== 'mouse') touch = true; document.body.classList.toggle('touch', touch); };
window.addEventListener('pointerdown', (e) => { audio(); setTouch(e); }, true);
document.body.classList.toggle('touch', touch);
cv.addEventListener('pointerdown', (e) => {
  try { cv.setPointerCapture(e.pointerId); } catch (_) {}
  if (scene === 'shop') { shop.drag = { id: e.pointerId, x: e.clientX }; return; }
  const pl = save.two && e.clientX > W / 2 ? 1 : 0;      // zu zweit: jeder hat seine Bildhälfte
  pointers.set(e.pointerId, { pl, cx: e.clientX, cy: e.clientY, act: 'flap', x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, sum: 0, ang: null, len: 0 }); tapped.add('flap' + pl); if (F.turret) aimAt(pl, e.clientX, e.clientY);
});
cv.addEventListener('pointermove', (e) => {
  const x = e.clientX, y = e.clientY;
  if (shop.drag && shop.drag.id === e.pointerId) { shop.yaw -= (x - shop.drag.x) * .012; shop.drag.x = x; return; }
  const a = pointers.get(e.pointerId); if (!a) return;
  a.cx = x; a.cy = y;
  if (F.turret) return;
  const dx = x - a.x, dy = y - a.y;
  if (!a.done && Math.hypot(dx, dy) > 36) { a.done = 1; a.act = Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? 'dive' : 'flap') : dx > 0 ? 'right' : 'left'; tapped.add(a.act + a.pl); }
  const seg = Math.hypot(x - a.lx, y - a.ly);
  if (seg < 10) return;
  const ang = Math.atan2(y - a.ly, x - a.lx);
  if (a.ang !== null) { let d = ang - a.ang; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; a.sum += d; }
  a.ang = ang; a.lx = x; a.ly = y; a.len += seg;
  if (Math.abs(a.sum) > 1.6 * Math.PI && a.len > 150) { a.sum = 0; a.act = 'none'; tapped.add('roll' + a.pl); }     // Kreis malen = Rolle
});
const up = (e) => { pointers.delete(e.pointerId); if (shop.drag && shop.drag.id === e.pointerId) shop.drag = null; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
{ const c = $('wishes').cloneNode(true); c.removeAttribute('id'); $('wishes').after(c); buildWishBars(); }
{ const c = $('pad').cloneNode(true); c.removeAttribute('id'); $('pad').after(c); }
for (const b of document.querySelectorAll('.pad button')) {
  const pl = b.parentNode.id ? 0 : 1;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) {} pad.set(e.pointerId, { act: b.dataset.a, pl }); tapped.add(b.dataset.a + pl); b.classList.add('dn'); });
  const off = (e) => { pad.delete(e.pointerId); b.classList.remove('dn'); };
  b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off);
}
document.addEventListener('contextmenu', (e) => e.preventDefault());

function toggleSound() { save.mute = !save.mute; document.body.classList.toggle('mute', save.mute); store(); if (save.mute) try { speechSynthesis.cancel(); } catch (_) {} else sfx.tick(); }
function toggleFull() {
  try {
    if (document.fullscreenElement) return document.exitFullscreen();
    const r = document.documentElement.requestFullscreen(); if (r) r.then(() => touch && screen.orientation.lock('landscape').catch(() => {})).catch(() => {});
  } catch (_) {}
}
// Hoch- und Runter-Taste tauschen (Knopf in der Werkstatt oder Taste U)
function showFlip() {
  const [a, b] = save.flip ? '↑↓' : '↓↑';
  $('bFlip').innerHTML = icon('roll') + '<span><kbd>' + a + '</kbd>steigen<kbd>' + b + '</kbd>tauchen</span>';
}
function flipKeys() {
  save.flip = !save.flip; store(); showFlip(); sfx.tick();
  if (scene === 'fly') { F.help = 5; showHelp(); }
  banner(save.flip ? '↑ steigt, ↓ taucht' : '↓ steigt, ↑ taucht', 1.8);
}
showFlip();
$('bFlip').onclick = (e) => { flipKeys(); e.currentTarget.blur(); };
$('bSound').onclick = (e) => { toggleSound(); e.currentTarget.blur(); };
$('bFull').onclick = (e) => { toggleFull(); e.currentTarget.blur(); };
$('bFull').hidden = !document.fullscreenEnabled;
$('bHome').onclick = goHome;
$('bBoss').onclick = (e) => { callBoss(); e.currentTarget.blur(); };
document.body.classList.toggle('mute', save.mute);

// ---- Neue Version? ----
// Browser heben Seiten gern eine Weile auf. Darum in der Werkstatt nachsehen, ob es eine neuere
// Version gibt, und sie dann gleich laden. Der Spielstand bleibt dabei erhalten.
const VERSION = +document.documentElement.dataset.v;
async function checkVersion() {
  if (!/(^|\.)github\.io$|^localhost$/.test(location.hostname)) return;
  try {
    const v = (await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json()).version;
    if (!(v > VERSION) || scene !== 'shop' || shop.launch || paused() || sessionStorage.getItem('lf-neu') === String(v)) return;
    sessionStorage.setItem('lf-neu', v);              // je Version nur einmal versuchen
    store(); location.replace(location.pathname + '?v=' + v);
  } catch (_) {}
}
checkVersion();
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(); });

// ---- Hauptschleife ----
let last = 0, slowT = 0, slowN = 0;
// Ruckelt es (unter 40 Bilder je Sekunde), wird etwas gröber, dafür flüssiger gezeichnet
function watchSpeed(ms) {
  if (ms <= 0 || ms > 400) return;
  slowT += ms;
  if (++slowN < 90) return;
  if (slowT / slowN > 25 && DPR > .75) { sharp = Math.max(.75, DPR - .35); resize(); }
  slowT = slowN = 0;
}
function frame(now) {
  if (last) watchSpeed(now - last);
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if (!paused()) { T += dt; if (scene === 'shop') updateShop(dt); else updateFlight(dt); }
  if (scene === 'shop') drawShop(); else drawFlight();
  requestAnimationFrame(frame);
}
window.addEventListener('resize', () => { if (scene === 'shop') refreshShop(); });
openShop();
requestAnimationFrame(frame);
