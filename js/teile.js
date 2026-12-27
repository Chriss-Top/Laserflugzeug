'use strict';
// ===================================================================
//  Alle Bauteile. Koordinaten: x nach vorn, y nach oben, z zur Kamera.
//  Ein Bauteil besteht aus Flächen: { p: [[x,y,z], ...], c: Farbe }
//  Farben: 0 = Laserfarbe, 1 = Zweitfarbe, 2 = Glas, oder ein fester RGB-Wert.
//  Bewegliche Teile (Propeller, Flammen, Krallen) kommen aus dyn(m, t, st).
// ===================================================================
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

const GOLD = [255, 205, 60], BONE = [255, 236, 205], STEEL = [190, 200, 225], RED = [255, 80, 85];

const face = (p, c = 0, o) => Object.assign({ p, c }, o);
const mirror = (faces) => faces.concat(faces.map(f => Object.assign({}, f, { p: f.p.map(([x, y, z]) => [x, y, -z]) })));

// Röhre aus Ringen: sec = [[x, y, ry, rz], ...]
function loft(sec, n, c, rot = 0) {
  const out = [];
  const pt = (s, i) => { const a = i / n * TAU + rot; return [s[0], s[1] + Math.sin(a) * s[2], (s[4] || 0) + Math.cos(a) * s[3]]; };
  for (let k = 0; k < sec.length - 1; k++)
    for (let i = 0; i < n; i++)
      out.push(face([pt(sec[k], i), pt(sec[k], i + 1), pt(sec[k + 1], i + 1), pt(sec[k + 1], i)], typeof c === 'function' ? c(k, i) : c));
  return out;
}
const tube = (x0, x1, y, z, r, c, n = 6) => loft([[x0, y, r, r, z], [x1, y, r, r, z]], n, c);
// flacher Flügel: Umriss [[x, z], ...] für eine Seite, dih = Anstellung nach oben
const wing = (poly, dih, y0, c) => mirror([face(poly.map(([x, z]) => [x, y0 + z * dih, z]), c)]);
const fin = (poly, z, c) => face(poly.map(([x, y]) => [x, y, z]), c);

// Maße des Rumpfs, an denen sich die anderen Teile ausrichten
function measure(sec) {
  const at = (x) => {
    for (let k = 0; k < sec.length - 1; k++) {
      const a = sec[k], b = sec[k + 1];
      if (x <= a[0] && x >= b[0]) { const t = (a[0] - x) / (a[0] - b[0]); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)]; }
    }
    return [0, 6, 6];
  };
  const L = sec[sec.length - 1];
  return {
    nose: sec[0][0], rear: L[0], ry: L[1], rr: L[2],
    top: x => { const s = at(x); return s[0] + s[1]; },
    bot: x => { const s = at(x); return s[0] - s[1]; },
    w: at(0)[2]
  };
}
const body = (id, name, price, hp, sec, n, extra, c, rot) => ({ id, name, price, hp, sec, m: measure(sec), faces: () => loft(sec, n, c === undefined ? (k => k === 1 ? 1 : 0) : c, rot).concat(extra ? extra() : []) });

const flame = (x, y, z, r, c) => ({ flame: 1, p: [[x, y, z]], r, c });
const pilot = (x, y, z, r) => ({ pilot: 1, p: [[x, y, z]], r });

function dome(m, x0, x1, h, w, c, n = 6, sink = 2) {
  const mid = (x0 + x1) / 2, y = m.top(mid) - sink, d = x0 - x1;
  return loft([[x0, y - 3, .5, .5], [x0 - d * .22, y, h * .72, w * .8], [mid, y, h, w], [x1 + d * .2, y, h * .66, w * .7], [x1, y - 2, .5, .5]], n, c);
}
function blades(x, y, z, r, n, a, c) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = a + i / n * TAU, s = Math.sin(t), k = Math.cos(t);
    out.push(face([[x, y, z], [x + 1, y + s * r - k * 3, z + k * r + s * 3], [x - 1, y + s * r + k * 3, z + k * r - s * 3]], c));
  }
  return out;
}

const CATS = [
  { k: 'body', name: 'Rumpf' }, { k: 'wing', name: 'Tragfläche' }, { k: 'tail', name: 'Leitwerk' }, { k: 'cock', name: 'Cockpit' },
  { k: 'eng', name: 'Antrieb' }, { k: 'gun', name: 'Kanone' }, { k: 'def', name: 'Schutz' }, { k: 'star', name: 'Weltraum' }
];
const MULTI = ['def', 'star'];          // hiervon darf man alles gleichzeitig anbauen
const NEEDED = ['body', 'wing', 'tail', 'cock', 'eng'];

// price: 0 = von Anfang an da, Zahl = Münzen, 'loot' = Beute von Krallenfliegern, 'gold' = Beute vom Chef
const PARTS = {
  body: [
    body('pfeil', 'Pfeil', 0, 3, [[64, 0, 1, 1], [40, 0, 9, 9], [0, 1, 13, 12], [-40, 2, 8, 8], [-60, 4, 4, 4]], 6),
    body('brummer', 'Brummer', 0, 3, [[48, 0, 6, 6], [36, 0, 16, 16], [5, 0, 20, 20], [-32, 2, 13, 13], [-54, 5, 5, 5]], 8),
    body('rakete', 'Rakete', 30, 4, [[74, 0, 1, 1], [48, 0, 12, 12], [16, 0, 13, 13], [-14, 0, 13, 13], [-44, 0, 12, 12], [-58, 0, 8, 8]], 8, null, k => k % 2),
    body('hai', 'Hai', 70, 5, [[68, -2, 2, 3], [46, 0, 12, 12], [6, 2, 18, 15], [-36, 3, 9, 7], [-64, 4, 3, 2]], 8, () => [
      fin([[-6, 16], [-26, 36], [-30, 10]], 0, 1),
      ...mirror([0, 1, 2, 3].map(i => face([[62 - i * 7, -4 - i, 4 + i * 2.2], [55 - i * 7, -5 - i, 6 + i * 2.2], [58 - i * 7, -12 - i, 5 + i * 2.2]], BONE)))
    ]),
    body('krallen', 'Krallenrumpf', 'loot', 6, [[70, -4, 2, 2], [42, 0, 15, 12], [0, 0, 18, 15], [-40, 3, 10, 9], [-62, 6, 3, 3]], 4, () =>
      mirror([30, 8, -14].map(x => face([[x + 8, 10, 7], [x - 6, 10, 8], [x - 12, 26, 12]], BONE))), k => k % 2),
    body('gold', 'Goldrumpf', 'gold', 8, [[76, 0, 1, 1], [52, 0, 12, 11], [18, 1, 18, 16], [-16, 1, 17, 15], [-46, 3, 10, 9], [-64, 5, 5, 5]], 8, null, k => k % 2 ? 0 : GOLD)
  ],
  wing: [
    { id: 'brett', name: 'Brettflügel', price: 0, om: 0, up: 0, faces: m => [...wing([[20, m.w * .7], [18, 40], [-6, 40], [-6, m.w * .7]], .06, 2, 0), ...wing([[18, 40], [15, 74], [-4, 74], [-6, 40]], .06, 2, 1)] },
    { id: 'delta', name: 'Dreiecksflügel', price: 0, om: 0, up: 0, faces: m => [...wing([[34, m.w * .6], [-4, 40], [-30, 40], [-26, m.w * .6]], .02, 0, 0), ...wing([[-4, 40], [-32, 70], [-38, 70], [-30, 40]], .02, 0, 1)] },
    { id: 'doppel', name: 'Doppeldecker', price: 35, om: .3, up: 60, faces: m => [
      ...wing([[20, m.w * .7], [18, 66], [-4, 66], [-6, m.w * .7]], .03, -4, 0), ...wing([[24, 0], [22, 70], [0, 70], [-2, 0]], .03, 28, 1),
      ...mirror([face([[14, -2, 48], [18, 29, 48], [14, 29, 48], [10, -2, 48]], 1), face([[2, -2, 48], [6, 29, 48], [2, 29, 48], [-2, -2, 48]], 1)])] },
    { id: 'schwalbe', name: 'Schwalbenflügel', price: 80, om: .5, up: 90, faces: m => [...wing([[30, m.w * .6], [16, 36], [-8, 36], [-8, m.w * .6]], .16, 0, 0), ...wing([[16, 36], [-26, 84], [-38, 86], [-8, 36]], .16, 0, 1), ...mirror([face([[-26, 13, 84], [-44, 30, 86], [-38, 13, 86]], 1)])] },
    { id: 'krallen', name: 'Krallenflügel', price: 'loot', om: .7, up: 110, faces: m => [
      ...wing([[30, m.w * .6], [22, 32], [-22, 32], [-12, m.w * .6]], .2, 0, 0), ...wing([[22, 32], [8, 62], [-34, 60], [-22, 32]], .2, 0, 1), ...wing([[8, 62], [-24, 90], [-34, 60]], .2, 0, 0),
      ...mirror([[24, 32], [10, 60]].map(([x, z]) => face([[x, z * .2, z - 4], [x, z * .2, z + 4], [x + 20, z * .2 - 3, z + 4]], BONE)))] },
    { id: 'gold', name: 'Goldschwingen', price: 'gold', om: 1, up: 150, faces: m => [0, 1, 2, 3, 4].flatMap(i =>
      wing([[28 - i * 9, m.w * .6], [20 - i * 13, 92 - i * 9], [10 - i * 13, 94 - i * 9], [16 - i * 9, m.w * .6]], .2 - i * .035, 2 - i, i % 2 ? 0 : GOLD)) }
  ],
  tail: [
    { id: 'klassik', name: 'Heckflosse', price: 0, om: 0, faces: m => [fin([[m.rear + 22, m.top(m.rear + 22) - 3], [m.rear + 4, 36], [m.rear - 8, 36], [m.rear, m.ry]], 0, 1), ...wing([[m.rear + 18, 2], [m.rear + 4, 28], [m.rear - 8, 28], [m.rear, 2]], 0, m.ry, 0)] },
    { id: 'vau', name: 'V-Flosse', price: 0, om: 0, faces: m => mirror([face([[m.rear + 22, m.ry, 2], [m.rear, m.ry + 34, 26], [m.rear - 12, m.ry + 34, 26], [m.rear, m.ry, 2]], 1)]) },
    { id: 'hoch', name: 'Hochleitwerk', price: 25, om: .3, faces: m => [fin([[m.rear + 24, m.top(m.rear + 22) - 3], [m.rear + 2, 42], [m.rear - 14, 42], [m.rear, m.ry]], 0, 0), ...wing([[m.rear + 6, 0], [m.rear - 6, 34], [m.rear - 18, 34], [m.rear - 14, 0]], 0, 42, 1)] },
    { id: 'zwilling', name: 'Zwillingsflosse', price: 60, om: .5, faces: m => [...wing([[m.rear + 22, 2], [m.rear + 6, 32], [m.rear - 10, 32], [m.rear, 2]], 0, m.ry, 0), ...mirror([face([[m.rear + 12, m.ry - 10, 30], [m.rear - 2, m.ry + 30, 34], [m.rear - 16, m.ry + 30, 34], [m.rear - 12, m.ry - 10, 30]], 1)])] },
    { id: 'krallen', name: 'Krallenschwanz', price: 'loot', om: .7, faces: m => [-1, 0, 1].flatMap(i => [
      face([[m.rear + 16, m.ry + 3, i * 3], [m.rear - 14, m.ry + 24 - Math.abs(i) * 12, i * 24 + 5], [m.rear - 14, m.ry + 24 - Math.abs(i) * 12, i * 24 - 5]], i ? 0 : 1),
      face([[m.rear - 13, m.ry + 25 - Math.abs(i) * 12, i * 24 + 5], [m.rear - 13, m.ry + 25 - Math.abs(i) * 12, i * 24 - 5], [m.rear - 32, m.ry + 12 - Math.abs(i) * 12, i * 27]], BONE)]) },
    { id: 'gold', name: 'Goldfächer', price: 'gold', om: 1, faces: m => [-2, -1, 0, 1, 2].map(i => { const a = i * .55, s = Math.sin(a), k = Math.cos(a);
      return face([[m.rear + 18, m.ry + 3, s * 3], [m.rear - 4, m.ry + k * 42, s * 42], [m.rear - 18, m.ry + k * 36, s * 36]], i % 2 ? 0 : GOLD); }) }
  ],
  cock: [
    { id: 'kugel', name: 'Glaskugel', price: 0, aim: 1, faces: m => dome(m, 34, 4, 15, 11, 2, 8), dyn: m => [pilot(20, m.top(19) + 4, 0, 8)] },
    { id: 'flitzer', name: 'Flitzerhaube', price: 0, aim: 1, faces: m => dome(m, 44, -8, 11, 9, 2, 6), dyn: m => [pilot(20, m.top(18) + 2, 0, 6.5)] },
    { id: 'doppel', name: 'Doppelsitzer', price: 30, aim: 1.6, faces: m => [...dome(m, 40, 16, 12, 9, 2), ...dome(m, 14, -12, 14, 10, 2)], dyn: m => [pilot(28, m.top(28) + 3, 0, 6.5), pilot(1, m.top(1) + 4, 0, 7)] },
    { id: 'ufo', name: 'UFO-Kuppel', price: 65, aim: 2.2, faces: m => { const y = m.top(14); return [...dome(m, 32, -4, 17, 15, 2, 8), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i / 8 * TAU, b = (i + 1) / 8 * TAU; return face([[14 + Math.cos(a) * 17, y, Math.sin(a) * 15], [14 + Math.cos(b) * 17, y, Math.sin(b) * 15], [14 + Math.cos(b) * 25, y - 3, Math.sin(b) * 22], [14 + Math.cos(a) * 25, y - 3, Math.sin(a) * 22]], i % 2); })]; }, dyn: m => [pilot(14, m.top(14) + 5, 0, 8)] },
    { id: 'krallen', name: 'Adlerauge', price: 'loot', aim: 3, faces: m => [...dome(m, 42, -2, 15, 11, 2, 4), ...mirror([face([[38, m.top(30) + 2, 6], [14, m.top(14) + 13, 10], [16, m.top(14) + 8, 11]], BONE)])], dyn: m => [pilot(18, m.top(18) + 3, 0, 7)] },
    { id: 'gold', name: 'Königskuppel', price: 'gold', aim: 4, faces: m => [...dome(m, 36, 0, 17, 13, 2, 8), ...[0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * TAU, b = (i + 1) / 6 * TAU, c = (a + b) / 2, y = m.top(18) + 13; return face([[18 + Math.cos(a) * 9, y, Math.sin(a) * 8], [18 + Math.cos(b) * 9, y, Math.sin(b) * 8], [18 + Math.cos(c) * 11, y + 11, Math.sin(c) * 10]], GOLD); })], dyn: m => [pilot(18, m.top(18) + 3, 0, 7)] }
  ],
  eng: [
    { id: 'prop', name: 'Propeller', price: 0, sp: 0, faces: m => loft([[m.nose + 6, 0, 1, 1], [m.nose - 2, 0, 6, 6], [m.nose - 8, 0, 6, 6]], 6, 1), dyn: (m, t) => blades(m.nose + 2, 0, 0, 27, 3, t * 22, 1) },
    { id: 'duese', name: 'Düse', price: 0, sp: 0, faces: m => loft([[m.rear + 6, m.ry, 8, 8], [m.rear - 6, m.ry, 10, 10], [m.rear - 14, m.ry, 7, 7]], 6, 1), dyn: m => [flame(m.rear - 14, m.ry, 0, 8)] },
    { id: 'zwei', name: 'Doppeldüse', price: 40, sp: 35, faces: () => mirror(loft([[20, -9, 5, 5, 30], [12, -9, 8, 8, 30], [-16, -9, 8, 8, 30], [-24, -9, 5, 5, 30]], 6, k => k % 2)), dyn: () => [flame(-24, -9, 30, 7), flame(-24, -9, -30, 7)] },
    { id: 'drei', name: 'Raketenantrieb', price: 90, sp: 60, faces: m => [...loft([[m.rear + 8, m.ry, 9, 9], [m.rear - 20, m.ry, 13, 13]], 8, 1), ...mirror(loft([[6, -11, 1, 1, 18], [-4, -11, 7, 7, 18], [-38, -11, 7, 7, 18], [-46, -11, 9, 9, 18]], 6, 0))], dyn: m => [flame(m.rear - 20, m.ry, 0, 12), flame(-46, -11, 18, 7), flame(-46, -11, -18, 7)] },
    { id: 'krallen', name: 'Krallenturbo', price: 'loot', sp: 80, faces: m => [...loft([[m.rear + 10, m.ry, 8, 8], [m.rear - 8, m.ry, 15, 15], [m.rear - 18, m.ry, 11, 11]], 6, 0), ...[0, 1, 2, 3, 4].map(i => { const a = i / 5 * TAU, s = Math.sin(a), k = Math.cos(a); return face([[m.rear - 8, m.ry + s * 15 - k * 4, k * 15 + s * 4], [m.rear - 8, m.ry + s * 15 + k * 4, k * 15 - s * 4], [m.rear - 32, m.ry + s * 17, k * 17]], BONE); })], dyn: m => [flame(m.rear - 18, m.ry, 0, 14, [255, 110, 200])] },
    { id: 'gold', name: 'Sternenantrieb', price: 'gold', sp: 110, faces: m => [...loft([[m.rear + 8, m.ry, 8, 8], [m.rear - 18, m.ry, 16, 16]], 8, GOLD), ...mirror(loft([[14, -8, 1, 1, 34], [4, -8, 9, 9, 34], [-26, -8, 11, 11, 34]], 6, k => k ? GOLD : 1))], dyn: m => [flame(m.rear - 18, m.ry, 0, 15, [120, 240, 255]), flame(-26, -8, 34, 10, [120, 240, 255]), flame(-26, -8, -34, 10, [120, 240, 255])] }
  ],
  gun: [
    { id: 'mini', name: 'Laserkanone', price: 0, dmg: 1, cd: .34, rays: [0], pow: 2, faces: m => [...tube(30, 6, m.bot(18) - 5, 0, 5, 1), ...tube(50, 30, m.bot(18) - 5, 0, 2, 0, 4)] },
    { id: 'doppel', name: 'Doppelkanone', price: 45, dmg: 1, cd: .32, rays: [-9, 9], pow: 3, faces: () => mirror([...tube(28, 0, -6, 46, 4.5, 1), ...tube(50, 28, -6, 46, 2, 0, 4)]) },
    { id: 'faecher', name: 'Fächerkanone', price: 95, dmg: 1, cd: .32, rays: [-.16, 0, .16], pow: 5, faces: m => { const y = m.bot(18) - 7; return [...loft([[28, y, 7, 13], [4, y, 6, 9]], 6, 1), ...[-9, 0, 9].flatMap(z => tube(48, 28, y, z, 2.4, 0, 4))]; } },
    { id: 'regenbogen', name: 'Regenbogenlaser', price: 160, dmg: 3, cd: .36, rays: [0], rainbow: 1, pow: 6, faces: m => { const y = m.bot(18) - 8; return [...loft([[34, y, 4, 4], [26, y, 9, 9], [0, y, 6, 6]], 8, k => k ? 1 : [255, 90, 200]), ...tube(56, 34, y, 0, 3.5, [120, 255, 160], 6)]; } },
    { id: 'krallen', name: 'Krallenkanone', price: 'loot', dmg: 2, cd: .3, rays: [-10, 10], pow: 7, faces: () => mirror([...tube(30, -2, -6, 40, 6, 0), face([[30, -1, 37], [30, -1, 43], [54, -8, 40]], BONE), face([[30, -11, 37], [30, -11, 43], [54, -8, 40]], BONE)]) },
    { id: 'gold', name: 'Goldkanone', price: 'gold', dmg: 3, cd: .28, rays: [-.13, 0, .13], pow: 8, faces: m => { const y = m.bot(18) - 7; return [...tube(34, 0, y, 0, 8, GOLD, 8), ...tube(60, 34, y, 0, 4, 1), ...mirror([...tube(26, -4, -6, 48, 5, GOLD), ...tube(50, 26, -6, 48, 2.5, 1, 4)])]; } },
    { id: 'ball', name: 'Ballkanone', price: 'gold', ball: 1, dmg: 3, cd: .6, rays: [0], pow: 9, faces: m => { const y = m.bot(18) - 9; return [...loft([[36, y, 11, 11], [28, y, 8, 8], [2, y, 9, 9], [-4, y, 5, 5]], 8, k => k ? 1 : GOLD), ...loft([[52, y, 1, 1], [47, y, 7, 7], [40, y, 9, 9], [33, y, 7, 7]], 8, [200, 90, 255])]; } },
    { id: 'wunsch', name: 'Wunschball', price: 'gold', ball: 1, wish: 1, dmg: 3, cd: .6, rays: [0], pow: 9, faces: m => { const y = m.bot(18) - 9; return [...loft([[34, y, 10, 10], [26, y, 8, 8], [2, y, 9, 9], [-4, y, 5, 5]], 8, k => k ? 1 : GOLD), ...loft([[54, y, 1, 1], [49, y, 8, 8], [42, y, 10, 10], [34, y, 7, 7]], 8, RED).map(f => Object.assign(f, { c: f.p.reduce((a, v) => a + v[1] - y, 0) > 0 ? [240, 56, 63] : [255, 250, 242] })), ...mirror([face([[44, y + 4, 10], [36, y + 16, 26], [32, y + 6, 24], [38, y, 10]], BONE)])]; } },
    { id: 'riese', name: 'Riesenlaserkanone', price: 1000, mega: 1, dmg: 999, cd: .75, rays: [0], pow: 8, faces: m => { const y = m.bot(18) - 14; return [...loft([[40, y, 15, 15], [30, y, 11, 11], [-10, y, 14, 14], [-30, y, 8, 8]], 8, k => k % 2 ? 1 : GOLD), ...tube(66, 40, y, 0, 11, 0, 8), ...tube(74, 66, y, 0, 14, GOLD, 8), ...mirror([face([[24, y + 4, 12], [-4, y + 22, 24], [-22, y + 4, 12]], RED)])]; } }
  ],
  // Schutz: hier darf man alles gleichzeitig anbauen
  def: [
    { id: 'schild', name: 'Schutzschild', price: 25, faces: m => [0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * TAU, b = (i + 1) / 6 * TAU, r = m.w + 8, q = m.w + 13; return face([[-24, Math.sin(a) * r, Math.cos(a) * r], [-24, Math.sin(b) * r, Math.cos(b) * r], [-30, Math.sin(b) * q, Math.cos(b) * q], [-30, Math.sin(a) * q, Math.cos(a) * q]], [110, 225, 255]); }) },
    { id: 'magnet', name: 'Münzmagnet', price: 40, faces: m => { const y = m.bot(-10) - 3; return [face([[-2, y, 0], [-24, y, 0], [-24, y - 7, 0], [-2, y - 7, 0]], RED), face([[-2, y - 7, 0], [-9, y - 7, 0], [-9, y - 20, 0], [-2, y - 20, 0]], RED), face([[-17, y - 7, 0], [-24, y - 7, 0], [-24, y - 20, 0], [-17, y - 20, 0]], RED), face([[-2, y - 20, 0], [-9, y - 20, 0], [-9, y - 26, 0], [-2, y - 26, 0]], BONE), face([[-17, y - 20, 0], [-24, y - 20, 0], [-24, y - 26, 0], [-17, y - 26, 0]], BONE)]; } },
    { id: 'heck', name: 'Heckkanone', price: 60, faces: m => { const y = m.top(-26) + 4; return [...tube(-16, -34, y, 0, 5, 1), ...tube(-34, -54, y, 0, 2, 0, 4)]; } },
    { id: 'raketen', name: 'Suchraketen', price: 100, faces: () => mirror([...loft([[14, -13, .5, .5, 58], [6, -13, 4, 4, 58], [-16, -13, 4, 4, 58]], 6, k => k ? BONE : RED), face([[-10, -13, 58], [-22, -5, 58], [-18, -13, 58]], RED)]) },
    { id: 'drohne', name: 'Helferdrohne', price: 130, faces: m => { const y = m.top(-14) + 30; return [...loft([[4, y, 1, 1], [-6, y, 8, 11], [-18, y, 8, 11], [-28, y, 1, 1]], 6, 1), ...mirror([face([[-4, y, 10], [-12, y + 3, 26], [-20, y, 10]], 0)])]; } }
  ],
  // Weltraum: jedes Teil gibt es nur auf seinem Planeten
  star: [
    { id: 'zoom', name: 'Vergrößerungsknopf', from: 'Riesenplanet', price: 'star', tip: 'Drück auf Groß!', faces: m => mirror([...loft([[-14, 0, 9, 3, m.w + 3], [-32, 0, 9, 3, m.w + 3]], 4, STEEL, Math.PI / 4), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i / 8 * TAU, b = (i + 1) / 8 * TAU, z = m.w + 6; return face([[-23, 0, z + 5], [-23 + Math.cos(a) * 9, Math.sin(a) * 9, z], [-23 + Math.cos(b) * 9, Math.sin(b) * 9, z]], RED); })]) },
    { id: 'frost', name: 'Froststrahler', from: 'Eisplanet', price: 'star', tip: 'Deine Laser frieren Krallenflieger ein.', faces: () => mirror([...loft([[62, 1, .5, .5, 32], [36, 1, 5, 5, 32], [10, 1, 3, 3, 32]], 4, [170, 235, 255]), ...loft([[44, 8, .5, .5, 38], [30, 4, 3, 3, 36], [16, 1, 2, 2, 34]], 4, [235, 250, 255])]) },
    { id: 'feuer', name: 'Feuerschweif', from: 'Feuerplanet', price: 'star', tip: 'Hinter dir brennt jetzt eine Feuerspur.', faces: m => mirror(loft([[-24, -4, 4, 4, 15], [-48, -4, 5, 5, 17], [-66, -4, 8, 8, 19]], 6, k => k ? [255, 200, 70] : [255, 90, 50])), dyn: () => [flame(-66, -4, 19, 8, [255, 140, 40]), flame(-66, -4, -19, 8, [255, 140, 40])] },
    { id: 'regenbogen', name: 'Regenbogenspur', from: 'Bonbonplanet', price: 'star', tip: 'Du malst jetzt einen Regenbogen in den Himmel.', faces: m => [[255, 90, 90], [255, 170, 60], [255, 235, 90], [100, 240, 130], [90, 190, 255], [200, 120, 255]].flatMap((c, i) => mirror([face([[-30, m.ry + 9 - i * 4, 9], [-58, m.ry + 14 - i * 4, 24], [-58, m.ry + 10 - i * 4, 24], [-30, m.ry + 5 - i * 4, 9]], c)])) },
    { id: 'ringe', name: 'Laserringe', from: 'Ringplanet', price: 'star', tip: 'Drei Laserringe beschützen dich.', faces: m => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => { const a = i / 10 * TAU, b = (i + 1) / 10 * TAU, q = m.w + 9, w = m.w + 14; return face([[2, Math.sin(a) * q, Math.cos(a) * q], [2, Math.sin(b) * q, Math.cos(b) * q], [-4, Math.sin(b) * w, Math.cos(b) * w], [-4, Math.sin(a) * w, Math.cos(a) * w]], i % 2 ? [255, 120, 210] : [255, 225, 90]); }) },
    { id: 'disco', name: 'Discokugel', from: 'Discoplanet', price: 'star', tip: 'Jetzt müssen die Krallenflieger tanzen.', faces: m => { const y = m.bot(-36) - 17, R = 12, ring = [-90, -50, -16, 16, 50, 90].map(d => d / 180 * Math.PI), at = (e, i) => [-38 + Math.cos(e) * Math.cos(i / 8 * TAU) * R, y + Math.sin(e) * R, Math.cos(e) * Math.sin(i / 8 * TAU) * R]; const out = [face([[-39, y + R, 0], [-37, y + R, 0], [-37, y + R + 8, 0], [-39, y + R + 8, 0]], STEEL)]; for (let k = 0; k < 5; k++) for (let i = 0; i < 8; i++) out.push(face([at(ring[k], i), at(ring[k], i + 1), at(ring[k + 1], i + 1), at(ring[k + 1], i)], (i + k) % 3 ? [225, 232, 255] : [255, 130, 220])); return out; } }
  ]
};
for (const k in PARTS) for (const p of PARTS[k]) { p.cat = k; p.key = k + '.' + p.id; }
const PART = {};
for (const k in PARTS) for (const p of PARTS[k]) PART[p.key] = p;

// Bauplan -> zeichenbares Modell
const DEFAULT_M = PARTS.body[0].m;
function planeModel(build) {
  const b = build.body && PART['body.' + build.body];
  const m = b ? b.m : DEFAULT_M, parts = [];
  const put = (p) => parts.push({ key: p.key, faces: p.faces(m), dyn: p.dyn && ((t, st) => p.dyn(m, t, st)) });
  for (const c of CATS) {
    if (MULTI.includes(c.k)) for (const id of build[c.k]) put(PART[c.k + '.' + id]);
    else if (build[c.k]) put(PART[c.k + '.' + build[c.k]]);
  }
  return { parts };
}
function planeStats(build) {
  const g = (k) => build[k] ? PART[k + '.' + build[k]] : {};
  const has = (id) => build.def.includes(id), star = (id) => build.star.includes(id);
  return {
    hp: g('body').hp || 0, speed: 205 + (g('eng').sp || 0), climb: 250 + (g('wing').up || 0),
    omega: 2.5 + (g('wing').om || 0) * .8 + (g('tail').om || 0) * .8, aim: g('cock').aim || 1, gun: g('gun').id ? g('gun') : null,
    shield: has('schild'), magnet: has('magnet'), rear: has('heck'), rockets: has('raketen'), drone: has('drohne'),
    big: star('zoom'), frost: star('frost'), fire: star('feuer'), rainbow: star('regenbogen'), rings: star('ringe'), disco: star('disco')
  };
}

// ===================================================================
//  Krallenflieger
// ===================================================================
// Ein Fuß mit drei Krallen; open 0 = zu, 1 = weit offen
function foot(x, y, z, L, open) {
  const w = L * .13, out = [];
  for (const [d, dz] of [[1, -1], [1, 1], [-1, 0]]) {
    const mx = x + d * L * (.28 + .42 * open), tx = x + d * L * (.02 + .62 * open), mz = z + dz * L * .3;
    out.push(face([[x, y, z - w], [x, y, z + w], [mx, y - L * .45, mz + w], [mx, y - L * .45, mz - w]], BONE));
    out.push(face([[mx, y - L * .45, mz - w], [mx, y - L * .45, mz + w], [tx, y - L * (1 - open * .15), mz]], BONE));
  }
  return out;
}
const leg = (x, y, z, h) => face([[x - 3, y, z], [x + 3, y, z], [x + 5, y - h, z], [x + 1, y - h, z]], STEEL);
const eye = (x, y, z, r) => ({ eye: 1, p: [[x, y, z]], r });

function foe(sec, n, wings, o) {
  const faces = [...loft(sec, n, k => k % 2), ...wings, ...(o.extra || [])];
  return { parts: [{ key: 'foe', faces, dyn: (t, st) => {
    const op = st && st.open || 0, out = [];
    for (const s of [1, -1]) {
      out.push(leg(o.fx, o.fy, s * o.fz, o.h));
      out.push(...foot(o.fx + 3 + op * 8, o.fy - o.h, s * o.fz, o.claw, op));
      out.push(eye(o.ex, o.ey, s * o.ez, o.er));
    }
    for (const f of o.fl || []) out.push(flame(f[0], f[1], f[2], f[3], [255, 150, 60]));
    return out;
  } }] };
}
const batWing = (x, w, l, dih, sweep) => [
  ...wing([[x + 14, w], [x + 10 - sweep * .3, l * .5], [x - 24 - sweep * .3, l * .5], [x - 14, w]], dih, 2, 0),
  ...wing([[x + 10 - sweep * .3, l * .5], [x - sweep, l], [x - 24 - sweep * .3, l * .5]], dih, 2, 1)];
const FOES = {
  spatz: { name: 'Krallenspatz', hp: 2, speed: 150, r: 42, sc: .85, coins: 3, loot: ['tail.krallen', 'cock.krallen'],
    pal: [[255, 84, 92], [255, 160, 80], [255, 220, 120]],
    model: foe([[44, -3, 1, 1], [28, 0, 13, 13], [0, 0, 16, 15], [-34, 4, 4, 4]], 6, [...batWing(4, 10, 62, .15, 16), fin([[-20, 8], [-40, 28], [-34, 4]], 0, 1)], { fx: 10, fy: -12, fz: 9, h: 9, claw: 24, ex: 30, ey: 7, ez: 9, er: 7 }) },
  falke: { name: 'Krallenfalke', hp: 3, speed: 205, r: 46, sc: .92, coins: 4, loot: ['wing.krallen', 'eng.krallen'],
    pal: [[255, 120, 60], [255, 210, 70], [255, 240, 160]],
    model: foe([[62, -4, 1, 1], [36, 0, 10, 10], [0, 0, 13, 12], [-46, 3, 6, 6]], 6, [...batWing(4, 9, 84, .1, 48), ...mirror([face([[-30, 4, 4], [-54, 24, 20], [-46, 4, 5]], 1)])], { fx: 14, fy: -9, fz: 8, h: 10, claw: 26, ex: 38, ey: 6, ez: 7, er: 6, fl: [[-46, 3, 0, 7]] }) },
  geier: { name: 'Krallengeier', hp: 5, speed: 170, r: 54, sc: 1.05, coins: 5, loot: ['gun.krallen', 'wing.krallen'],
    pal: [[200, 110, 255], [255, 110, 170], [255, 200, 240]],
    model: foe([[56, 8, 1, 1], [40, 12, 9, 9], [22, 4, 8, 8], [0, 0, 18, 16], [-44, 4, 5, 5]], 6, [...batWing(0, 12, 96, .24, 26), ...[-1, 0, 1].map(i => face([[-34, 5, i * 3], [-66, 10, i * 18 + 6], [-66, 10, i * 18 - 6]], 1))], { fx: 4, fy: -14, fz: 11, h: 14, claw: 32, ex: 42, ey: 17, ez: 7, er: 6.5 }) },
  brummer: { name: 'Krallenbrummer', hp: 8, speed: 115, r: 66, sc: 1.25, coins: 8, loot: ['body.krallen', 'gun.krallen'],
    pal: [[255, 70, 120], [130, 90, 255], [255, 200, 220]],
    model: foe([[50, -4, 5, 5], [38, 0, 20, 20], [4, 0, 27, 26], [-34, 4, 16, 16], [-56, 8, 6, 6]], 8, [...batWing(6, 20, 88, .08, 8), fin([[-34, 18], [-62, 44], [-56, 8]], 0, 1)], { fx: 10, fy: -22, fz: 16, h: 10, claw: 36, ex: 38, ey: 11, ez: 14, er: 9, fl: [[-10, -10, 50, 8], [-10, -10, -50, 8]] }) },
  chef: { name: 'Chefflieger', hp: 6, speed: 140, r: 100, sc: 1.9, boss: 1, coins: 20,
    pal: [[255, 60, 70], [255, 205, 60], [255, 240, 160]],
    model: foe([[62, -6, 4, 4], [44, 0, 19, 18], [6, 2, 25, 23], [-36, 5, 14, 13], [-60, 8, 6, 6]], 8, [...batWing(6, 18, 110, .18, 34), ...batWing(-30, 10, 52, .3, 24), fin([[-26, 18], [-70, 54], [-60, 8]], 0, 1),
      ...mirror([0, 1, 2, 3].map(i => face([[60 - i * 7, -8, 5 + i * 3.4], [53 - i * 7, -8, 8 + i * 3.4], [57 - i * 7, -19, 7 + i * 3.4]], BONE)))], { fx: 12, fy: -20, fz: 17, h: 12, claw: 46, ex: 44, ey: 11, ez: 13, er: 9.5, fl: [[-60, 8, 0, 13], [-14, -4, 60, 9], [-14, -4, -60, 9]] }) }
};
// König Kralle: der Chef mit Krone
FOES.koenig = Object.assign({}, FOES.chef, { name: 'König Kralle', hp: 14, bombs: 2, speed: 160, r: 125, sc: 2.5, king: 1, coins: 60, pal: [[150, 80, 255], GOLD, [255, 240, 160]],
  model: { parts: [...FOES.chef.model.parts, { key: 'krone', faces: [0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * TAU, b = (i + 1) / 6 * TAU, c = (a + b) / 2; return face([[14 + Math.cos(a) * 15, 24, Math.sin(a) * 14], [14 + Math.cos(b) * 15, 24, Math.sin(b) * 14], [14 + Math.cos(b) * 16, 34, Math.sin(b) * 15], [14 + Math.cos(c) * 20, 50, Math.sin(c) * 18], [14 + Math.cos(a) * 16, 34, Math.sin(a) * 15]], GOLD); }) }] } });

// Riesenchef: noch größer als der König, mit Hörnern und drei Kugeln auf einmal
FOES.riese = Object.assign({}, FOES.chef, { name: 'Riesenchef', hp: 45, bombs: 3, speed: 135, r: 165, sc: 3.3, giant: 1, coins: 60, pal: [[90, 255, 140], [255, 80, 60], [255, 235, 120]],
  model: { parts: [...FOES.chef.model.parts, { key: 'horn', faces: mirror([...loft([[30, 12, 6, 6, 14], [36, 32, 5, 5, 24], [52, 48, .5, .5, 24]], 5, BONE), face([[-6, 22, 5], [-14, 48, 9], [-22, 20, 5]], 1), face([[-26, 19, 4], [-36, 40, 7], [-42, 15, 4]], 1)]) }] } });
// Angreifer im Blitzangriff und im Feuerschwall
FOES.blitz = { name: 'Blitzkralle', hp: 4, speed: 285, r: 46, sc: .9, coins: 3, loot: ['eng.krallen', 'tail.krallen'], wave: 1,
  pal: [[255, 236, 80], [90, 200, 255], [255, 255, 210]],
  model: foe([[70, -3, 1, 1], [34, 0, 9, 9], [-6, 0, 11, 10], [-48, 3, 4, 4]], 6, [...batWing(0, 8, 70, .12, 66), fin([[-18, 8], [-56, 36], [-44, 3]], 1, 1)], { fx: 14, fy: -8, fz: 7, h: 9, claw: 24, ex: 38, ey: 5, ez: 7, er: 6 }) };
FOES.feuer = { name: 'Feuerkralle', hp: 4, speed: 165, r: 46, sc: .92, coins: 3, loot: ['wing.krallen', 'cock.krallen'], wave: 1,
  pal: [[255, 110, 40], [255, 50, 60], [255, 230, 110]],
  model: foe([[48, -3, 1, 1], [28, 0, 13, 12], [0, 1, 17, 15], [-36, 4, 6, 6]], 6, [...batWing(2, 11, 74, .22, 24), fin([[6, 14], [-14, 40], [-20, 12]], 1, 1), fin([[-20, 10], [-44, 34], [-36, 5]], 1, 1)], { fx: 10, fy: -12, fz: 9, h: 9, claw: 25, ex: 31, ey: 7, ez: 9, er: 7 }) };

// Laserfarben zum Aussuchen: [Hauptfarbe, Zweitfarbe, Glas]
const PAINTS = [
  { name: 'Türkis', p: [[60, 235, 255], [255, 95, 190], [190, 250, 255]] },
  { name: 'Grün', p: [[95, 255, 120], [255, 230, 70], [215, 255, 220]] },
  { name: 'Rosa', p: [[255, 110, 200], [130, 220, 255], [255, 220, 245]] },
  { name: 'Orange', p: [[255, 165, 55], [90, 240, 230], [255, 235, 200]] },
  { name: 'Lila', p: [[180, 125, 255], [120, 255, 190], [235, 220, 255]] },
  { name: 'Regenbogen', p: [[255, 120, 200], [120, 220, 255], [230, 240, 255]], rainbow: true }
];
