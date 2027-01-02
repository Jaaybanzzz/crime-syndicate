// One block: yours, or a rival's when you visit. Stand-in shapes until the real pictures exist.
import { iso, tile, quad, fill, path, box, outline, inside, plate } from './stage.js?v=1798904575';
import { SIZE, JUNK, MOST, LOT, LOTS, land, junkLeft, fits, offers, PAIRS, touching, seeded } from './layout.js?v=1798904575';
import { BUILDINGS } from '../game/rules.js?v=1798904575';
import { icon } from '../game/icons.js?v=1798904575';
import { shadow, footing, weeds, wet, splashes, weather, createAir } from './air.js?v=1798904575';

const SIDES = {   // left side, right side, roof, sign
  trap: ['#5b3a35', '#7a4d42', '#3d2d2e', '#ff5b4d'],
  grow: ['#34503f', '#456b50', '#26392f', '#6fe08a'],
  front: ['#2f4a63', '#3e6385', '#24374a', '#53c7ff'],
  stash: ['#4b4a55', '#62616e', '#34343d', '#e8b64a'],
  workshop: ['#4a4038', '#62554a', '#332d28', '#ff9a3d'],
  deli: ['#5a3c2c', '#77523c', '#3a2a22', '#ffd24a'],
  lookout: ['#3c4247', '#525a61', '#2a2f33', '#9fe3ff'],
  barber: ['#4a3550', '#64486b', '#32253a', '#ff6fa0'],
  clinic: ['#5b6a6a', '#788b8b', '#3d4848', '#4dffb0'],
  garage: ['#3f4652', '#56606f', '#2b3039', '#ff7a4a'],
  club: ['#33264f', '#473569', '#231a37', '#c46bff'],
  motel: ['#5a2c3a', '#7a3d50', '#3a1c26', '#ff4f86'],
};
const shape = Object.fromEntries(Object.keys(SIDES).map((id) => [id, new Path2D(icon(id).match(/ d="([^"]+)"/)[1])]));
// Real pictures, made by art/*.py at 4 times map size: how high each one stands at the back of its plot, level 1 first.
// A building without a picture is a plain box. Each picture loads the first time it is needed.
const PICTURES = {
  trap: [28, 28, 28, 28, 28, 28, 44, 44, 64, 55],
  front: [20, 20, 20, 20, 20, 20, 38, 38, 46, 46],
  grow: [22, 22, 21, 36, 36, 36, 32, 39, 37, 37],
  stash: [7, 10, 28, 28, 35, 39, 50, 50, 56, 49],
  workshop: [23, 23, 23, 25, 25, 41, 43, 43, 43, 43],
  deli: [14, 16, 17, 30, 30, 46, 38, 38, 54, 54],
  lookout: [11, 14, 17, 21, 25, 28, 32, 37, 41, 44],
  barber: [14, 16, 17, 20, 20, 36, 38, 38, 48, 48],
  clinic: [14, 16, 17, 20, 20, 36, 38, 38, 54, 54],
  garage: [14, 16, 17, 20, 20, 36, 38, 38, 38, 38],
  club: [14, 16, 17, 20, 20, 36, 38, 38, 54, 54],
  motel: [14, 15, 15, 28, 28, 28, 28, 28, 42, 42],
}, loaded = {};
function picture({ id, l }) {
  if (!PICTURES[id]?.[l - 1]) return null;
  return load(`${id}-${l}`);
}
export function load(name) {
  const p = loaded[name] ??= Object.assign(new Image(), { src: new URL(`art/${name}.webp`, import.meta.url) });
  return p.naturalWidth ? p : null;
}
// Lamps, cars, junk, fence, street and crew have pictures too (art/street.py, road.py, crew.py). They stand in the middle of the picture, 16 above its bottom edge.
// With PHOTOS off, or until a picture is there, the plain drawing is used.
const PHOTOS = true;
const CARS = { grey: '#8b8f99', red: '#6d2f2a', blue: '#2e4a6b', sand: '#c7b98e', cop: '#d6d9e0', black: '#15161a', gold: '#c9952f', purple: '#7a2aa0' };
function photo(c, name, [x, y], flip = false) {
  const p = PHOTOS && load(name);
  if (p && flip) { c.save(); c.translate(x, 0); c.scale(-1, 1); photo(c, name, [0, y]); c.restore(); return true; }
  if (p) c.drawImage(p, x - p.naturalWidth / 8, y + 16 - p.naturalHeight / 4, p.naturalWidth / 4, p.naturalHeight / 4);
  return !!p;
}
// A picture's own shape, a little fatter, in one colour: drawn behind the picture it is an outline. Made once per picture and colour.
const halos = {};
export function halo(p, colour, scale = 4, r = 2.5) {
  const key = p.src + colour;
  if (halos[key]) return halos[key];
  const w = p.naturalWidth / scale * 2, h = p.naturalHeight / scale * 2, pad = 8, cv = Object.assign(document.createElement('canvas'), { width: w + pad * 2, height: h + pad * 2 }), g = cv.getContext('2d');
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; g.drawImage(p, pad + Math.cos(a) * r * 2, pad + Math.sin(a) * r * 2, w, h); }
  g.globalCompositeOperation = 'source-in'; g.fillStyle = colour; g.fillRect(0, 0, cv.width, cv.height);
  return halos[key] = cv;
}
// x and y: the point in the middle of the picture, 16 above its bottom edge
export function outlined(c, p, colour, [x, y], t, scale = 4) {
  const cv = halo(p, colour, scale), w = cv.width / 2, h = cv.height / 2;
  c.save(); c.globalAlpha = 0.85 + 0.15 * Math.sin(t * 4); c.drawImage(cv, x - w / 2, y + 16 - h + 4, w, h); c.restore();
}
// A city block (art/city.py, 3 times map size) has a second picture with only its signs and lights. They are painted in the colour
// of whoever holds the block, and a thin veil goes over the rest. Made once for each picture and colour.
const bright = (hex) => '#' + [1, 3, 5].map((i) => Math.round(255 - (255 - parseInt(hex.slice(i, i + 2), 16)) * 0.8).toString(16).padStart(2, '0')).join('');
const painted = {};
export function paint(name, colour, veil) {
  const key = name + colour + veil;
  if (painted[key]) return painted[key];
  const p = PHOTOS && load(name), signs = PHOTOS && load(`${name}-glow`);
  if (!p || !signs) return null;
  const [a, b] = [0, 1].map(() => Object.assign(document.createElement('canvas'), { width: p.naturalWidth, height: p.naturalHeight })), g = a.getContext('2d'), s = b.getContext('2d');
  s.drawImage(signs, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = bright(colour); s.fillRect(0, 0, b.width, b.height);
  g.drawImage(p, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = veil; g.fillRect(0, 0, a.width, a.height);
  g.globalAlpha = veil === NIGHT ? 0.5 : veil === DEEP ? 0.35 : 1; g.drawImage(b, 0, 0);
  return painted[key] = a;
}
const NIGHT = '#0e1014a0', DEEP = '#090a0ecc';   // the blocks around the lot, and those on the near side of the street
const AROUND = ['N1', 'O3', 'N2', 'E2', 'O1', 'N3', 'C2', 'E1', 'D3'], NEON = ['#b5487d', '#3f7fb5', '#c78a4a', '#3d8f8a'];
export const CHOSEN = '#fffdf2', GOOD = '#6fe08a', BAD = '#ff5b4d';
const still = matchMedia('(prefers-reduced-motion: reduce)');
const ready = (...names) => PHOTOS && names.map(load).every(Boolean);
const DARK = ['#1b1e26', '#20242d', '#171a21'];
const tall = (id, l) => PICTURES[id]?.[l - 1] ?? 22 + l * 2;
const lotOf = (on) => (typeof on === 'string' && on.startsWith('lot-') ? on.slice(4) : null);   // 'lot-w' and 'lot-h' are the lots for sale
const middle = (x, y, s) => x + y + s;   // twice the distance of the middle point; larger is further back

export function createBlock({ lvl, layout, state = () => ({}), onPick, readOnly = false }) {
  let ghost = null, hold = null, party = 0, marked = null, chosen = null, tags = [];
  const walkers = [], puffs = [], air = createAir(), fired = {};
  let car = null, nextCar = 2, soil = null, john = null, nextJohn = 5;
  const sites = () => Object.entries(layout().at).map(([id, [x, y]]) => ({ id, x, y, s: SIZE[id], l: lvl()[id] })).filter((b) => b.id !== ghost?.id);
  const size = () => land(lvl().trap, layout().lots);
  const far = () => Math.max(22, size().w + 6, size().h + 6);   // where a street ends in the dark
  const lamps = () => Array.from({ length: Math.ceil(far() / 5) }, (_, i) => 1 + i * 5);
  const street = () => state().street ?? { lights: 0, walls: 0, corners: 0 };   // levels, 0 to 5
  const rich = () => lvl().trap + street().lights + street().walls + street().corners;   // 1 to 25: better cars come by, and stay
  const offered = () => (readOnly || ghost || !state().lot ? [] : ['w', 'h'].filter((side) => layout().lots[side] < LOTS));
  const post = (side, z) => { const l = size(); return side === 'w' ? iso(l.w + 1.3, -0.35, z) : iso(-0.35, l.h + 1.3, z); };
  const plots = () => (readOnly || ghost ? [] : Object.entries(offers(layout(), lvl().trap)).map(([id, [x, y]]) => ({ id, x, y, s: SIZE[id] })));

  const walkable = (x, y) => {
    const l = size();
    if (x < -1 || y < -1 || x >= l.w || y >= l.h) return false;
    return !sites().some((b) => x >= b.x && y >= b.y && x < b.x + b.s && y < b.y + b.s) && !junkLeft(layout(), lvl().trap).some((j) => j.x === x && j.y === y);
  };
  function walk(dt) {
    const want = Math.min(7, 1 + Math.ceil((state().crew ?? lvl().trap * 2) / 4));
    while (walkers.length < want) walkers.push({ x: -1, y: Math.floor(Math.random() * size().h), tx: -1, ty: 0, skin: Math.random(), step: Math.random() * 9 });
    walkers.length = Math.max(1, want);
    for (const p of walkers) {
      if (!walkable(Math.round(p.x), Math.round(p.y))) { p.x = p.tx = -1; p.y = p.ty = Math.floor(Math.random() * size().h); }
      if (party > 0) continue;
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), go = dt * 0.5;
      p.step += dt * 7;
      if (d > go) p.row = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 1) : dy > 0 ? 2 : 3;   // which way the picture looks
      if (d > go && walkable(p.tx, p.ty)) { p.x += dx / d * go; p.y += dy / d * go; continue; }
      if (d <= go) { p.x = p.tx; p.y = p.ty; } else { p.x = Math.round(p.x); p.y = Math.round(p.y); }
      const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => walkable(p.x + a, p.y + b));
      const on = ways.find(([a, b]) => a === p.ax && b === p.ay), [a, b] = on && Math.random() < 0.75 ? on : ways[Math.floor(Math.random() * ways.length)] ?? [0, 0];
      Object.assign(p, { tx: p.x + a, ty: p.y + b, ax: a, ay: b });
    }
  }

  // where the tip of the gun is when it goes off, for each way the picture looks, and the way the bullet goes
  const TIP = [[14.5, 3.8, 0.05], [13.7, 0, -0.2], [22.5, 2.5, 0.75], [5.5, 2, -0.7]];
  // who: a number of a crew sheet; 5 and up are not crew: the man of the Motel, the girls and the customers. They stand about and talk.
  function person(c, p, t) {
    const [x, y] = iso(p.x + 0.5, p.y + 0.5), who = p.who ?? Math.floor(p.skin * 4) + 1, armed = party > 0 && who < 5, swing = Math.sin(p.step) * 2;
    shadow(c, [x, y], 17); shadow(c, [x, y], 9, 0.7);
    const sheet = PHOTOS && load(`crew-${who}`);
    if (sheet) {   // four rows of eight steps and four more pictures: a gun in the air, or standing and talking. 112 wide and high each
      let col = Math.floor(p.step / Math.PI * 4) % 8;
      if (p.talk) col = 8 + Math.floor(t * 1.4 + p.skin * 9) % 4;
      if (armed) {
        const beat = t * (2.6 + p.skin) + p.skin * 7, n = Math.floor(beat), row = p.row ?? 1;
        col = beat - n < 0.25 ? 9 : 8;
        if (fired[p.skin] !== n) { fired[p.skin] = n; const [a, b, lean] = TIP[row], d = Math.hypot(lean, 1); air.fire(x - 14 + a, y - 23 + b, lean / d, -1 / d, y); }
      }
      c.drawImage(sheet, col * 112, (p.row ?? 1) * 112, 112, 112, x - 14, y - 23, 28, 28);
      return;
    }
    c.strokeStyle = '#1a1c22'; c.lineWidth = 2.4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 1, y - 6); c.lineTo(x - 1 + swing, y); c.moveTo(x + 1, y - 6); c.lineTo(x + 1 - swing, y); c.stroke();
    c.strokeStyle = ['#a33c34', '#3f5f8a', '#c9c2b2', '#5a4a7d'][Math.floor(p.skin * 4)]; c.lineWidth = 5.5;
    c.beginPath(); c.moveTo(x, y - 7); c.lineTo(x, y - 12); c.stroke();
    c.fillStyle = ['#7a4f35', '#c98f68', '#4e3324', '#e0b48f'][Math.floor(p.skin * 4)]; c.beginPath(); c.arc(x, y - 17, 2.9, 0, 7); c.fill();
  }

  // rows of windows on both street sides; a level 1 building has boards instead
  function windows(c, b, h, t) {
    const lit = seeded(b.id + b.l), rows = Math.max(1, Math.floor((h - 14) / 14)), per = b.s * 2;
    for (let r = 0; r < rows; r++) for (let i = 0; i < per; i++) for (const left of [true, false]) {
      const a = (i + 0.28) / per * b.s, e = (i + 0.72) / per * b.s, z = 12 + r * 14, on = lit() < 0.35 + b.l * 0.05;
      const at = (d, up) => (left ? iso(b.x, b.y + d, up) : iso(b.x + d, b.y, up));
      fill(c, [at(a, z), at(e, z), at(e, z + 8), at(a, z + 8)], b.l <= 1 ? '#8a6a48' : on ? '#ffcf7a' : '#15171d');
    }
  }
  function building(c, b, t, alpha = 1) {
    const [left, right, roof, colour] = SIDES[b.id], pad = 0.12, x = b.x + pad, y = b.y + pad, s = b.s - pad * 2;
    c.globalAlpha = alpha;
    if (!b.l) {   // being built: a slab, posts and a growing frame
      box(c, x, y, s, s, 0, 4, ['#3a3d45', '#4a4e58', '#565b66']);
      c.strokeStyle = '#d9a441'; c.lineWidth = 2;
      for (const [px, py] of [[x, y], [x + s, y], [x + s, y + s], [x, y + s]]) { c.beginPath(); c.moveTo(...iso(px, py, 4)); c.lineTo(...iso(px, py, 30)); c.stroke(); }
      path(c, quad(x, y, s, s, 30)); c.stroke();
      c.globalAlpha = 1;
      return;
    }
    const art = picture(b), h = tall(b.id, b.l);
    if (alpha === 1) footing(c, b);
    if (art) {   // the plot's front corner is in the middle, 16 above the bottom edge
      const [px, py] = iso(b.x, b.y), w = art.naturalWidth / 4, ph = art.naturalHeight / 4;
      c.drawImage(art, px - w / 2, py + 16 - ph, w, ph);
      c.globalAlpha = 1;
      return;
    }
    box(c, x, y, s, s, 0, h, [left, right, roof]);
    windows(c, { ...b, x, y, s }, h, t);
    if (b.l >= 4) box(c, x + s * 0.55, y + s * 0.5, s * 0.3, s * 0.3, h, h + 9, [left, right, '#0f1116']);
    if (b.l >= 7) { path(c, quad(x, y, s, s, h)); c.strokeStyle = colour; c.lineWidth = 2; c.stroke(); }
    const flicker = b.l < 4 && Math.sin(t * 13) * Math.sin(t * 5.3) > 0.55 ? 0.35 : 1;
    c.globalAlpha = alpha * flicker; sign(c, b.id, iso(x + s / 2, y + s / 2, h));
    c.globalAlpha = 1;
  }
  // what the player chose for a building at level 5: a light box at its front with the sign of that choice
  function pickSign(c, b) {
    const img = state().pick?.(b.id), box = PHOTOS && load('street-board');
    if (!img || !box) return;
    const k = 1.5, [x, y] = iso(b.x + b.s - 0.3, b.y - 0.02), w = box.naturalWidth / 4 * k, h = box.naturalHeight / 4 * k;
    c.drawImage(box, x - w / 2, y + 16 * k - h, w, h);
    if (!img.naturalWidth) return;
    c.save(); c.translate(x + 1, y - 17.5 * k); c.transform(1, -0.5, 0, 1.12, 0, 0); c.drawImage(img, -8.5, -8.5, 17, 17); c.restore();
  }
  function glow(c, x, y, r, colour) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, colour); g.addColorStop(1, colour.slice(0, 7) + '00');
    c.save(); c.globalCompositeOperation = 'lighter'; c.translate(0, y / 2); c.scale(1, 0.5); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
  }
  // the outline of what is selected: round its picture, or round a plain shape as long as there is none
  function rim(c, b, art, colour, t, h) {
    if (art) return outlined(c, art, colour, iso(b.x, b.y), t);
    path(c, h ? outline(b.x, b.y, b.s, b.s, h) : quad(b.x, b.y, b.s, b.s)); c.strokeStyle = colour; c.lineWidth = 5; c.lineJoin = 'round'; c.stroke();
  }
  function ring(c, b, t) {
    const grow = 0.25 + 0.12 * Math.sin(t * 5);
    path(c, quad(b.x - grow, b.y - grow, b.s + grow * 2, b.s + grow * 2)); c.fillStyle = '#ffe08a55'; c.fill(); c.strokeStyle = '#ffe08a'; c.lineWidth = 4; c.stroke();
  }
  function plot(c, b, t) {
    if (b.id === marked) ring(c, b, t);
    if (b.id === chosen) rim(c, b, null, CHOSEN, t);
    path(c, quad(b.x + 0.1, b.y + 0.1, b.s - 0.2, b.s - 0.2));
    c.fillStyle = '#ffffff12'; c.fill(); c.strokeStyle = SIDES[b.id][3]; c.lineWidth = 2; c.setLineDash([7, 6]); c.stroke(); c.setLineDash([]);
    sign(c, b.id, iso(b.x + b.s / 2, b.y + b.s / 2));
  }
  // a building's symbol lying flat
  function sign(c, id, [x, y]) {
    c.save(); c.translate(x, y); c.scale(1, 0.62); c.rotate(-Math.PI / 4); c.scale(1.15, 1.15); c.translate(-12, -12);
    c.fillStyle = SIDES[id][3]; c.fill(shape[id], 'evenodd'); c.restore();
  }
  function lamp(c, x, y) {
    const [px, py] = iso(x, y), more = street().lights;
    if (photo(c, y < 0 ? 'street-lamp-x' : 'street-lamp-y', [px, py])) return glow(c, px + (y < 0 ? 8 : -8), py - 35, 10 + more * 3, '#ffdf9eff');
    const [a, b] = iso(x, y), [, top] = iso(x, y, 40);
    c.strokeStyle = '#555c69'; c.lineWidth = 2; c.beginPath(); c.moveTo(a, b); c.lineTo(a, top); c.stroke();
    c.fillStyle = '#ffdf9e'; c.beginPath(); c.arc(a, top, 3, 0, 7); c.fill();
  }
  function junk(c, { x, y, kind }) {
    shadow(c, iso(x + 0.4, y + 0.4), kind === 'car' ? 76 : 50, 0.5);
    if (photo(c, `street-junk-${kind}`, iso(x, y))) return;
    const [px, py] = iso(x + 0.5, y + 0.5);
    if (kind === 'car') { box(c, x + 0.1, y + 0.3, 0.8, 0.42, 2, 9, ['#4d3a31', '#654a3c', '#3c2e28']); box(c, x + 0.3, y + 0.34, 0.4, 0.34, 9, 14, ['#20242b', '#2a2f38', '#4d3a31']); return; }
    if (kind === 'tires') { for (const [dx, dy] of [[-7, 0], [6, 1], [0, -6]]) { c.strokeStyle = '#0c0d10'; c.lineWidth = 4; c.beginPath(); c.ellipse(px + dx, py + dy - 3, 6, 3.4, 0, 0, 7); c.stroke(); } return; }
    if (kind === 'weeds') { c.strokeStyle = '#4c6b3c'; c.lineWidth = 1.8; for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(px + i * 2.4, py + (i % 2) * 2); c.lineTo(px + i * 3.4, py - 9 - (i * 7 % 5)); c.stroke(); } return; }
    for (const [dx, dy, r] of [[-7, 0, 6], [5, 1, 7], [-1, -5, 6]]) { c.fillStyle = dx > 0 ? '#2c3038' : '#23262d'; c.beginPath(); c.arc(px + dx, py + dy - 4, r, 0, 7); c.fill(); c.strokeStyle = '#555b68'; c.lineWidth = 1; c.stroke(); }
  }
  // light strings over the sidewalk, from lamp to lamp: along the right street from level 4, the left one from level 5
  function strings(c) {
    const on = lamps();
    for (const [side, need] of [[true, 4], [false, 5]]) if (street().lights >= need) for (let i = 1; i < on.length; i++) {
      const at = (k) => { const d = on[i - 1] + 5 * k, [x, y] = side ? iso(d, -0.5) : iso(-0.5, d); return [x, y - 33 + 26 * k * (1 - k)]; };
      c.strokeStyle = '#1a1c22'; c.lineWidth = 0.8; c.beginPath(); for (let k = 0; k <= 1.001; k += 0.1) c.lineTo(...at(k)); c.stroke();
      for (let k = 0.06; k < 1; k += 0.08) { const [x, y] = at(k); c.fillStyle = '#ffb64d44'; c.beginPath(); c.arc(x, y + 1, 3.2, 0, 7); c.fill(); c.fillStyle = '#ffe3a3'; c.beginPath(); c.arc(x, y + 1, 1.3, 0, 7); c.fill(); }
    }
  }
  // who stands on the corner, and what is parked at the kerb
  const BOYS = [[-0.95, -0.95, 1], [3.2, -1, 3], [-1, 3.2, 1], [7.6, -1, 3], [-1, 7.6, 1]];   // x, y, and which way the picture looks
  const HOOD = [   // what stands about: the picture, how far along, right street, how far from the lot
    ['fire', 2.35, true, -0.3], ['dice', 4.1, true, -0.45], ['hydrant', 7.1, true, -0.8], ['couch', 9, true, -0.3], ['box', 10.3, true, -0.3], ['hoop', 12.8, true, -0.25], ['cart', 14.6, true, -0.6],
    ['phone', 2.4, false, -0.3], ['dumpster', 10, false, -0.35], ['fire', 12.4, false, -0.35], ['cart', 13.6, false, -0.7], ['couch', 17.5, false, -0.3],
  ];
  const IDLE = [[1.35, -1.05, 0, 0.05], [2.6, -1.25, 1, 0.55], [3.9, -1.3, 2, 0.3], [-1.05, 11.3, 3, 0.8]];   // who hangs out there: x, y, which way the picture looks, which man
  const fires = () => HOOD.filter(([name, d]) => name === 'fire' && d < far() - 4).map(([, d, right, off]) => { const [x, y] = right ? iso(d, off) : iso(off, d); return [x, y - 14]; });
  // the front of the Motel: its man, and one to four girls. They stand on the left sidewalk and look at the street.
  const LADIES = [[6.1, 6], [4.1, 7], [6.9, 8], [8.7, 6]];
  const night = () => lvl().motel || 0;
  function pay(x, y) { const [px, py] = iso(x, y, 24); air.note(px, py, '+$'); }
  function customer(dt) {   // on foot: comes up the sidewalk, talks, pays, goes back
    if (!night() || still.matches) { john = null; return; }
    if (!john) { nextJohn -= dt; if (nextJohn < 0) john = { x: -1.15, y: 13.5, who: 9, skin: 0.4, step: 0, row: 3, wait: 3.5 }; return; }
    const there = john.y <= 7.55 && john.wait > 0;
    john.talk = there;
    if (there) { const was = john.wait; john.wait -= dt; john.row = 2; if (was > 1 && john.wait <= 1) pay(-0.7, 7.5); return; }
    john.row = john.wait > 0 ? 3 : 2; john.y += (john.wait > 0 ? -1 : 1) * dt * 0.75; john.step += dt * 8;
    if (john.y > 14) { john = null; nextJohn = 9 + Math.random() * 12; }
  }
  const PARKED = [[4.05, true, 0, 'purple'], [6, true, 7, 'black'], [3, false, 11, 'gold'], [9.5, true, 15, 'gold'], [8, false, 19, 'black'], [2.2, true, 23, 'black']];   // how far along, right street, how rich the block has to be, colour
  const OURS = [[4.05, true], [3, false], [6, true], [8, false], [2.2, true], [9.5, true], [10, false], [11.4, true], [12, false], [13.3, true], [14, false], [15.2, true], [16, false], [17.1, true], [18, false]];   // where the cars you won stand, the first ones in the first view. They take the place of the others
  function drive(c, dt, t, things) {
    const FAR = far(), hues = ['grey', 'red', 'blue', 'sand', ...(rich() > 8 ? ['black', 'black'] : []), ...(rich() > 15 ? ['gold', 'gold'] : []), ...(night() > 4 ? ['purple'] : [])];
    if (!car) {
      if ((nextCar -= dt) > 0) return;
      const visit = night() > 0 && Math.random() < 0.45;   // a customer of the Motel pulls up at the kerb
      car = { road: !visit && Math.random() < 0.5, d: FAR, v: 3 + Math.random() * 2, wait: visit ? 3.5 : 0, visit, hue: !visit && Math.random() < (state().event === 'sweep' ? 0.75 : 0.15) ? 'cop' : hues[Math.floor(Math.random() * hues.length)] };
      return;
    }
    const near = car.visit ? Math.max(0, 1 - Math.abs(car.d - 5.1) / 3) : 0, slow = car.visit ? Math.max(0.16, Math.min(1, Math.abs(car.d - 5) / 3)) : 1;
    if (car.wait > 0 && car.d < 5.1) { const was = car.wait; car.wait -= dt; if (was > 0.8 && car.wait <= 0.8) pay(-1.3, 5.6); } else car.d -= car.v * slow * dt;
    if (car.d < -3.5) { car = null; nextCar = 2 + Math.random() * 6; return; }
    const pull = near * near * (3 - 2 * near) * 0.95, [x, y, w, h] = car.road ? [car.d, -2.9, 1.3, 0.6] : [-2.9 + pull, car.d, 0.6, 1.3], col = CARS[car.hue], cop = car.hue === 'cop', { road, hue } = car;
    const fade = Math.max(0, Math.min(1, (car.d + 3.5) / 2, (FAR - car.d) / 2));   // comes out of the dark and goes back into it
    things.push({ d: 2 * (x + y) + w + h, draw() {
      c.save(); c.globalAlpha = fade;
      glow(c, ...(road ? iso(x - 0.5, -2.6) : iso(x + 0.3, y - 0.5)), 42, '#ffe2a8aa');
      if (photo(c, `street-car-${hue}-${road ? 'x' : 'y'}`, iso(x + w / 2, y + h / 2))) { if (cop) glow(c, ...iso(x + w / 2, y + h / 2, 12), 16, Math.sin(t * 14) > 0 ? '#ff4d4dcc' : '#4d7dffcc'); return c.restore(); }
      box(c, x, y, w, h, 3, 10, [col, col, '#14161a']);
      box(c, x + w * 0.25, y + h * 0.15, w * 0.5, h * 0.7, 10, 16, ['#20242b', '#2c313a', col]);
      if (cop) { const [px, py] = iso(x + w / 2, y + h / 2, 17); c.fillStyle = Math.sin(t * 14) > 0 ? '#ff4d4d' : '#4d7dff'; c.fillRect(px - 3, py - 2, 6, 3); }
      c.restore();
    } });
  }
  // steam and suds are just rising dots
  function smoke(c, dt) {
    for (const b of sites()) {
      const working = b.id === 'grow' ? b.l && !state().productFull : b.id === 'front' ? b.l && state().washing > 0 : false;
      if (!working || Math.random() > dt * 7) continue;
      const [x, y] = b.id === 'front' ? iso(b.x + b.s * 0.5, b.y + b.s * 0.25, 14) : iso(b.x + b.s * 0.7, b.y + b.s * 0.7, tall(b.id, b.l) + 4);   // suds rise from the car in the lane
      puffs.push({ x: x + Math.random() * 8 - 4, y, age: 0, suds: b.id === 'front' });
    }
    for (const p of puffs) {
      p.age += dt; p.y -= dt * 14; p.x += Math.sin(p.age * 3) * dt * 6;
      c.globalAlpha = Math.max(0, 0.45 * (1 - p.age / 2.4));
      c.beginPath(); c.arc(p.x, p.y, p.suds ? 2.5 + (p.x * 7 % 2) : 3 + p.age * 5, 0, 7);
      if (p.suds) { c.strokeStyle = '#bfe9ff'; c.globalAlpha *= 2; c.lineWidth = 1.2; c.stroke(); } else { c.fillStyle = '#cfd6cf'; c.fill(); }
    }
    c.globalAlpha = 1;
    for (let i = puffs.length; i--;) if (puffs[i].age > 2.4) puffs.splice(i, 1);
  }

  // the building that faces a street at that point, for the puddles
  const facing = (d, right) => {
    const b = sites().filter((b) => b.l && (right ? d >= b.x && d < b.x + b.s : d >= b.y && d < b.y + b.s)).sort((a, b) => (right ? a.y - b.y : a.x - b.x))[0], art = b && picture(b);
    if (!art) return null;
    const [mid] = iso(b.x, b.y), w = art.naturalWidth / 4;
    return { art, x: mid - w / 2, mid, w, h: art.naturalHeight / 4, dy: 0, colour: SIDES[b.id][3] };
  };
  function ground(c, t) {
    const l = size(), end = far(), paved = ready('road-x', 'road-y', 'road-corner');
    if (!soil && ready('yard')) { soil = c.createPattern(load('yard'), 'repeat'); soil?.setTransform(new DOMMatrix([32 / 128, -16 / 128, 32 / 128, 16 / 128, 0, 0])); }   // 128 picture pixels to a tile, laid flat
    if (paved && soil) {   // the near side of the street: more broken ground, and it goes dark
      const E = end + 12, D = -32;
      for (const [pts, [x, y], way] of [[[iso(-4, -4), iso(E, -4), iso(E, D), iso(D, D)], iso(0, -5), 1], [[iso(-4, -4), iso(-4, E), iso(D, E), iso(D, D)], iso(-5, 0), -1]]) {
        const g = c.createLinearGradient(x, y, x + way * 190, y + 380); g.addColorStop(0, '#0a0b0f90'); g.addColorStop(1, '#0e1014');
        fill(c, pts, soil); fill(c, pts, g);
      }
    }
    if (paved) {   // pieces of five tiles, the far ones first; each lies over the start of the next
      for (let i = Math.ceil(end / 5) - 1; i >= 0; i--) { photo(c, 'road-x', iso(i * 5 + 0.6875, -4.3125)); photo(c, 'road-y', iso(-4.3125, i * 5 + 0.6875)); }
      photo(c, 'road-corner', iso(-4.0625, -4.0625));
    } else {
      fill(c, quad(-4, -4, end + 4, end + 4), '#15181e');
      fill(c, quad(-3.5, -3.5, end + 3.5, 2.5), '#22252d'); fill(c, quad(-3.5, -3.5, 2.5, end + 3.5), '#22252d');   // roads
      c.strokeStyle = '#8a7a45'; c.lineWidth = 1.5; c.setLineDash([10, 12]);
      for (const [a, b] of [[iso(-1, -2.25), iso(end, -2.25)], [iso(-2.25, -1), iso(-2.25, end)]]) { c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); }
      c.setLineDash([]);
      fill(c, quad(-1, -1, end + 1, 1), '#3a3e48'); fill(c, quad(-1, -1, 1, end + 1), '#3a3e48');   // sidewalks
    }
    fill(c, quad(0, 0, l.w, l.h), soil ?? '#2b2f2c');
    boughtLots(c, l);
    if (ghost) {
      c.strokeStyle = '#ffffff24'; c.lineWidth = 1;
      for (let i = 0; i <= l.w; i++) { c.beginPath(); c.moveTo(...iso(i, 0)); c.lineTo(...iso(i, l.h)); c.stroke(); }
      for (let i = 0; i <= l.h; i++) { c.beginPath(); c.moveTo(...iso(0, i)); c.lineTo(...iso(l.w, i)); c.stroke(); }
    }
    const r = 70 + street().lights * 9, warm = paved ? '#ffb55a' + (42 + street().lights * 12).toString(16) : '#ffb55a66';
    for (const d of lamps()) { glow(c, ...iso(d, -0.5), r, warm); glow(c, ...iso(-0.5, d), r, warm); }
    if (paved) wet(c, end, lamps(), facing, t);
    weeds(c, l, (x, y) => !ghost && !sites().some((b) => x >= b.x && y >= b.y && x < b.x + b.s && y < b.y + b.s), t);
  }
  // the lots next door keep their own ground: bays of a parking lot on the right, the lines of a ball court on the left
  function boughtLots(c, l) {
    const { w, h } = layout().lots ?? { w: 0, h: 0 }, x0 = l.w - w * LOT, y0 = l.h - h * LOT;
    const line = (...pts) => { c.beginPath(); pts.forEach((p) => c.lineTo(...iso(...p))); c.stroke(); };
    c.lineWidth = 2; c.strokeStyle = '#e9e2cc66';
    if (h) fill(c, quad(0, y0, x0, h * LOT), '#3b2f2cb0');
    if (w) fill(c, quad(x0, 0, w * LOT, l.h), '#23262cb8');
    for (let k = 0; k < h; k++) {
      const y = y0 + k * LOT + 0.3, top = y + LOT - 0.6, end = x0 - 0.3, mid = end / 2;
      line([0.3, y], [end, y], [end, top], [0.3, top], [0.3, y]); line([mid, y], [mid, top]);
      for (const [x, way] of [[0.3, 1], [end, -1]]) line([x, y + 0.7], [x + way * 1.5, y + 0.7], [x + way * 1.5, top - 0.7], [x, top - 0.7]);
      line(...Array.from({ length: 25 }, (_, i) => [mid + Math.cos(i / 12 * Math.PI) * 0.7, (y + top) / 2 + Math.sin(i / 12 * Math.PI) * 0.7]));
    }
    for (let k = 0; k < w; k++) for (let y = 0.5; y < l.h; y += 1) line([x0 + k * LOT + 1.2, y], [x0 + k * LOT + LOT - 0.2, y]);
  }
  // blocks of about five tiles fill the sides of the lot and everything behind it
  function neighbours(c, l) {
    const list = [], w = l.w / Math.round(l.w / 5), h = l.h / Math.round(l.h / 5);
    for (let y = 0; y < l.h - 1; y += h) for (const k of [0, 1, 2]) list.push([l.w + k * h, y, h]);
    for (let x = 0; x < l.w - 1; x += w) for (const k of [0, 1, 2]) list.push([x, l.h + k * w, w]);
    for (const k of [0, 1]) for (const m of [0, 1]) list.push([l.w + k * h, l.h + m * h, h]);
    const arts = AROUND.map((n, i) => paint('city-' + n, NEON[i % 4], NIGHT));
    if (!arts.every(Boolean)) return false;
    const deep = AROUND.map((n, i) => paint('city-' + n, NEON[(i + 1) % 4], DEEP)), near = [];   // across the street: dark backs of houses, low enough to keep the road in sight
    if (deep.every(Boolean)) { for (let i = -2; i * 5.4 < far(); i++) { near.push([i * 5.4, -14.2, 5]); if (i > -2) near.push([-14.2, i * 5.4, 5]); } }
    for (const [x, y, s] of near.sort((a, b) => b[0] + b[1] - a[0] - a[1])) { const art = deep[Math.floor(Math.abs(x * 1.3 + y * 2.9)) % deep.length], k = s / 2 / 3, [px, py] = iso(x, y); c.drawImage(art, px - art.width * k / 2, py + 16 * k * 3 - art.height * k, art.width * k, art.height * k); }
    for (const [x, y, s] of list.sort((a, b) => b[0] + b[1] - a[0] - a[1])) {
      const art = arts[Math.floor(x * 1.7 + y * 2.3) % arts.length], k = s / 2 / 3, [px, py] = iso(x + 0.1, y + 0.1);   // a block is two tiles in the picture
      c.drawImage(art, px - art.width * k / 2, py + 16 * k * 3 - art.height * k, art.width * k, art.height * k);
    }
    return true;
  }
  // two billboards over the fence, left and right of the far corner, where the first view shows them; what is on them is a picture two wide and one high
  function billboards(c, l, art) {
    for (const way of ['x', 'y']) {
      const [x, y] = way === 'x' ? iso(l.w - 5.4, l.h, 54) : iso(l.w, l.h - 1.9, 54), m = way === 'x' ? -0.5 : 0.5, w = 3.5 * 32, h = 36;
      c.save(); c.transform(1, m, 0, 1, x, y);
      for (const at of [0.18, 0.8]) { c.fillStyle = '#1b1e27'; c.fillRect(w * at, h, 6, 20); c.fillStyle = '#3a4152'; c.fillRect(w * at, h, 2, 20); }
      c.fillStyle = '#262b38'; c.fillRect(-3, -3, w + 6, h + 6); c.fillStyle = '#4a5269'; c.fillRect(-3, -3, w + 6, 1.5);
      c.imageSmoothingQuality = 'high'; c.drawImage(art, 0, 0, w, h);
      const night = c.createLinearGradient(0, 0, 0, h); night.addColorStop(0, '#fff0c918'); night.addColorStop(1, '#0a0f2060'); c.fillStyle = night; c.fillRect(0, 0, w, h);
      c.restore();
      glow(c, x + w / 2, y + m * w / 2 + 6, 62, '#ffe9b833');
    }
  }
  function fence(c) {
    const l = size(), level = street().walls;
    if (state().tag) billboards(c, l, state().tag);
    // mostly wire, some iron sheets and boards; then all iron, brick on one side, brick all round, higher brick with wire, and lights on that
    const kind = (i, way) => (!level ? `fence-${way}-${'1213112'[i % 7]}` : level === 1 || (level === 2 && way === 'y') ? `fence-${way}-2` : `wall-${way}-${level < 4 ? 1 : 2}`);
    if (ready(...['x', 'y'].flatMap((way) => [0, 1, 3].map((i) => 'street-' + kind(i, way))))) {
      for (let i = l.w - 1; i >= 0; i--) photo(c, 'street-' + kind(i, 'x'), iso(i, l.h));
      for (let i = l.h - 1; i >= 0; i--) photo(c, 'street-' + kind(i + 3, 'y'), iso(l.w, i));
      // boards with the name of the block on them, until there is a wall
      for (const [way, long] of [['x', l.w], ['y', l.h]]) if (kind(0, way).startsWith('fence')) for (let i = 1, k = 0; i + 2 <= long; i += 4, k++) photo(c, `street-tag-${way}-${k % 3 + 1}`, way === 'x' ? iso(i, l.h) : iso(l.w, i));
      if (level > 4) { for (let i = 2; i < l.w; i += 4) glow(c, ...iso(i, l.h, 22), 30, '#fff0c9cc'); for (let i = 2; i < l.h; i += 4) glow(c, ...iso(l.w, i, 22), 30, '#fff0c9cc'); }
      return;
    }
    c.strokeStyle = '#767d8a'; c.lineWidth = 1.2;
    for (const [from, to] of [[[l.w, 0], [l.w, l.h]], [[0, l.h], [l.w, l.h]]]) {
      for (const z of [5, 11]) { c.beginPath(); c.moveTo(...iso(...from, z)); c.lineTo(...iso(...to, z)); c.stroke(); }
      for (let i = 0; i <= 1.001; i += 1 / Math.max(l.w, l.h)) { const x = from[0] + (to[0] - from[0]) * i, y = from[1] + (to[1] - from[1]) * i; c.beginPath(); c.moveTo(...iso(x, y)); c.lineTo(...iso(x, y, 13)); c.stroke(); }
    }
  }
  function link(c, a, b) {
    const mid = (o) => iso(o.x + o.s / 2, o.y + o.s / 2, 2);
    c.strokeStyle = '#8fd18a'; c.lineWidth = 4; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(...mid(a)); c.lineTo(...mid(b)); c.stroke(); c.setLineDash([]);
  }

  // where the plate above a building goes
  const top = (b, zoom) => { const at = PICTURES[b.id] ? b.s : b.s / 2; return iso(b.x + at, b.y + at, tall(b.id, b.l) + (PICTURES[b.id] ? 2 : 14 + 6 / zoom)); };
  // the layout as it would be with the ghost put down
  const planned = () => (ghost ? { ...layout(), at: { ...layout().at, [ghost.id]: [ghost.x, ghost.y] } } : layout());
  const scene = {
    back: '#0e1014',
    bounds: () => { const l = size(); return [-(l.h + 4) * 32, -(l.w + l.h + 5) * 16, (l.w + 4) * 32, 70]; },
    start: () => { const [tx, ty] = layout().at.trap, [x, y] = iso(tx + 1.5, ty + 1.5); return { x, y, w: 17 * 32 }; },   // close to the Trap House; pinch out for the whole lot
    draw(c, t, dt) {
      party = Math.max(0, party - dt);
      walk(dt); customer(dt); ground(c, t);
      const l = size(), things = [];
      if (!neighbours(c, l)) for (let x = MOST + 3; x > 0; x -= 3) for (let y = MOST + 3; y > 0; y -= 3) if (x >= l.w || y >= l.h) box(c, x + 0.1, y + 0.1, 2.4, 2.4, 0, 14 + (x * 7 + y * 5) % 23, DARK);   // the neighbours, all of them behind the fence
      for (const j of junkLeft(layout(), lvl().trap)) things.push({ d: middle(j.x, j.y, 1), draw: () => { if (j.i === marked) ring(c, { ...j, s: 1 }, t); if (j.i === chosen) rim(c, { ...j, s: 1 }, PHOTOS && load(`street-junk-${j.kind}`), CHOSEN, t); junk(c, j); } });
      for (const b of sites()) things.push({ d: middle(b.x, b.y, b.s), draw: () => { if (b.id === marked) ring(c, b, t); if (b.id === chosen) rim(c, b, picture(b), CHOSEN, t, b.l ? tall(b.id, b.l) : 30); building(c, b, t); pickSign(c, b); } });
      const posts = lamps().flatMap((d) => [[d, -0.5], [-0.5, d], ...(street().lights > 1 ? [[d + 2.5, -0.5]] : []), ...(street().lights > 2 ? [[-0.5, d + 2.5]] : [])]);
      for (const [x, y] of posts) things.push({ d: x + y + x + y, draw: () => lamp(c, x, y) });
      for (const [i, [x, y, row]] of BOYS.slice(0, street().corners).entries()) things.push({ d: middle(x, y, 1), draw: () => person(c, { x, y, row, skin: (i * 0.25 + 0.1) % 1, step: still.matches ? 0 : Math.sin(t * 0.9 + i * 2) * 0.35 }, t) });
      for (const [i, [x, y, row, skin]] of IDLE.entries()) things.push({ d: middle(x, y, 1), draw: () => person(c, { x, y, row, skin, step: still.matches ? 0 : Math.sin(t * 0.7 + i * 2) * 0.3 }, t) });
      for (const [name, d, right, off] of HOOD) if (d < far() - 4) { const [x, y] = right ? [d, off] : [off, d]; things.push({ d: 2 * (x + y), draw: () => { shadow(c, iso(x, y), name === 'couch' || name === 'dumpster' ? 54 : 30, 0.5); photo(c, `street-hood-${name}`, iso(x, y), !right); } }); }
      if (night()) {
        const out = [{ x: -1.2, y: 5.05, who: 5, skin: 0.2 }, ...LADIES.slice(0, night() > 7 ? 4 : night() > 4 ? 3 : night() > 2 ? 2 : 1).map(([y, who], i) => ({ x: -1.15, y: y - 0.5, who, skin: 0.35 + i * 0.17 }))];
        glow(c, ...iso(-0.9, 6), 90, '#ff3f7a55');
        for (const p of out) things.push({ d: middle(p.x, p.y, 1), draw: () => person(c, { ...p, row: 1, talk: true, step: 0 }, t) });
        if (john) things.push({ d: middle(john.x, john.y, 1), draw: () => john && person(c, john, t) });
      }
      const ours = (state().cars ?? []).map((hue, i) => [...OURS[i], 0, hue]), taken = (d, right) => ours.some(([e, r]) => e === d && r === right);
      for (const [d, right, from, hue] of [...ours, ...PARKED.filter(([d, right]) => !taken(d, right))]) if (rich() >= from) { const [x, y] = right ? [d, -1.5] : [-1.5, d]; things.push({ d: x + y + x + y, draw: () => { const [px, py] = iso(x, y); photo(c, `street-car-${hue}-${right ? 'x' : 'y'}`, [px, hue === 'purple' && t % 9 > 6 ? py - Math.abs(Math.sin(t * 7)) * 3.5 : py]); } }); }   // the lowrider hops
      // a street event shows: police at the kerb with the lights on, or the buyer next to a golden car
      if (state().event === 'sweep') for (const [i, [d, right]] of [[2, true], [0.9, false]].entries()) {
        const [x, y] = right ? [d, -1.9] : [-1.9, d], on = still.matches || Math.sin(t * 9 + i * 2) > 0;
        glow(c, ...iso(x, y), 120, i ^ on ? '#ff3b3b70' : '#3f6bff80');
        things.push({ d: x + y + x + y, draw: () => { photo(c, `street-car-cop-${right ? 'x' : 'y'}`, iso(x, y)); glow(c, ...iso(x, y, 15), 20, i ^ on ? '#ff4d4dee' : '#4d7dffee'); } });
      }
      if (state().event === 'buyer') {
        glow(c, ...iso(2, -1.9), 90, '#ffd36a55');
        things.push({ d: 0.2, draw: () => photo(c, 'street-car-gold-x', iso(2, -1.9)) }, { d: middle(0.4, -1.3, 1), draw: () => person(c, { x: 0.4, y: -1.3, row: 1, skin: 0.62, talk: true, step: 0 }, t) });
      }
      for (const side of offered()) { const [x, y] = side === 'w' ? [l.w + 1.3, -0.35] : [-0.35, l.h + 1.3]; things.push({ d: x + y + x + y, draw: () => { const p = PHOTOS && load(`street-sale-${side === 'w' ? 'x' : 'y'}`); if (p && lotOf(chosen) === side) outlined(c, p, CHOSEN, iso(x, y), t); if (p) photo(c, `street-sale-${side === 'w' ? 'x' : 'y'}`, iso(x, y)); } }); }
      for (const p of walkers) things.push({ d: middle(p.x, p.y, 1), draw: () => person(c, p, t) });
      for (const b of plots()) plot(c, b, t);
      fence(c);
      drive(c, dt, t, things);
      things.sort((a, b) => b.d - a.d).forEach((o) => o.draw());
      strings(c);
      air.drift(c, far(), { fires: fires(), lamps: lamps().flatMap((d) => [[d, -0.5], [-0.5, d]]).map(([x, y]) => { const [px, py] = iso(x, y); return [px + (y < 0 ? 8 : -8), py - 35]; }), t, dt });
      if (ghost) {
        const ok = fits(layout(), ghost.id, ghost.x, ghost.y, lvl().trap), s = SIZE[ghost.id];
        fill(c, quad(ghost.x, ghost.y, s, s), ok ? '#6fe08a88' : '#ff5b4d99');
        const g = { ...ghost, s, l: Math.max(1, lvl()[ghost.id]) };
        rim(c, g, picture(g), ok ? GOOD : BAD, t, tall(g.id, g.l));
        building(c, g, t, 0.75);
        for (const [a, b] of Object.entries(PAIRS)) if (ok && touching(planned(), a, b) && [a, b].includes(ghost.id)) {
          const [o, q] = [a, b].map((id) => ({ x: planned().at[id][0], y: planned().at[id][1], s: SIZE[id] })); link(c, o, q);
        }
      }
      smoke(c, dt);
      if (!ghost) air.fog(c, scene.bounds(), t);
      splashes(c, far(), t); weather(c, t);
      air.search(c, scene.bounds(), t, dt, state().event === 'sweep');
      air.bangs(c, dt);
    },
    labels(c, toScreen, zoom) {
      tags = [];
      const tag = (id, ...rest) => tags.unshift({ id, at: plate(c, ...rest) });   // the one on top first
      for (const b of [...sites(), ...(ghost ? [{ ...ghost, s: SIZE[ghost.id], l: lvl()[ghost.id] }] : [])]) {
        const [x, y] = toScreen(top(b, zoom));
        const going = state().build?.(b.id);
        if (going) tag(b.id, x, y, going, { colour: '#1b1509', back: '#e8b32c' }); else if (b.l) tag(b.id, x, y, sites().length > 5 ? `${b.l}` : `Lv. ${b.l}`);   // a full block has no room for the word
      }
      for (const b of plots()) tag(b.id, ...toScreen(iso(b.x + b.s / 2, b.y + b.s / 2, 4)), `+ ${BUILDINGS[b.id].name}`, { size: 12 });
      for (const side of offered()) tag('lot-' + side, ...toScreen(post(side, 32)), state().lot, { size: 12 });
    },
    tap([px, py], [sx, sy]) {
      if (ghost) { const [x, y] = tile(px, py), h = (SIZE[ghost.id] - 1) / 2; move(Math.floor(x - h), Math.floor(y - h)); return; }
      if (readOnly) return;
      const named = tags.find(({ at: [x, y, w, h] }) => sx > x - 4 && sx < x + w + 4 && sy > y - 4 && sy < y + h + 4);
      if (named) { onPick(lotOf(named.id) ? { lot: lotOf(named.id) } : { building: named.id }); return; }
      const hit = sites().sort((a, b) => middle(a.x, a.y, a.s) - middle(b.x, b.y, b.s)).find((b) => inside(outline(b.x, b.y, b.s, b.s, b.l ? tall(b.id, b.l) : 30), px, py));
      if (hit) { onPick({ building: hit.id }); return; }
      const empty = plots().find((b) => inside(quad(b.x, b.y, b.s, b.s), px, py));
      if (empty) { onPick({ building: empty.id }); return; }
      const j = junkLeft(layout(), lvl().trap).find((j) => { const [x, y] = iso(j.x + 0.5, j.y + 0.5); return Math.abs(px - x) < 24 && Math.abs(py - y + 5) < 18; });
      const side = offered().find((side) => { const [x, y] = post(side, 12); return Math.abs(px - x) < 22 && Math.abs(py - y) < 22; });
      onPick(j ? { junk: j.i } : side ? { lot: side } : null);
    },
    grab([px, py]) {
      if (!ghost || !inside(outline(ghost.x, ghost.y, SIZE[ghost.id], SIZE[ghost.id], tall(ghost.id, lvl()[ghost.id] || 1)), px, py)) return false;
      const [x, y] = tile(px, py);
      hold = [x - ghost.x, y - ghost.y];
      return true;
    },
    drag([px, py]) { const [x, y] = tile(px, py); move(Math.round(x - hold[0]), Math.round(y - hold[1])); },
  };
  function move(x, y) {
    const l = size(), s = SIZE[ghost.id];
    ghost.x = Math.min(l.w - s, Math.max(0, x)); ghost.y = Math.min(l.h - s, Math.max(0, y));
    onPick({ ghost: true });
  }
  return {
    scene, move, planned,
    spot: (id) => (lotOf(id) ? post(lotOf(id), 0) : iso(...(layout().at[id] ?? offers(layout(), lvl().trap)[id] ?? [JUNK[id].x, JUNK[id].y]))),   // a building's name, a piece of junk's number or a lot for sale
    tops: (zoom) => sites().map((b) => ({ id: b.id, at: top(b, zoom) })),   // the game puts its signs there
    ghost: () => ghost,
    place(id, x, y) { ghost = { id, x, y }; onPick({ ghost: true }); },
    drop() { ghost = null; },
    highlight(id) { marked = id; },   // a building's name or a piece of junk's number; null turns it off
    select(id) { chosen = id; },   // the same, for what the open menu is about
    celebrate() { if (!still.matches) party = 2.4; },   // the whole crew fires in the air
  };
}
