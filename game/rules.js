// Game rules only: no page, no clock of its own, so test.mjs can run them.
import { SIZE, PAIRS, BONUS, newLayout, parseLayout, fits, spots, touching, junkLeft, junkPay, buried } from '../map/layout.js?v=1798833180';
import { CHARACTERS, HANDS, TREES } from './characters.js?v=1798833180';
export const MAX_LEVEL = 10;
const HOUR = 3600000;
export const PRICE = 6;   // low enough that selling alone does not keep the Car Wash full: robbing has to be worth it
export const BUILDINGS = {
  trap:  { name: 'Trap House',  cost: (l) => 1500 * 1.9 ** (l - 1), secs: (l) => 60 * 1.8 ** (l - 1) },
  grow:  { name: 'Grow House',  cost: (l) => 100 * 2.15 ** l, secs: (l) => 10 * 1.8 ** l },
  front: { name: 'Car Wash',    cost: (l) => 150 * 2.15 ** l, secs: (l) => 10 * 1.8 ** l },
  stash: { name: 'Safehouse',   cost: (l) => 200 * 2.15 ** l, secs: (l) => 10 * 1.8 ** l },
};

const perMinute = (base, l) => (l ? base * 1.4 ** (l - 1) : 0);
export const growRate = (l) => perMinute(12, l);
export const washRate = (l) => perMinute(200, l);
export const washRoom = (l) => Math.floor(washRate(l) * 30);
export const caps = (l) => {
  const grow = 1.9 ** l;
  return { product: Math.floor(100 * grow), weapons: Math.floor(50 * grow), dirty: Math.floor(1000 * grow), clean: Math.floor(1000 * grow) };
};

// Capos and bosses change numbers: 1.1 is 10% more. What is in LEADS only counts on a robbery that capo leads; the rest helps as soon as the capo has joined.
export const LEADS = ['attack', 'loot', 'back', 'respect'];
const sum = (list, what) => list.reduce((n, [, w, by]) => (w === what ? n + by : n), 0);
const traits = Object.fromEntries(Object.entries(CHARACTERS).map(([id, c]) => [id, [c.bonus, ...c.pros, ...c.cons]]));
const bossEdge = (gang, what) => 1 + sum(traits[gang], what);
export function edge(s, what, leader) {
  let n = 1;
  for (const id of leader ? [leader] : Object.keys(CAPOS)) if (s.capos[id]) {
    n += sum(traits[id], what);
    for (const tree of CHARACTERS[id].trees) n += sum(TREES[tree].skills.slice(0, s.skills[id][tree]), what);
  }
  return n;
}

// Every level after the first gives a skill point: at the top level that is enough for both trees and the signature skill.
const noSkills = () => Object.fromEntries(Object.keys(CAPOS).map((id) => [id, { ...Object.fromEntries(CHARACTERS[id].trees.map((t) => [t, 0])), signature: 0 }]));
const spent = (skills) => Object.values(skills).reduce((a, b) => a + b);
export const skillPoints = (s, id) => Math.max(0, s.capos[id] - 1) - spent(s.skills[id]);
export function skillBlocked(s, id, tree) {
  const has = s.skills[id];
  if (has[tree] >= (tree === 'signature' ? 1 : TREES[tree].skills.length)) return 'done';
  if (tree === 'signature' && !CHARACTERS[id].trees.some((t) => has[t] === TREES[t].skills.length)) return 'tree';   // one whole tree first
  return skillPoints(s, id) < 1 ? 'points' : null;
}
export function learn(s, id, tree) {
  if (skillBlocked(s, id, tree)) return false;
  s.skills[id][tree]++;
  return true;
}
// A save whose skills do not add up, or from before they changed, gets its points back instead of being lost.
function parseSkills(s) {
  const blank = noSkills();
  for (const id in blank) {
    const got = s.skills?.[id], keys = Object.keys(blank[id]);
    if (!got || keys.some((k) => !Number.isInteger(got[k]) || got[k] < 0 || got[k] > (TREES[k]?.skills.length ?? 1))) continue;
    const kept = Object.fromEntries(keys.map((k) => [k, got[k]]));
    if (spent(kept) <= Math.max(0, s.capos[id] - 1)) blank[id] = kept;
  }
  return blank;
}

const scaled = (c, by) => Object.fromEntries(Object.entries(c).map(([k, n]) => [k, Math.floor(n * by + 1e-6)]));
export const room = (s) => scaled(caps(s.lvl.stash), edge(s, 'store'));
export const gangRoom = (s, gang) => scaled(caps(s.gangs[gang].lvl.stash), bossEdge(gang, 'store'));

// Where things stand. Two pairs of buildings help each other when their sides touch.
export const helped = (s, id) => !!(PAIRS[id] && s.lvl[id] && s.lvl[PAIRS[id]] && touching(s.layout, id, PAIRS[id]));
const help = (s, id) => (helped(s, id) ? 1 + BONUS : 1);
export const growNow = (s) => growRate(s.lvl.grow) * help(s, 'grow') * edge(s, 'make');
export const washNow = (s) => washRate(s.lvl.front) * help(s, 'front') * edge(s, 'wash');
export function place(s, id, spot) {
  if (!spot || !fits(s.layout, id, ...spot, s.lvl.trap)) return false;
  s.layout.at[id] = [...spot];
  return true;
}
// Gives every building a spot it may stand on: for saves from before there was a map, and for spots that are no longer free.
export function settle(s) {
  const was = parseLayout(s.layout) ?? newLayout(), { at } = was;
  s.layout = { at: {}, cleared: [...was.cleared, ...buried(was, s.lvl.trap)] };
  for (const id in SIZE) if (s.lvl[id] || job(s, id)) place(s, id, at[id]) || place(s, id, spots(s.layout, id, s.lvl.trap)[0]);
  return s;
}
export const junkWorth = (s, i) => Math.max(0, Math.min(junkPay(i), Math.floor(room(s).dirty - s.res.dirty)));
// Returns the dirty cash found in it, or null when that junk is not there.
export function clearJunk(s, i) {
  if (!junkLeft(s.layout, s.lvl.trap).some((j) => j.i === i)) return null;
  const found = junkWorth(s, i);
  s.res.dirty += found;
  s.layout.cleared.push(i);
  return found;
}

export const cost = (id, l) => Math.round(BUILDINGS[id].cost(l));
export const price = (s, id) => Math.round(cost(id, s.lvl[id]) * edge(s, 'cost'));   // what this player pays for the next level
export const buildMs = (id, l) => Math.round(BUILDINGS[id].secs(l)) * 1000;

// Right hands do the upgrading. s.hands holds who works for the player: null when free, or the job { id, end, ms }, where id is a building or a capo.
const TRADE = 0.75;   // in their own trade a job takes a quarter less time
export const trainMs = (l) => Math.round(15 * 1.8 ** l) * 1000;
export function job(s, id) {
  for (const hand in s.hands) if (s.hands[hand]?.id === id) return { hand, ...s.hands[hand] };
  return null;
}
export const jobMs = (s, id, hand) => Math.round((id in BUILDINGS ? buildMs(id, s.lvl[id]) : trainMs(s.capos[id])) * (HANDS[hand]?.does.includes(id) ? TRADE : 1));
export const freeHands = (s) => Object.keys(s.hands).filter((hand) => !s.hands[hand]);
export const bestHand = (s, id) => freeHands(s).sort((a, b) => jobMs(s, id, a) - jobMs(s, id, b))[0];
const start = (s, id, hand) => { const ms = jobMs(s, id, hand); s.hands[hand] = { id, end: s.t + ms, ms }; };
export function hireBlocked(s, hand) {
  const { respect, cost } = HANDS[hand];
  return hand in s.hands ? 'hired' : s.res.respect < respect ? 'respect' : cost > room(s).dirty ? 'storage' : cost > s.res.dirty ? 'cash' : null;
}
export function hire(s, hand) {
  if (hireBlocked(s, hand)) return false;
  s.res.dirty -= HANDS[hand].cost;
  s.hands[hand] = null;
  return true;
}

// Simulated rivals. Starting levels: Trap House, Grow House, Car Wash, Safehouse.
export const GANGS = {
  quiet:   { name: 'The Quiet Table',      boss: 'Mother Vance',   start: [9, 9, 8, 9] },
  velvet:  { name: 'The Velvet Ledger',    boss: 'Silk Okafor',    start: [8, 8, 8, 7] },
  dock:    { name: 'Dockside Kings',       boss: 'Anchor Ruiz',    start: [8, 7, 6, 7] },
  ninth:   { name: 'Ninth Street Union',   boss: 'Big Delroy',     start: [7, 6, 7, 6] },
  glass:   { name: 'Glass Avenue',         boss: 'Chandelier',     start: [6, 6, 5, 6] },
  mercer:  { name: 'Saint Mercer Crew',    boss: 'Deacon Pike',    start: [6, 5, 5, 5] },
  night:   { name: 'The Night Shift',      boss: 'Three A.M.',     start: [5, 5, 4, 4] },
  eastline:{ name: 'Eastline Outfit',      boss: 'Tolls Marchetti', start: [5, 3, 4, 4] },
  copper:  { name: 'Copper Hill Boys',     boss: 'Penny Lowe',     start: [4, 4, 3, 3] },
  rust:    { name: 'Rust Social Club',     boss: 'Uncle Hinge',    start: [3, 3, 3, 3] },
  lantern: { name: 'Lantern Row',          boss: 'Wick Tran',      start: [3, 2, 2, 3] },
  low:     { name: 'Low Tide',             boss: 'Barnacle',       start: [2, 2, 2, 1] },
  corner:  { name: 'Corner Store Cartel',  boss: 'Two-for-One',    start: [2, 1, 1, 2] },
  stoop:   { name: 'The Stoop',            boss: 'Lil Banister',   start: [1, 1, 1, 1] },
  bus:     { name: 'Bus Stop Bandits',     boss: 'Transfer',       start: [1, 1, 0, 0] },
};
const newGangs = () => Object.fromEntries(Object.entries(GANGS).map(([id, g], i) => {
  const [trap, grow, front, stash] = g.start, c = caps(stash), full = 0.3 + (i * 7 % 6) / 10;   // 30 to 80% full
  const res = Object.fromEntries(Object.entries(c).map(([k, cap]) => [k, Math.floor(cap * full)]));
  return [id, { lvl: { trap, grow, front, stash }, res: { ...res, respect: 0 } }];
}));

export const power = (who) => who.lvl.trap * 100 + (who.lvl.grow + who.lvl.front + who.lvl.stash) * 40 + Math.floor(who.res.respect);

// Capos lead the crew. Respect unlocks them, dirty cash pays them.
export const CAPOS = {
  brass:   { name: 'Mika Brass',  perk: 'Hits 25% harder.',               respect: 0 },
  fingers: { name: 'Sal Fingers', perk: 'Takes 50% more loot.',           respect: 40 },
  echo:    { name: 'Echo',        perk: 'Brings half the crew straight back.', respect: 150 },
};
export const crewMax = (trap) => Math.round(10 * 1.25 ** (trap - 1));
export const capoCost = (l) => Math.round(400 * 1.9 ** l);
export function capoBlocked(s, id) {
  const l = s.capos[id];
  if (l >= MAX_LEVEL) return 'max';
  if (s.res.respect < CAPOS[id].respect) return 'respect';
  if (l >= s.lvl.trap) return 'locked';
  if (job(s, id)) return 'going';
  if (l && !freeHands(s).length) return 'busy';
  if (capoCost(l) > room(s).dirty) return 'storage';
  if (capoCost(l) > s.res.dirty) return 'cash';
  return null;
}
// A new capo joins at once. Training one is a job for a right hand; the capo can still lead meanwhile.
export function payCapo(s, id, hand = bestHand(s, id)) {
  if (capoBlocked(s, id) || (s.capos[id] && s.hands[hand] !== null)) return false;
  s.res.dirty -= capoCost(s.capos[id]);
  if (s.capos[id]) start(s, id, hand); else s.capos[id] = 1;
  return true;
}

// Fights: one number against another. Cubed, so a split-up crew never beats sending everyone at once.
const guard = (who) => 9 * 1.342 ** ((who.lvl.trap + who.lvl.stash) / 2 - 1);
const odds = (attack, defence) => Math.min(0.95, attack ** 3 / (attack ** 3 + defence ** 3));
const DAY = 24 * HOUR;
export const rainReady = (s, capo) => capo === 'brass' && s.skills.brass.signature > 0 && s.t >= s.rain;   // Brass Rain
export const robOdds = (s, gang, capo, crew) => odds(crew * (1 + 0.1 * (s.capos[capo] - 1)) * edge(s, 'attack', capo) * (rainReady(s, capo) ? 2 : 1), guard(s.gangs[gang]) * bossEdge(gang, 'guard'));

// A share of product and dirty cash, as far as the player has room. Clean cash is always safe.
function haul(from, s, share) {
  const c = room(s), got = {};
  for (const k of ['product', 'dirty']) got[k] = Math.max(0, Math.min(Math.floor(from.res[k] * share), Math.floor(c[k] - s.res[k])));
  return got;
}
function move(from, to, got) {
  for (const k in got) { from.res[k] -= got[k]; to.res[k] += got[k]; }
}
export const robLoot = (s, gang, capo) => haul(s.gangs[gang], s, 0.4 * edge(s, 'loot', capo));

// Returns what happened, or null when this job cannot be sent.
export function rob(s, gang, capo, crew, rng = Math.random) {
  const g = s.gangs[gang];
  if (!g || !s.capos[capo] || !Number.isInteger(crew) || crew < 1 || crew > s.crew) return null;
  const won = rng() < robOdds(s, gang, capo, crew), revenge = gang in s.grudges;
  if (rainReady(s, capo)) s.rain = s.t + DAY;
  const signature = s.skills[capo].signature > 0, safe = !won && capo === 'echo' && signature;   // Gone Already
  s.crew -= crew - (safe ? crew : Math.floor(crew * (edge(s, 'back', capo) - 1) + 1e-6));
  if (!won) {
    const some = capo === 'fingers' && signature ? haul(g, s, 0.1) : {};   // Sticky Fingers
    move(g, s, some);
    return { won, gang, revenge, safe, ...some };
  }
  const loot = robLoot(s, gang, capo);
  move(g, s, loot);
  const respect = Math.max(1, Math.round((5 + 3 * (g.lvl.trap - s.lvl.trap)) * edge(s, 'respect', capo))) * (revenge ? 2 : 1);
  s.res.respect += respect;
  delete s.grudges[gang];
  return { won, gang, revenge, respect, ...loot };
}

const EARNS = { product: 'make', dirty: 'sell', clean: 'wash' };
// Whose crew rests less comes around more often.
function pick(gangs, rng) {
  const often = (id) => bossEdge(id, 'heal') * bossEdge(id, 'back');
  let n = rng() * gangs.reduce((sum, id) => sum + often(id), 0);
  return gangs.find((id) => (n -= often(id)) < 0) ?? gangs.at(-1);
}
// Once an hour every gang rolls: earn, grow, gain respect. Then one of them may come for the player.
function rollHour(s, rng) {
  for (const [id, g] of Object.entries(s.gangs)) {
    if (rng() < 0.7) for (const [k, cap] of Object.entries(gangRoom(s, id))) g.res[k] = Math.min(cap, Math.floor(g.res[k] + cap * (0.1 + 0.15 * rng()) * bossEdge(id, EARNS[k])));
    if (rng() < 0.1 / g.lvl.trap / bossEdge(id, 'cost')) {
      const behind = ['grow', 'front', 'stash'].filter((id) => g.lvl[id] < g.lvl.trap);
      if (behind.length) g.lvl[behind[Math.floor(rng() * behind.length)]]++;
      else if (g.lvl.trap < MAX_LEVEL) g.lvl.trap++;
    }
    if (rng() < 0.15) g.res.respect += Math.round((1 + Math.floor(rng() * g.lvl.trap)) * bossEdge(id, 'respect'));
  }
  if (s.lvl.trap < 2 || rng() >= 0.15) return null;   // new players are left alone
  const near = Object.keys(s.gangs).filter((id) => Math.abs(s.gangs[id].lvl.trap - s.lvl.trap) <= 2);
  if (!near.length) return null;
  const gang = pick(near, rng);
  if (s.res.product * 0.2 < 1 && s.res.dirty * 0.2 < 1) return null;   // nothing worth taking
  return rng() < odds(guard(s.gangs[gang]) * bossEdge(gang, 'attack'), guard(s) * edge(s, 'guard')) ? takeFromPlayer(s, gang) : { gang, won: false };
}
function takeFromPlayer(s, gang) {
  const g = s.gangs[gang], share = 0.2 * bossEdge(gang, 'loot');
  const got = { product: Math.floor(s.res.product * share), dirty: Math.floor(s.res.dirty * share) };   // what the gang has no room for is gone
  move(s, g, got);
  for (const [k, cap] of Object.entries(gangRoom(s, gang))) g.res[k] = Math.min(cap, g.res[k]);
  const was = s.grudges[gang] ?? { product: 0, dirty: 0 };
  delete s.grudges[gang];   // so it goes back in as the newest
  s.grudges[gang] = { product: was.product + got.product, dirty: was.dirty + got.dirty };
  return { gang, won: true, ...got };
}

// The guided start's own raid: it always lands, and the crew is ready to answer.
export function raid(s, gang) {
  takeFromPlayer(s, gang);
  s.crew = crewMax(s.lvl.trap);
}

export const bonus = (s) => Math.round(room(s).clean * 0.15);
// Later days only, so setting the clock back does not pay twice.
export const bonusReady = (s, day) => s.guide === null && day > s.bonusDay;
export function takeBonus(s, day) {
  if (!bonusReady(s, day) || s.res.clean + bonus(s) > room(s).clean) return false;
  s.res.clean += bonus(s);
  s.bonusDay = day;
  return true;
}

// Strongest first. The player wins ties.
export const ranking = (s) => [{ id: 'you', power: power(s), trap: s.lvl.trap },
  ...Object.entries(s.gangs).map(([id, g]) => ({ id, power: power(g), trap: g.lvl.trap }))].sort((a, b) => b.power - a.power);

export const newGame = (now) => ({
  v: 1, t: now,
  res: { product: 0, weapons: 0, dirty: 0, clean: 500, respect: 0 },
  lvl: { trap: 1, grow: 0, front: 0, stash: 0 },
  layout: newLayout(),   // where each building stands, and which junk is gone
  washing: 0,      // dirty cash sitting in the front
  hands: { toolbox: null },   // the right hands who work for you, and what each is doing
  gangs: newGangs(),
  nextRoll: now + HOUR,   // when the gangs roll next
  crew: crewMax(1),
  capos: { brass: 1, fingers: 0, echo: 0 },   // levels, 0 = not recruited
  skills: noSkills(),   // capo -> how many skills of each tree, and the signature skill
  rain: 0,         // when Brass Rain is ready again
  guide: 0,        // step of the guided start, null when it is over
  bonusDay: '',    // last day the daily bonus was taken, as 2027-01-31
  grudges: {},     // gang id -> what it took from you; newest last
});

export const crewMinutes = (s) => 30 / edge(s, 'heal');   // how long an empty crew rests
function run(s, minutes) {
  const c = room(s);
  s.res.product = Math.min(c.product, s.res.product + growNow(s) * minutes);
  const washed = Math.min(s.washing, washNow(s) * minutes, c.clean - s.res.clean);
  s.washing -= washed;
  const emptied = washed > 0 && s.washing === 0;
  s.res.clean += washed;
  const most = crewMax(s.lvl.trap);
  s.crew = Math.min(most, s.crew + most / crewMinutes(s) * minutes);
  return emptied;
}

// Brings the game up to now. Returns what happened on the way: { type: 'built' | 'trained' | 'washed' | 'raid' }.
export function advance(s, now, rng = Math.random) {
  if (now < s.t) {   // the device clock was set back: keep what is left of every job, lose nothing
    for (const j of Object.values(s.hands)) if (j) j.end -= s.t - now;
    s.nextRoll -= s.t - now;
    s.rain = Math.max(0, s.rain - (s.t - now));
    s.t = now;
    return [];
  }
  // stop at every finished job and every hourly roll, so each only counts from that moment on
  const events = [];
  do {
    const next = Math.min(now, s.nextRoll, ...Object.values(s.hands).map((j) => j?.end ?? Infinity));
    if (run(s, (next - s.t) / 60000)) events.push({ type: 'washed' });
    s.t = next;
    for (const [hand, j] of Object.entries(s.hands)) if (j && j.end <= next) {
      const built = j.id in BUILDINGS;
      (built ? s.lvl : s.capos)[j.id]++;
      s.hands[hand] = null;
      events.push({ type: built ? 'built' : 'trained', id: j.id, hand });
    }
    if (s.nextRoll <= next) {
      const happened = rollHour(s, rng);
      if (happened) events.push({ type: 'raid', ...happened });
      s.nextRoll += HOUR;
    }
  } while (s.t < now);
  return events;
}

// What will finish while the player is away. Raids are dice, so those cannot be known.
// shortcut: counts washing at today's speed, so it comes late when the Car Wash itself is being upgraded
export function upcoming(s) {
  const soon = Object.entries(s.hands).filter(([, j]) => j).map(([hand, { id, end }]) => ({ type: id in BUILDINGS ? 'built' : 'trained', id, hand, at: end }));
  if (s.washing > 0 && s.washing <= room(s).clean - s.res.clean) soon.push({ type: 'washed', at: s.t + s.washing / washNow(s) * 60000 });
  return soon;
}

// Why an upgrade is not possible right now, or null when it is.
export function blocked(s, id) {
  const l = s.lvl[id];
  if (l >= MAX_LEVEL) return 'max';
  if (id !== 'trap' && l >= s.lvl.trap) return 'locked';
  if (job(s, id)) return 'going';
  if (!freeHands(s).length) return 'busy';
  if (price(s, id) > room(s).clean) return 'storage';
  if (price(s, id) > s.res.clean) return 'cash';
  return null;
}

// A new building goes on the given spot, or on the first free one.
export function upgrade(s, id, spot, hand = bestHand(s, id)) {
  if (blocked(s, id) || s.hands[hand] !== null) return false;
  if (!s.layout.at[id] && !place(s, id, spot ?? spots(s.layout, id, s.lvl.trap)[0])) return false;
  s.res.clean -= price(s, id);
  start(s, id, hand);
  return true;
}

const sellPrice = (s) => PRICE * edge(s, 'sell');
export const sellable = (s) => Math.min(Math.floor(s.res.product), Math.floor((room(s).dirty - s.res.dirty) / sellPrice(s)));
export const sellWorth = (s) => Math.floor(sellable(s) * sellPrice(s) + 1e-6);
export function sell(s) {
  const n = sellable(s);
  s.res.dirty += sellWorth(s);
  s.res.product -= n;
  return n;
}

export const loadable = (s) => Math.floor(Math.min(s.res.dirty, washRoom(s.lvl.front) - s.washing));
export function loadWash(s) {
  const n = Math.max(0, loadable(s));
  s.res.dirty -= n;
  s.washing += n;
  return n;
}

// Returns the saved game, or null when the text is not a usable save.
export function parseSave(text) {
  try {
    const s = JSON.parse(text), blank = newGame(0);
    s.nextRoll ??= s.t + HOUR; s.crew ??= crewMax(s.lvl.trap); s.capos ??= blank.capos; s.rain ??= 0; s.grudges ??= {}; s.bonusDay ??= ''; if (s.guide === undefined) s.guide = null;
    s.hands ??= { toolbox: s.build ? { ...s.build, ms: buildMs(s.build.id, s.lvl[s.build.id]) } : null };
    delete s.build;   // saves from before these existed
    const whole = (got, want) => Object.keys(want).every((k) => Number.isFinite(got[k]) && got[k] >= 0);
    const ok = s.v === 1 && Number.isFinite(s.t) && Number.isFinite(s.washing) && Number.isFinite(s.nextRoll) && Number.isFinite(s.crew) && Number.isFinite(s.rain) && typeof s.bonusDay === 'string' && (s.guide === null || (Number.isInteger(s.guide) && s.guide >= 0 && s.guide < 8)) && whole(s.capos, blank.capos)
      && Object.entries(s.grudges).every(([id, took]) => id in GANGS && whole(took, { product: 0, dirty: 0 })) && whole(s.res, blank.res) && whole(s.lvl, blank.lvl)
      && 'toolbox' in s.hands && Object.entries(s.hands).every(([hand, j]) => hand in HANDS && (j === null || ((j.id in BUILDINGS || j.id in CAPOS) && Number.isFinite(j.end) && j.ms > 0)));
    if (!ok) return null;
    s.skills = parseSkills(s);
    s.gangs = Object.fromEntries(Object.entries(blank.gangs).map(([id, g]) => [id, s.gangs?.[id] ?? g]));   // gangs added since this save join now
    return Object.values(s.gangs).every((g) => whole(g.res, blank.res) && whole(g.lvl, blank.lvl)) ? settle(s) : null;
  } catch { return null; }
}
