// The city: 64 blocks in six districts, each in the colour of whoever holds it.
import { iso, tile, quad, fill, path, box, outline, inside, plate } from './stage.js?v=1798874928';
import { CITY, DISTRICTS, HOMES, seeded } from './layout.js?v=1798874928';
import { weather } from './air.js?v=1798874928';
import { load, outlined, paint, CHOSEN } from './block.js?v=1798874928';

export const COLOURS = {
  you: '#e8b64a', quiet: '#8e7cc3', velvet: '#b5487d', dock: '#3f7fb5', ninth: '#4f9a6b', glass: '#58b8c4', mercer: '#8a8f9c', night: '#4a55a8',
  eastline: '#b06a3b', copper: '#a8863d', rust: '#9a4b3a', lantern: '#c78a4a', low: '#3d8f8a', corner: '#7d9a3f', stoop: '#a07a92', bus: '#6f7f5a',
};
const shade = (hex, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const U = 2, TALL = { G: 74, N: 40, O: 28, D: 20, E: 32, C: 24 };   // one block is two tiles wide

// Pictures, made by art/city.py at 3 times map size: three kinds of block per district and one headquarters per gang, with how high each of those is.
// Until a picture is there, a block is a few plain boxes.
const TOPS = { you: 78, quiet: 80, velvet: 92, glass: 105, dock: 91, lantern: 84, low: 60, ninth: 57, night: 95, mercer: 106, corner: 58, copper: 90, rust: 56, eastline: 78, stoop: 70, bus: 36 };
const blocks = CITY.flatMap((row, y) => [...row].map((d, x) => {
  const rng = seeded(`${x}-${y}`), gang = Object.keys(HOMES).find((id) => HOMES[id][0] === x && HOMES[id][1] === y);
  const parts = [[0.25, 0.25], [1.05, 0.25], [0.25, 1.05], [1.05, 1.05]].filter(() => rng() < 0.85).map(([a, b]) => ({ a, b, h: TALL[d] * (0.35 + rng() * 0.75), lit: rng() }));
  return { x, y, d, home: gang, art: `city-${gang ?? d + ((x + 2 * y) % 3 + 1)}`, parts: parts.sort((p, q) => q.a + q.b - p.a - p.b) };
})).sort((a, b) => b.x + b.y - a.x - a.y);

function borders(c) {   // between districts
  c.strokeStyle = '#ece8df'; c.lineWidth = 2.5; c.setLineDash([8, 6]);
  CITY.forEach((row, y) => [...row].forEach((d, x) => {
    if (x < 7 && row[x + 1] !== d) { c.beginPath(); c.moveTo(...iso((x + 1) * U, y * U)); c.lineTo(...iso((x + 1) * U, (y + 1) * U)); c.stroke(); }
    if (y < 7 && CITY[y + 1][x] !== d) { c.beginPath(); c.moveTo(...iso(x * U, (y + 1) * U)); c.lineTo(...iso((x + 1) * U, (y + 1) * U)); c.stroke(); }
  }));
  c.setLineDash([]);
}

export function createCity({ owner, rank, grudges, fight = () => null, onPick }) {
  let picked = null, tags = [];
  const scene = {
    back: '#0b1520',
    bounds: () => [-8.6 * U * 32, -8.6 * U * 32 - 20, 8.6 * U * 32, 60],
    start: () => { const [x, y] = iso((HOMES.you[0] + 1.5) * U, (HOMES.you[1] + 0.5) * U); return { x, y, w: 8 * U * 36 }; },   // close to you; pinch out for the whole city
    draw(c, t) {
      fill(c, quad(-0.5, -0.5, 8 * U + 1, 8 * U + 1, -8), '#1c2027'); fill(c, quad(-0.5, -0.5, 8 * U + 1, 8 * U + 1), '#262a33');
      const own = owner();
      for (const b of blocks) { const id = own[`${b.x},${b.y}`]; fill(c, quad(b.x * U, b.y * U, U, U), shade(COLOURS[id], picked === id ? 1 : 0.62)); }
      borders(c);
      for (const b of blocks) {
        const id = own[`${b.x},${b.y}`], colour = COLOURS[id], x = b.x * U, y = b.y * U, on = picked === id, art = paint(b.art, colour, shade(colour, 0.75) + (b.home ? '26' : '52'));
        if (art) {
          const at = iso(x, y), w = art.width / 3, h = art.height / 3;
          if (on || id in grudges()) outlined(c, load(b.art), on ? CHOSEN : '#ff463c', at, t, 3);
          c.drawImage(art, at[0] - w / 2, at[1] + 16 - h, w, h);
        } else for (const p of b.home ? [{ a: 0.5, b: 0.5, h: TOPS[b.home], lit: 1, w: 1 }] : b.parts) {
          const w = p.w ?? 0.65;
          box(c, x + p.a, y + p.b, w, w, 0, p.h, [shade(colour, b.home ? 0.55 : 0.3), shade(colour, b.home ? 0.75 : 0.42), shade(colour, b.home ? 1 : 0.55)]);
          for (let z = 7; z < p.h - 5; z += 10) for (const k of [0.25, 0.6]) if ((z * 13 + k * 90 + p.lit * 97) % 10 < 4.5) {
            const q = iso(x + p.a + w * k, y + p.b, z); c.fillStyle = '#ffd58a'; c.fillRect(q[0], q[1] - 3, 3, 3);
          }
        }
        if (on && !art) { path(c, quad(x + 0.1, y + 0.1, U - 0.2, U - 0.2)); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); }
        if (!art && id in grudges()) { path(c, quad(x + 0.1, y + 0.1, U - 0.2, U - 0.2)); c.strokeStyle = `rgba(255,70,60,${0.65 + 0.35 * Math.sin(t * 4)})`; c.lineWidth = 4; c.stroke(); }
      }
      weather(c, t);
    },
    labels(c, toScreen, zoom) {
      tags = [];
      for (const [d, name] of Object.entries(DISTRICTS)) {
        const own = blocks.filter((b) => b.d === d), at = (k) => own.reduce((n, b) => n + b[k], 0) / own.length;
        const [px, py] = toScreen(iso((at('x') + 0.5) * U, (at('y') + 0.5) * U));
        c.font = `700 ${zoom > 0.75 ? 21 : 17}px 'Stardos Stencil', 'Courier Prime', serif`; c.textAlign = 'center'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = '#0b1520'; c.strokeText(name, px, py + 14); c.fillStyle = '#ece8df'; c.fillText(name, px, py + 14);
      }
      for (const [id, [x, y]] of Object.entries(HOMES)) {
        const [px, py] = toScreen(iso((x + 0.5) * U, (y + 0.5) * U, TOPS[id] + 4)), { name, place } = rank(id), anger = id in grudges();
        const text = zoom > 0.75 || id === 'you' || id === picked || id === fight() ? `#${place} ${name}` : `#${place}`;
        const at = plate(c, px, py, id === fight() ? `Turf fight: ${text}` : anger ? `! ${text}` : text, anger || id === fight() ? { back: '#a3271b', colour: '#fff' } : id === 'you' ? { back: '#e8b32c', colour: '#1b1509' } : {});
        tags.unshift({ id, at });
      }
    },
    tap([px, py], [sx, sy]) {
      const tag = tags.find(({ at: [x, y, w, h] }) => sx > x - 4 && sx < x + w + 4 && sy > y - 4 && sy < y + h + 4);
      const near = Object.entries(HOMES).sort(([, a], [, b]) => a[0] + a[1] - b[0] - b[1]).find(([id, [x, y]]) => inside(outline(x * U + 0.4, y * U + 0.4, 1.2, 1.2, TOPS[id] * 0.85), px, py));
      const [x, y] = tile(px, py).map((n) => Math.floor(n / U));
      picked = tag?.id ?? near?.[0] ?? owner()[`${x},${y}`] ?? null;
      onPick(picked);
    },
  };
  return { scene, pick(id) { picked = id; }, spot: (id) => iso(HOMES[id][0] * U, HOMES[id][1] * U) };
}
