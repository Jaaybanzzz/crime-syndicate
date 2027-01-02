// Where things stand on the block and who holds the city. No page and no clock here, so test.mjs can run it.
// The front corner of the block is 0,0. x runs along the right street, y along the left street. All footprints
// are square: that is what lets the drawing order be a simple sort on the distance of each middle point.
export const SIZE = { trap: 3, grow: 2, front: 2, stash: 2, workshop: 2, deli: 2, lookout: 2, barber: 2, clinic: 2, garage: 2, club: 2, motel: 2 };
// the Trap House level from which a building can be had; the others are there from the start
export const FROM = { workshop: 2, deli: 2, lookout: 3, barber: 3, motel: 3, clinic: 4, garage: 5, club: 6 };
const LAND = [{ trap: 1, w: 10, h: 10 }, { trap: 3, w: 13, h: 10 }, { trap: 5, w: 13, h: 13 }, { trap: 7, w: 16, h: 13 }, { trap: 9, w: 16, h: 16 }];
// Lots next door come on top of that: LOT tiles more along the right street (w) or the left one (h), at most LOTS on each side.
export const LOT = 3, LOTS = 2, MOST = 16 + LOT * LOTS;   // MOST: the widest it ever gets
export const land = (trap, lots = { w: 0, h: 0 }) => { const l = LAND.findLast((l) => l.trap <= trap); return { trap: l.trap, w: l.w + LOT * lots.w, h: l.h + LOT * lots.h }; };
export const nextLand = (trap) => LAND.find((l) => l.trap > trap) ?? null;

export const JUNK = [
  [5, 0, 'trash'], [0, 5, 'weeds'], [9, 6, 'car'], [6, 9, 'tires'], [8, 8, 'weeds'],
  [11, 1, 'tires'], [12, 5, 'trash'], [11, 8, 'car'],
  [1, 11, 'trash'], [5, 12, 'weeds'], [10, 11, 'tires'],
  [14, 2, 'car'], [15, 7, 'weeds'], [13, 11, 'trash'],
  [2, 14, 'car'], [8, 15, 'trash'], [14, 14, 'weeds'],
  [17, 3, 'tires'], [18, 9, 'trash'], [20, 14, 'car'], [3, 17, 'trash'], [9, 19, 'weeds'], [14, 18, 'tires'], [19, 19, 'weeds'],
].map(([x, y, kind]) => ({ x, y, kind }));
export const junkPay = (i) => 20 + 5 * i;

export const newLayout = () => ({ at: { trap: [3, 3] }, cleared: [], lots: { w: 0, h: 0 } });

const overlap = (a, as, b, bs) => Math.min(a + as, b + bs) - Math.max(a, b);
const clash = (x, y, s, ox, oy, os) => overlap(x, s, ox, os) > 0 && overlap(y, s, oy, os) > 0;
export const junkLeft = (layout, trap) => {
  const l = land(trap, layout.lots);
  return JUNK.map((j, i) => ({ ...j, i })).filter((j) => j.x < l.w && j.y < l.h && !layout.cleared.includes(j.i));
};
// junk under a building: the land grew, and junk moved, under saves that already had something there
export const buried = (layout, trap) => junkLeft(layout, trap).filter((j) => Object.entries(layout.at).some(([id, [x, y]]) => clash(x, y, SIZE[id], j.x, j.y, 1))).map((j) => j.i);
export function fits(layout, id, x, y, trap) {
  const s = SIZE[id], l = land(trap, layout.lots);
  if (x < 0 || y < 0 || x + s > l.w || y + s > l.h) return false;
  return !Object.entries(layout.at).some(([o, [ox, oy]]) => o !== id && clash(x, y, s, ox, oy, SIZE[o]))
    && !junkLeft(layout, trap).some((j) => clash(x, y, s, j.x, j.y, 1));
}
export function spots(layout, id, trap) {
  const l = land(trap, layout.lots), found = [];
  for (let x = 0; x < l.w; x++) for (let y = 0; y < l.h; y++) if (fits(layout, id, x, y, trap)) found.push([x, y]);
  return found.sort((a, b) => a[0] + a[1] - b[0] - b[1]);   // nearest the corner first
}

// Where the buildings that do not exist yet are offered: beside the Trap House rather than in front of it,
// so it stays in sight, with a way between them, then nearest the corner. Never on top of each other.
export function offers(layout, trap) {
  const plan = { ...layout, at: { ...layout.at } }, found = {}, [hx, hy] = layout.at.trap;
  const over = (id, [x, y]) => Math.max(0, overlap(x - y - SIZE[id], 2 * SIZE[id], hx - hy - SIZE.trap, 2 * SIZE.trap));   // how much of the Trap House's width on screen it shares
  for (const id in SIZE) {
    const tight = ([x, y]) => Object.entries(plan.at).some(([o, [ox, oy]]) => clash(x - 1, y - 1, SIZE[id] + 2, ox, oy, SIZE[o])) * 9;
    const spot = plan.at[id] || trap < (FROM[id] ?? 1) ? null : spots(plan, id, trap).sort((a, b) => over(id, a) + tight(a) - over(id, b) - tight(b))[0];
    if (spot) plan.at[id] = found[id] = spot;
  }
  return found;
}

// Neighbours help when their sides touch. A shared corner does not count.
export const PAIRS = { front: 'trap', grow: 'stash' };
export const BONUS = 0.1;
export function touching(layout, a, b) {
  const p = layout.at[a], q = layout.at[b];
  if (!p || !q) return false;
  const ox = overlap(p[0], SIZE[a], q[0], SIZE[b]), oy = overlap(p[1], SIZE[a], q[1], SIZE[b]);
  return (ox === 0 && oy > 0) || (oy === 0 && ox > 0);
}

export function seeded(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822519) + 1831565813 | 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
}
// A rival's block: always the same for the same gang and land.
export function rivalLayout(gang, lvl) {
  const layout = { at: {}, cleared: [] }, rng = seeded(gang);
  for (const id of ['trap', 'stash', 'front', 'grow']) {
    if (!lvl[id]) continue;
    const free = spots(layout, id, lvl.trap);
    if (free.length) layout.at[id] = free[Math.floor(rng() * free.length)];
  }
  return layout;
}

// The city: 8 by 8 blocks in six districts.
export const DISTRICTS = { D: 'The Docks', N: 'Ninth Street', G: 'Glass Heights', O: 'Old Town', C: 'Copper Hill', E: 'Eastline' };
export const CITY = ['DDDNNNGG', 'DDDNNNGG', 'DDOONNGG', 'DOOOONGG', 'DOOOOEEE', 'CCOOEEEE', 'CCCCEEEE', 'CCCCCEEE'];
export const HOMES = {
  you: [2, 4], quiet: [7, 3], velvet: [6, 0], glass: [7, 1], dock: [0, 0], lantern: [2, 1], low: [0, 3], ninth: [4, 1], night: [5, 2],
  mercer: [3, 3], corner: [3, 5], copper: [1, 6], rust: [3, 7], eastline: [6, 5], stoop: [5, 4], bus: [7, 7],
};
// Shares the 64 blocks out by power. Everyone keeps their home; the rest go to whoever is furthest
// behind their share, always the free block nearest their home.
export function turf(ranking) {
  const total = ranking.reduce((n, r) => n + r.power, 0), held = Object.fromEntries(ranking.map((r) => [r.id, 1]));
  const owner = Object.fromEntries(ranking.map((r) => [HOMES[r.id].join(), r.id]));
  const free = CITY.flatMap((row, y) => [...row].map((_, x) => [x, y])).filter((b) => !owner[b.join()]);
  while (free.length) {
    const r = ranking.reduce((best, r) => (r.power / total * 64 - held[r.id] > best.power / total * 64 - held[best.id] ? r : best));
    const [hx, hy] = HOMES[r.id], far = (b) => Math.hypot(b[0] - hx, b[1] - hy);
    const i = free.reduce((best, b, k) => (far(b) < far(free[best]) ? k : best), 0);
    owner[free[i].join()] = r.id;
    held[r.id]++;
    free.splice(i, 1);
  }
  return { owner, held };
}

export function parseLayout(l) {
  const pair = (p) => Array.isArray(p) && p.length === 2 && p.every((n) => Number.isInteger(n) && n >= 0 && n < MOST);
  const lots = (n) => n && ['w', 'h'].every((k) => Number.isInteger(n[k]) && n[k] >= 0 && n[k] <= LOTS);
  return l && l.at && Array.isArray(l.cleared) && l.cleared.every((i) => i in JUNK) && l.at.trap && Object.entries(l.at).every(([id, p]) => id in SIZE && pair(p)) && (l.lots === undefined || lots(l.lots))
    ? { lots: { w: 0, h: 0 }, ...l } : null;   // no lots: a save from before they were for sale
}
