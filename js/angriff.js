'use strict';
// ===================================================================
//  Große Angriffe auf dem Weg zu König Kralle: Blitzangriff und
//  Feuerschwall (viele Gegner auf einmal), danach der Riesenchef
// ===================================================================
const WAVES = [               // at = nach so vielen Krallenfliegern, atk = so viele greifen gleichzeitig an, die anderen kreisen
  { name: 'Blitzangriff', at: 5, foe: 'blitz', n: 5, atk: 1, coins: 30 },
  { name: 'Feuerschwall', at: 10, foe: 'feuer', n: 8, atk: 1, coins: 50 }
];
const waveFoes = () => F.foes.filter(e => e.wave);

function startWave() {
  const w = WAVES[save.wave], n = save.waveLeft || w.n; F.wave = { w, spit: 3 };      // schon besiegte kommen nach einer Pause nicht wieder
  for (let i = 0; i < n; i++) {
    const e = spawnFoe(w.foe), side = w.foe === 'blitz' && i % 2 ? -1 : 1, { vw } = view();
    e.wave = 1; e.slot = i / n * TAU;
    e.x = F.cam.x + vw / 2 + side * (vw / 2 + 140 + Math.floor(i / 2) * 90); e.yaw = side > 0 ? Math.PI : 0;
    e.y = clamp(F.p.y - 220 + (i % 4) * 110, SPACE_Y + 250, groundY(e.x) - 130);
  }
  banner(w.name + '! ' + (n > 1 ? n + ' Gegner!' : 'Noch einer!'), 3); say('Achtung, ' + w.name + '! ' + (n > 1 ? n + ' Gegner auf einmal!' : 'Nur noch einer!')); sfx.boss(); hud();
}
function updateWaves(dt, boss, calm) {
  if (F.over) return;
  if (F.wave) {
    const left = waveFoes(), w = F.wave.w;
    if (!left.length) {                                 // geschafft: Münzen und ein Herz
      F.wave = null; save.wave++; save.waveLeft = 0; F.spawn = 6; F.kingT = 6;
      gain(w.coins, F.p.x, F.p.y - 60); F.items.push({ heart: 1, x: F.p.x, y: F.p.y - 90, vy: -80, t: 0 });
      banner(w.name + ' geschafft!', 2.8); say(w.name + ' geschafft! Super!'); sfx.win(); store(); hud();
      return;
    }
    save.waveLeft = left.filter(e => !e.fall).length;
    let n = w.atk * F.ps.length;
    for (const e of left) e.attack = !e.fall && e.flee <= 0 && n-- > 0;
    if (w.foe === 'feuer' && (F.wave.spit -= dt) < 0) {   // ab und zu spuckt einer eine Feuerkugel
      F.wave.spit = 2.6; const c = left.filter(e => !e.fall && !(e.ice > 0) && !(e.dance > 0)), e = c[Math.floor(Math.random() * c.length)];
      if (e) throwBomb(e, 1);
    }
    return;
  }
  const r = F.foes.find(e => e.d.giant && !e.fall); if (r) save.riese = 1 + r.hp;       // der Riesenchef bleibt angeschlagen
  if (boss || calm || F.t < 6) return;
  if (save.wave < WAVES.length && save.kills >= WAVES[save.wave].at) return startWave();
  if (save.riese && (F.riT -= dt) < 0) { F.riT = 20; const e = spawnFoe('riese'); if (save.riese > 1) e.hp = clamp(save.riese - 1, 5, e.max); banner('Der Riesenchef kommt!', 3); say('Achtung! Der Riesenchef kommt! Er ist noch stärker als der König.'); sfx.boss(); }
}
// Wer nicht dran ist, kreist in sicherem Abstand um das Flugzeug
function waitPoint(e, p) {
  const a = e.slot + T * .5;
  return { x: p.x + Math.cos(a) * 470, y: p.y - 150 + Math.sin(a) * 210, size: 1, roll: 0, inv: 1, hp: 1 };
}
// Kugeln eines Gegners, bei mehreren als Fächer
function throwBomb(e, n) {
  const a = F.turret ? F.p : closest(e), w = Math.atan2(a.y - e.y, a.x - e.x);
  for (let i = 0; i < n; i++) { const q = w + (i - (n - 1) / 2) * .34; F.bombs.push({ x: e.x + facing(e) * 60 * e.d.sc, y: e.y, vx: Math.cos(q) * 190, vy: Math.sin(q) * 190, t: 6, fire: e.type === 'feuer' || e.d.fire, col: e.d.orb }); }
  sfx.bomb();
}
function drawFireBall(b) {
  glowDot(b.x, b.y, 50, [255, 120, 40]);
  for (let i = 0; i < 3; i++) { ctx.fillStyle = ['#ff5a2a', '#ff9a30', '#ffe27a'][i]; ctx.beginPath(); ctx.arc(b.x + Math.sin(T * 20 + i) * 3, b.y + Math.cos(T * 17 + i) * 3, 20 - i * 6, 0, TAU); ctx.fill(); }
}
// Blitze und Flammen an den Angreifern
function drawAura(e) {
  if (e.fall || e.ice > 0) return;
  if (e.type === 'blitz') {
    ctx.strokeStyle = '#fff27a'; ctx.lineWidth = 3.5; ctx.lineJoin = 'round';
    for (let k = 0; k < 2; k++) { const s = Math.floor(T * 14) + k * 7 + e.slot * 9; ctx.beginPath(); for (let i = 0; i < 5; i++) ctx.lineTo(e.x - facing(e) * (38 + i * 22), e.y + (hash(s + i * 3) - .5) * 46); ctx.stroke(); }
  } else if (e.type === 'feuer') for (let i = 0; i < 4; i++) {
    const t = (T * 2.4 + i / 4 + e.slot) % 1; ctx.fillStyle = rgb(t < .4 ? [255, 226, 110] : t < .7 ? [255, 140, 40] : [225, 60, 50], (1 - t) * .8);
    ctx.beginPath(); ctx.arc(e.x - facing(e) * (24 + t * 70), e.y - t * 26 + Math.sin(i * 5 + T * 6) * 8, 17 * (1 - t) + 4, 0, TAU); ctx.fill();
  }
}
