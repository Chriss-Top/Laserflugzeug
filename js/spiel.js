'use strict';
// ===================================================================
//  Spielstand, Töne, Eingabe, Hauptschleife
// ===================================================================
const KEY = 'laserflugzeug-v1';
const emptyBuild = () => ({ body: null, wing: null, tail: null, cock: null, eng: null, gun: null, def: [] });
const newSave = () => ({ coins: 0, own: {}, fresh: {}, build: emptyBuild(), paint: 0, kills: 0, bosses: 0, kings: 0, met: 0, mute: false, flip: false });
let save = newSave(), scene = 'shop', touch = navigator.maxTouchPoints > 0 && matchMedia('(any-pointer: coarse)').matches;
try {
  const s = JSON.parse(localStorage.getItem(KEY));
  if (s) {
    save = Object.assign(save, s); save.build = Object.assign(emptyBuild(), s.build);
    for (const c of CATS) if (c.k !== 'def' && save.build[c.k] && !PART[c.k + '.' + save.build[c.k]]) save.build[c.k] = null;
    save.build.def = (save.build.def || []).filter(id => PART['def.' + id]);
    save.paint = PAINTS[save.paint] ? save.paint : 0;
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
  laser: (d) => tone(d > 1 ? 1100 : 1500, 260, .14, 'sawtooth', .03), hit: () => tone(520, 200, .08, 'square', .035), coin: () => { tone(1320, 1330, .07, 'sine', .08); tone(1760, 1770, .13, 'sine', .08, .06); },
  fall: () => tone(900, 140, 1.1, 'sine', .07), crash: () => { noise(.7, .5); tone(140, 45, .5, 'triangle', .18); }, ouch: () => { tone(420, 130, .3, 'square', .05); noise(.2, .2); }, shield: () => tone(1400, 500, .4, 'sine', .1),
  roll: () => tone(300, 1100, .4, 'triangle', .08), heart: () => tune([659, 880], .08), loot: () => tune([659, 784, 988, 1319], .09), warn: () => tune([440, 330, 440, 330], .14, .08),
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
  if (part) { const c = document.createElement('canvas'); b.append(c); drawThumb(c, part.faces(DEFAULT_M), part.dyn && ((t) => part.dyn(DEFAULT_M, t)), PAINTS[save.paint]); }
  b.append(text); void b.offsetWidth; b.style.setProperty('--d', d + 's'); b.classList.add('show');
}
function dialog(html, buttons) {
  const box = $('dialog').firstElementChild; box.innerHTML = html; clearInput();
  for (const [label, fn, go] of buttons) {
    const b = document.createElement('button'); b.textContent = label; if (go) b.className = 'go';
    b.onclick = () => { $('dialog').hidden = true; if (fn) fn(); }; box.append(b);
  }
  $('dialog').hidden = false; box.querySelector('button').focus();
}
const paused = () => !$('dialog').hidden;

// ---- Eingabe: Tasten, Knöpfe, Gesten ----
const keys = {}, tapped = new Set(), pointers = new Map(), pad = new Map();
function clearInput() { for (const k in keys) keys[k] = false; tapped.clear(); pointers.clear(); pad.clear(); document.querySelectorAll('#pad .dn').forEach(b => b.classList.remove('dn')); }
function input() {
  const on = (...c) => c.some(k => keys[k] || tapped.has(k)), act = (a) => { if (tapped.has(a)) return true; for (const p of pointers.values()) if (p.act === a) return true; for (const p of pad.values()) if (p === a) return true; return false; };
  const down = on('ArrowDown', 'KeyS'), upKey = on('ArrowUp', 'KeyW');       // save.flip: Hoch und Runter getauscht
  const r = {
    flap: (save.flip ? upKey : down) || on('Space') || act('flap'), dive: (save.flip ? down : upKey) || act('dive'),
    left: on('ArrowLeft', 'KeyA') || act('left'), right: on('ArrowRight', 'KeyD') || act('right'),
    fire: on('Enter', 'NumpadEnter', 'KeyE') || act('fire'), roll: on('ShiftLeft', 'ShiftRight', 'KeyQ') || act('roll')
  };
  tapped.clear();
  return r;
}
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  audio();
  if (paused()) return;
  if (/^(Arrow|Space|Tab)/.test(e.code) && !(scene === 'shop' && e.code === 'Space')) e.preventDefault();
  if (scene === 'fly' && /Enter|Space/.test(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyM') return toggleSound();
  if (e.code === 'KeyU') return flipKeys();
  if (scene === 'shop') return shopKey(e.code);
  keys[e.code] = true; tapped.add(e.code);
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
  pointers.set(e.pointerId, { act: 'flap', x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, sum: 0, ang: null, len: 0 }); tapped.add('flap');
});
cv.addEventListener('pointermove', (e) => {
  const x = e.clientX, y = e.clientY;
  if (shop.drag && shop.drag.id === e.pointerId) { shop.yaw -= (x - shop.drag.x) * .012; shop.drag.x = x; return; }
  const a = pointers.get(e.pointerId); if (!a) return;
  const dx = x - a.x, dy = y - a.y;
  if (!a.done && Math.hypot(dx, dy) > 36) { a.done = 1; a.act = Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? 'dive' : 'flap') : dx > 0 ? 'right' : 'left'; tapped.add(a.act); }
  const seg = Math.hypot(x - a.lx, y - a.ly);
  if (seg < 10) return;
  const ang = Math.atan2(y - a.ly, x - a.lx);
  if (a.ang !== null) { let d = ang - a.ang; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; a.sum += d; }
  a.ang = ang; a.lx = x; a.ly = y; a.len += seg;
  if (Math.abs(a.sum) > 1.6 * Math.PI && a.len > 150) { a.sum = 0; a.act = 'none'; tapped.add('roll'); }     // Kreis malen = Rolle
});
const up = (e) => { pointers.delete(e.pointerId); if (shop.drag && shop.drag.id === e.pointerId) shop.drag = null; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
for (const b of document.querySelectorAll('#pad button')) {
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) {} pad.set(e.pointerId, b.dataset.a); tapped.add(b.dataset.a); b.classList.add('dn'); });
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

// ---- Hauptschleife ----
let last = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if (!paused()) { T += dt; if (scene === 'shop') updateShop(dt); else updateFlight(dt); }
  if (scene === 'shop') drawShop(); else drawFlight();
  requestAnimationFrame(frame);
}
window.addEventListener('resize', () => { if (scene === 'shop') refreshShop(); });
openShop();
requestAnimationFrame(frame);
