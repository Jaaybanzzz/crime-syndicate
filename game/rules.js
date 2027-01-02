// Game rules only: no page, no clock of its own, so test.mjs can run them.
import { SIZE, FROM, LOTS, PAIRS, BONUS, newLayout, parseLayout, fits, spots, touching, junkLeft, junkPay, buried } from '../map/layout.js?v=1798904575';
import { CHARACTERS, HANDS, SOLDIERS, TREES } from './characters.js?v=1798904575';
import { STORIES } from './stories.js?v=1798904575';
export const MAX_LEVEL = 10;
const HOUR = 3600000;
export const PRICE = 6;   // low enough that selling alone does not keep the Car Wash full: robbing has to be worth it
export const BUILDINGS = {
  trap:  { name: 'Trap House',  cost: (l) => 1500 * 1.9 ** (l - 1), secs: (l) => 60 * 1.8 ** (l - 1) },
  grow:  { name: 'Grow House',  cost: (l) => 100 * 2.15 ** l, secs: (l) => 10 * 1.8 ** l },
  front: { name: 'Car Wash',    cost: (l) => 150 * 2.15 ** l, secs: (l) => 10 * 1.8 ** l },
  stash: { name: 'Safehouse',   cost: (l) => 200 * 2.15 ** l, secs: (l) => 10 * 1.8 ** l },
  // not needed to get ahead, so cheaper the higher they go
  workshop: { name: 'Gun Workshop', cost: (l) => 200 * 1.9 ** l, secs: (l) => 12 * 1.8 ** l },
  deli:     { name: 'Corner Store', cost: (l) => 200 * 1.9 ** l, secs: (l) => 12 * 1.8 ** l },
  lookout:  { name: 'Lookout',      cost: (l) => 250 * 1.9 ** l, secs: (l) => 12 * 1.8 ** l },
  barber:   { name: 'Barber Shop',  cost: (l) => 350 * 1.9 ** l, secs: (l) => 12 * 1.8 ** l },
  motel:    { name: 'Motel',        cost: (l) => 300 * 1.9 ** l, secs: (l) => 12 * 1.8 ** l },
  clinic:   { name: 'Clinic',       cost: (l) => 300 * 1.9 ** l, secs: (l) => 12 * 1.8 ** l },
  garage:   { name: 'Garage',       cost: (l) => 350 * 1.9 ** l, secs: (l) => 12 * 1.8 ** l },
  club:     { name: 'Club',         cost: (l) => 600 * 1.9 ** l, secs: (l) => 12 * 1.8 ** l },
};

const perMinute = (base, l) => (l ? base * 1.4 ** (l - 1) : 0);
export const growRate = (l) => perMinute(12, l);
export const washRate = (l) => perMinute(200, l);
export const washRoom = (l) => Math.floor(washRate(l) * 30);
export const gunRate = (l) => perMinute(0.1, l);
export const motelRate = (l) => perMinute(24, l);   // dirty cash, about a third of what a Grow House of that level brings in
// Fronts that earn: clean cash a minute at level 1, and respect a day for every level.
export const FRONTS = { deli: { cash: 4, respect: 1 }, barber: { cash: 6, respect: 1 }, club: { cash: 12, respect: 2 } };
export const frontCash = (id, l) => perMinute(FRONTS[id].cash, l);
export const frontRespect = (id, l) => FRONTS[id].respect * l;
// How much stronger, safer or faster a building makes things: 1.1 is 10% more.
export const defence = (l) => 1 + 0.06 * l;      // Lookout: strength of the block when it is raided
export const lossCut = (l) => 1 - 0.04 * l;      // Lookout: what a raid still takes
export const clinicSpeed = (l) => 1 + 0.06 * l;  // Clinic: how fast the crew rests
export const garageLoad = (l) => 1 + 0.05 * l;   // Garage: loot from a robbery
export const caps = (l) => {
  const grow = 1.9 ** l;
  return { product: Math.floor(100 * grow), weapons: Math.floor(50 * grow), dirty: Math.floor(1000 * grow), clean: Math.floor(1000 * grow) };
};

// Capos and bosses change numbers: 1.1 is 10% more. What is in LEADS only counts on a robbery that capo leads; the rest helps as soon as the capo has joined.
export const LEADS = ['attack', 'loot', 'back', 'respect'];
const sum = (list, what) => list.reduce((n, [, w, by]) => (w === what ? n + by : n), 0);
const traits = Object.fromEntries(Object.entries(CHARACTERS).map(([id, c]) => [id, [c.bonus, ...c.pros, ...c.cons]]));
const bossEdge = (gang, what) => 1 + sum(traits[gang], what);
// along: the named soldiers who go with that capo.
export function edge(s, what, leader, along = []) {
  let n = 1 + sum(blockGives(s), what);
  if (leader) {
    for (const [slot, g] of Object.entries(GEAR)) for (const [w, by] of g.gives) if (w === what) n += by * s.ups[`${leader}-${slot}`];
    if (what === 'attack') n += DRILLS.gym.by * s.ups.gym;
    if (what === 'attack' || what === 'loot') n += mood(s.loyal[leader]).by;
    for (const id of along) if (SOLDIERS[id].trait[0] === what) n += traitNow(s, id);
  }
  for (const id of leader ? [leader] : Object.keys(CAPOS)) if (s.capos[id]) {
    n += sum(traits[id], what);
    for (const tree of CHARACTERS[id].trees) n += sum(TREES[tree].skills.slice(0, s.skills[id][tree]), what);
  }
  return n;
}

// What the player made of the block: the choice at level 5 of each building, the lots next door and the street. Counts for everything, whoever leads.
export const PICK_AT = 5;
export const PICKS = {
  trap:     [{ name: 'War room',        icon: 'weapons', gives: ['attack', 0.08] },  { name: 'Open house',     icon: 'respect', gives: ['respect', 0.2] }],
  grow:     [{ name: 'More racks',      icon: 'product', gives: ['make', 0.12] },    { name: 'Top shelf',      icon: 'dirty',   gives: ['sell', 0.1] }],
  front:    [{ name: 'Second lane',     icon: 'clean',   gives: ['wash', 0.12] },    { name: 'Quiet books',    icon: 'news',    gives: ['cost', -0.04] }],
  stash:    [{ name: 'Deep cellar',     icon: 'product', gives: ['store', 0.15] },   { name: 'Steel door',     icon: 'vest',    gives: ['guard', 0.15] }],
  workshop: [{ name: 'Night shift',     icon: 'weapons', gives: ['guns', 0.3] },     { name: 'Custom work',    icon: 'target',  gives: ['attack', 0.05] }],
  deli:     [{ name: 'Open all night',  icon: 'clean',   gives: ['earn', 0.15] },    { name: 'Gossip counter', icon: 'news',    gives: ['guard', 0.08] }],
  lookout:  [{ name: 'Cameras',         icon: 'target',  gives: ['guard', 0.12] },   { name: 'Scouts',         icon: 'rob',     gives: ['loot', 0.08] }],
  barber:   [{ name: 'VIP chair',       icon: 'clean',   gives: ['earn', 0.15] },    { name: 'Fresh fades',    icon: 'respect', gives: ['respect', 0.12] }],
  motel:    [{ name: 'Rooms by the hour', icon: 'dirty', gives: ['rooms', 0.2] },   { name: 'Pillow talk',    icon: 'news',    gives: ['loot', 0.08] }],
  clinic:   [{ name: 'Night doctor',    icon: 'crew',    gives: ['heal', 0.15] },    { name: 'House calls',    icon: 'vest',    gives: ['risk', -0.2] }],
  garage:   [{ name: 'Big vans',        icon: 'dirty',   gives: ['loot', 0.1] },     { name: 'Fast cars',      icon: 'car',     gives: ['back', 0.08] }],
  club:     [{ name: 'Bottle service',  icon: 'clean',   gives: ['earn', 0.2] },     { name: 'Guest list',     icon: 'respect', gives: ['respect', 0.2] }],
};
export const canPick = (s, id) => s.lvl[id] >= PICK_AT && !(id in s.picks);
export function choose(s, id, i) {
  if (!canPick(s, id) || !PICKS[id][i]) return false;
  s.picks[id] = i;
  return true;
}
// The two sides of the block. Every next lot costs more and needs a higher Trap House, whichever side it is on. Paid in clean cash, yours at once.
export const SIDES = { w: { name: 'Parking lot', street: 'right', gives: ['store', 0.06] }, h: { name: 'Ball court', street: 'left', gives: ['heal', 0.06] } };
const DEEDS = [{ needs: 2, cost: 1200 }, { needs: 4, cost: 5000 }, { needs: 6, cost: 16000 }, { needs: 8, cost: 50000 }];
export const lotsHad = (s) => s.layout.lots.w + s.layout.lots.h;
export const nextLot = (s) => DEEDS[lotsHad(s)] ?? null;
export function lotBlocked(s, side) {
  if (s.layout.lots[side] >= LOTS) return 'max';
  const { needs, cost } = nextLot(s);
  return needs > s.lvl.trap ? 'locked' : cost > room(s).clean ? 'storage' : cost > s.res.clean ? 'cash' : null;
}
export function buyLot(s, side) {
  if (!SIDES[side] || lotBlocked(s, side)) return false;
  s.res.clean -= nextLot(s).cost;
  s.layout.lots[side]++;
  return true;
}
// The street. Its levels are in s.ups, with the crew upgrades: the same kind of job, paid in dirty cash.
export const STREET = {
  lights:  { name: 'Street lights', icon: 'lights',  gives: [['wash', 0.03], ['earn', 0.06]] },
  walls:   { name: 'Walls',         icon: 'walls',   gives: [['guard', 0.04]] },
  corners: { name: 'Corner boys',   icon: 'corners', gives: [['sell', 0.02]] },
};
const blockGives = (s) => [
  ...Object.entries(s.picks).map(([id, i]) => ['', ...PICKS[id][i].gives]),
  ...Object.entries(SIDES).map(([side, { gives: [what, by] }]) => ['', what, by * s.layout.lots[side]]),
  ...Object.entries(STREET).flatMap(([id, { gives }]) => gives.map(([what, by]) => ['', what, by * s.ups[id]])),
  ...parked(s).map((gang) => ['', ...RACES[gang].gives]),
];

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
const fronts = (s, what) => Object.keys(FRONTS).reduce((n, id) => n + what(id, s.lvl[id]), 0);
export const frontsNow = (s) => fronts(s, frontCash) * edge(s, 'earn');
export const motelNow = (s) => motelRate(s.lvl.motel) * edge(s, 'rooms');
export const gunsNow = (s) => gunRate(s.lvl.workshop) * edge(s, 'guns');
export function place(s, id, spot) {
  if (!spot || !fits(s.layout, id, ...spot, s.lvl.trap)) return false;
  s.layout.at[id] = [...spot];
  return true;
}
// Gives every building a spot it may stand on: for saves from before there was a map, and for spots that are no longer free.
export function settle(s) {
  const was = parseLayout(s.layout) ?? newLayout(), { at } = was;
  s.layout = { at: {}, cleared: [...was.cleared, ...buried(was, s.lvl.trap)], lots: was.lots };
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

// Crew upgrades. s.ups holds their levels: gear as 'brass-weapon', the two trainings of the whole crew, and the street. Paid in dirty cash, done by a right hand.
export const GEAR = {
  weapon: { name: 'weapon', gives: [['attack', 0.05]], levels: ['Crowbar', 'Old revolver', 'Clean pistol', 'Pump gun', 'Gold-plated pair'] },
  vest:   { name: 'vest',   gives: [['back', 0.04], ['risk', -0.1]], levels: ['Padded jacket', 'Worn vest', 'Street vest', 'Heavy vest', 'Made to measure'] },
  car:    { name: 'car',    gives: [['loot', 0.06]], levels: ['Rusty hatchback', 'Old sedan', 'Fast coupe', 'Big sedan', 'Armoured sedan'] },
};
export const DRILLS = { gym: { name: 'Gym', by: 0.02 }, range: { name: 'Shooting range', by: 0.03 } };   // the gym: strength; the range: what each weapon adds
export const UPS = {
  ...Object.fromEntries(Object.keys(DRILLS).map((id) => [id, { name: DRILLS[id].name, most: MAX_LEVEL, needs: (l) => l + 1, cost: (l) => 500 * 1.9 ** l, secs: (l) => 15 * 1.8 ** l }])),
  ...Object.fromEntries(['brass', 'fingers', 'echo'].flatMap((capo) => Object.keys(GEAR).map((slot) => [`${capo}-${slot}`, { name: `${CHARACTERS[capo].name}’s ${GEAR[slot].name}`, capo, slot, most: 5, needs: (l) => 2 * l + 1, cost: (l) => 300 * 3.4 ** l, secs: (l) => 30 * 3 ** l }]))),
  ...Object.fromEntries(Object.keys(STREET).map((id) => [id, { name: STREET[id].name, street: true, most: 5, needs: (l) => 2 * l + 2, cost: (l) => 600 * 3.5 ** l, secs: (l) => 40 * 3 ** l }])),
};
export const upCost = (s, id) => Math.round(UPS[id].cost(s.ups[id]));
export function upBlocked(s, id) {
  const u = UPS[id], l = s.ups[id];
  if (u.capo && !s.capos[u.capo]) return 'capo';
  if (l >= u.most) return 'max';
  if (u.needs(l) > s.lvl.trap) return 'locked';
  if (job(s, id)) return 'going';
  if (!freeHands(s).length) return 'busy';
  return upCost(s, id) > room(s).dirty ? 'storage' : upCost(s, id) > s.res.dirty ? 'cash' : null;
}
export function payUp(s, id, hand = bestHand(s, id)) {
  if (upBlocked(s, id) || s.hands[hand] !== null) return false;
  s.res.dirty -= upCost(s, id);
  if (UPS[id].capo) please(s, UPS[id].capo, 5);
  start(s, id, hand);
  return true;
}

// Loyalty of a capo, 0 to 100. It drops a little every day; leading a robbery that works, new gear, training and a cut of the money bring it up.
const CUT = 20, FADES = 6;
export const MOODS = [{ from: 80, name: 'Loyal', by: 0.1 }, { from: 40, name: 'Steady', by: 0 }, { from: 10, name: 'Slacking', by: -0.15 }, { from: 0, name: 'Flipped', by: -0.4 }];
export const mood = (n) => MOODS.find((m) => n >= m.from);
export const flipped = (s) => Object.keys(CAPOS).filter((id) => s.capos[id] && mood(s.loyal[id]).name === 'Flipped');   // they talk: raids take a quarter more
const please = (s, id, n) => { s.loyal[id] = Math.min(100, s.loyal[id] + n); };
export const cutCost = (s) => Math.round(150 * 1.7 ** (s.lvl.trap - 1));
export const cutBlocked = (s, id) => (!s.capos[id] ? 'capo' : s.loyal[id] > 100 - CUT / 2 ? 'full' : cutCost(s) > s.res.dirty ? 'cash' : null);
export function giveCut(s, id) {
  if (cutBlocked(s, id)) return false;
  s.res.dirty -= cutCost(s);
  please(s, id, CUT);
  note(s, 'cut');
  return true;
}

// Named soldiers. s.soldiers holds who joined: { jobs they came home from, out: 'hurt' | 'arrested' | null, until }.
export const RANKS = [{ name: 'Rookie', from: 0 }, { name: 'Earner', from: 5 }, { name: 'Veteran', from: 15 }, { name: 'Made', from: 40 }];
export const rank = (jobs) => RANKS.findLastIndex((r) => jobs >= r.from);
export const traitNow = (s, id) => SOLDIERS[id].trait[1] * (1 + 0.5 * rank(s.soldiers[id]?.jobs ?? 0));
export const ALONG = 2;   // how many fit in the car
export const isOut = (s, id) => s.soldiers[id].until > s.t;
export const ready = (s) => Object.keys(s.soldiers).filter((id) => !isOut(s, id));
export const soldierBlocked = (s, id) => (s.soldiers[id] ? 'joined' : s.res.respect < SOLDIERS[id].respect ? 'respect' : SOLDIERS[id].cost > room(s).dirty ? 'storage' : SOLDIERS[id].cost > s.res.dirty ? 'cash' : null);
export function recruit(s, id) {
  if (soldierBlocked(s, id)) return false;
  s.res.dirty -= SOLDIERS[id].cost;
  s.soldiers[id] = { jobs: 0, out: null, until: 0 };
  return true;
}
export const bailCost = (s) => Math.round(200 * 1.9 ** (s.lvl.trap - 1));
export function bail(s, id) {
  if (!s.soldiers[id] || !isOut(s, id) || s.soldiers[id].out !== 'arrested' || bailCost(s) > s.res.dirty) return false;
  s.res.dirty -= bailCost(s);
  s.soldiers[id].until = 0;
  return true;
}
export const risk = (s, capo, along, won) => (won ? 0.06 : 0.45) * Math.max(0.2, edge(s, 'risk', capo, along));
function comeHome(s, capo, along, won, safe, rng) {
  const chance = safe ? 0 : risk(s, capo, along, won);
  return along.map((id) => {
    const one = s.soldiers[id], was = rank(one.jobs);
    if (rng() < chance) {
      one.out = rng() < 0.5 ? 'hurt' : 'arrested';
      one.until = s.t + (one.out === 'hurt' ? 2 * HOUR / clinicSpeed(s.lvl.clinic) : 6 * HOUR);
      return { id, out: one.out };
    }
    one.jobs++;
    return { id, out: null, rank: rank(one.jobs) > was ? RANKS[rank(one.jobs)].name : null };
  });
}

// Right hands do the upgrading. s.hands holds who works for the player: null when free, or the job { id, end, ms }, where id is a building, a capo or a crew upgrade.
const TRADE = 0.75;   // in their own trade a job takes a quarter less time
export const trainMs = (l) => Math.round(15 * 1.8 ** l) * 1000;
export function job(s, id) {
  for (const hand in s.hands) if (s.hands[hand]?.id === id) return { hand, ...s.hands[hand] };
  return null;
}
export const inTrade = (hand, id) => !!HANDS[hand]?.does.includes(id.split('-').at(-1));   // 'brass-weapon' is the trade of whoever does weapons
const levels = (s, id) => (id in BUILDINGS ? s.lvl : id in CAPOS ? s.capos : s.ups);
export const jobMs = (s, id, hand) => Math.round((id in BUILDINGS ? buildMs(id, s.lvl[id]) : id in CAPOS ? trainMs(s.capos[id]) : Math.round(UPS[id].secs(s.ups[id])) * 1000) * (inTrade(hand, id) ? TRADE : 1));
export const freeHands = (s) => Object.keys(s.hands).filter((hand) => !s.hands[hand]);
export const bestHand = (s, id) => freeHands(s).sort((a, b) => jobMs(s, id, a) - jobMs(s, id, b))[0];
const start = (s, id, hand) => { const ms = jobMs(s, id, hand); s.hands[hand] = { id, end: s.t + ms, ms }; note(s, 'build'); };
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

// The gangs do not have the later buildings, so those count for less.
export const power = (who) => who.lvl.trap * 100 + (who.lvl.grow + who.lvl.front + who.lvl.stash) * 40 + Object.keys(FROM).reduce((n, id) => n + (who.lvl[id] ?? 0), 0) * 15 + Math.floor(who.res.respect);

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
  if (s.capos[id]) { please(s, id, 5); start(s, id, hand); } else s.capos[id] = 1;
  return true;
}

// Fights: one number against another. Cubed, so a split-up crew never beats sending everyone at once.
const guard = (who) => 9 * 1.342 ** ((who.lvl.trap + who.lvl.stash) / 2 - 1);
const odds = (attack, defence) => Math.min(0.95, attack ** 3 / (attack ** 3 + defence ** 3));
const DAY = 24 * HOUR;
export const rainReady = (s, capo) => capo === 'brass' && s.skills.brass.signature > 0 && s.t >= s.rain;   // Brass Rain
// Every weapon arms one of the crew, who then counts for 1.3, and more with training at the shooting range.
export const gun = (s) => 0.3 + DRILLS.range.by * s.ups.range;
export const gunsFor = (s, crew) => Math.min(crew, Math.floor(s.res.weapons + 1e-6));   // the most this crew can take along
export const robOdds = (s, gang, capo, crew, guns = 0, along = []) => odds((crew + gun(s) * guns) * (1 + 0.1 * (s.capos[capo] - 1)) * edge(s, 'attack', capo, along) * (rainReady(s, capo) ? 2 : 1), guard(s.gangs[gang]) * bossEdge(gang, 'guard') * (fighting(s, gang) ? EVENTS.turf.guard : 1));

// A share of product and dirty cash, as far as the player has room. Clean cash is always safe.
function haul(from, s, share) {
  const c = room(s), got = {};
  for (const k of ['product', 'dirty']) got[k] = Math.max(0, Math.min(Math.floor(from.res[k] * share), Math.floor(c[k] - s.res[k])));
  return got;
}
function move(from, to, got) {
  for (const k in got) { from.res[k] -= got[k]; to.res[k] += got[k]; }
}
export const robLoot = (s, gang, capo, along = []) => haul(s.gangs[gang], s, Math.min(1, 0.4 * edge(s, 'loot', capo, along) * garageLoad(s.lvl.garage) * (fighting(s, gang) ? EVENTS.turf.loot : 1)));

// Returns what happened, or null when this job cannot be sent. The weapons that go along are used up, won or lost.
export function rob(s, gang, capo, crew, rng = Math.random, guns = 0, along = []) {
  const g = s.gangs[gang];
  if (!g || !s.capos[capo] || !Number.isInteger(crew) || crew < 1 || crew > s.crew || !Number.isInteger(guns) || guns < 0 || guns > gunsFor(s, crew)) return null;
  if (along.length > ALONG || new Set(along).size < along.length || along.some((id) => !ready(s).includes(id))) return null;
  const won = rng() < robOdds(s, gang, capo, crew, guns, along), revenge = gang in s.grudges;
  if (rainReady(s, capo)) s.rain = s.t + DAY;
  const signature = s.skills[capo].signature > 0, safe = !won && capo === 'echo' && signature;   // Gone Already
  s.res.weapons = Math.max(0, s.res.weapons - guns);
  note(s, 'crew', crew); note(s, 'guns', guns);
  s.crew -= crew - (safe ? crew : Math.floor(crew * Math.min(0.9, edge(s, 'back', capo, along) - 1) + 1e-6));   // somebody always needs a rest
  const loot = won ? robLoot(s, gang, capo, along) : {}, gain = edge(s, 'respect', capo, along), soldiers = comeHome(s, capo, along, won, safe, rng);   // what they bring counts before they rise or fall
  if (!won) {
    const some = capo === 'fingers' && signature ? haul(g, s, 0.1) : {};   // Sticky Fingers
    move(g, s, some);
    return { won, gang, revenge, safe, soldiers, ...some };
  }
  please(s, capo, 3);
  move(g, s, loot);
  const respect = Math.max(1, Math.round((5 + 3 * (g.lvl.trap - s.lvl.trap)) * gain)) * (revenge ? 2 : 1);
  earn(s, respect);
  note(s, 'rob');
  if (along.length) note(s, 'along');
  if (g.lvl.trap >= s.lvl.trap) note(s, 'strong');
  s.wins[gang] = (s.wins[gang] ?? 0) + 1;
  delete s.grudges[gang];
  return { won, gang, revenge, respect, soldiers, ...loot };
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
  return rng() < odds(guard(s.gangs[gang]) * bossEdge(gang, 'attack'), guard(s) * edge(s, 'guard') * defence(s.lvl.lookout)) ? takeFromPlayer(s, gang) : { gang, won: false };
}
function takeFromPlayer(s, gang) {
  const g = s.gangs[gang], share = 0.2 * bossEdge(gang, 'loot') * lossCut(s.lvl.lookout) * (flipped(s).length ? 1.25 : 1);
  const got = { product: Math.floor(s.res.product * share), dirty: Math.floor(s.res.dirty * share) };   // what the gang has no room for is gone
  move(s, g, got);
  for (const [k, cap] of Object.entries(gangRoom(s, gang))) g.res[k] = Math.min(cap, g.res[k]);
  const was = s.grudges[gang] ?? { product: 0, dirty: 0 };
  delete s.grudges[gang];   // so it goes back in as the newest
  if (s.tag.pic) { s.tag.over = gang; s.tag.walls = s.tag.walls.filter((id) => id !== gang); }   // their name goes over yours, and off their own wall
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

// Reasons to come back: three jobs a day with a streak, things that happen on the street, a story chapter a day, and a ranking that starts over every Monday.
// A day is the player's own, as 2027-01-31; the page says which one it is.
const later = (day, n) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);
export const weekOf = (day) => later(day, -((new Date(day).getUTCDay() + 6) % 7));   // the Monday it began on
const neat = (n) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.max(1, Math.round(n / p) * p); };   // 23,417 becomes 23,000
const open = (s) => Object.keys(BUILDINGS).filter((id) => !['max', 'locked'].includes(blocked(s, id))).length;
// need: how much of it; can: whether this player can do it at all today
export const JOBS = {
  sell:    { need: (s) => neat(Math.min(room(s).product * 0.6, growNow(s) * 90)), can: (s) => s.lvl.grow > 0 },
  wash:    { need: (s) => neat(Math.min(room(s).dirty * 0.5, growNow(s) * 60 * PRICE)), can: (s) => s.lvl.grow > 0 && s.lvl.front > 0 },
  rob:     { need: () => 2 },
  crew:    { need: (s) => crewMax(s.lvl.trap) * 2 },
  respect: { need: () => 10 },
  strong:  { need: () => 1, can: (s) => Object.values(s.gangs).some((g) => g.lvl.trap >= s.lvl.trap) },
  build:   { need: () => 2, can: (s) => open(s) > 1 },
  guns:    { need: (s) => Math.ceil(crewMax(s.lvl.trap) / 2), can: (s) => s.lvl.workshop > 0 },
  along:   { need: () => 2, can: (s) => Object.keys(s.soldiers).length > 0 },
  cut:     { need: () => 1, can: (s) => Object.keys(CAPOS).some((id) => s.capos[id] && s.loyal[id] <= 75) },
};
export const JOB_PAY = { clean: 0.05, respect: 2 };   // respect as it is, the rest as a share of what the player can hold
export const STREAK = [{ respect: 3 }, { dirty: 0.15 }, { weapons: 0.1 }, { respect: 6 }, { product: 0.25 }, { dirty: 0.3 }, { clean: 0.25, respect: 15 }];   // for all three jobs, by day of the streak; then it starts again
export const amount = (s, pay) => Object.fromEntries(Object.entries(pay).map(([k, n]) => [k, k === 'respect' ? n : Math.round(room(s)[k] * n)]));
export const hasRoom = (s, got) => Object.entries(got).every(([k, n]) => k === 'respect' || s.res[k] + n <= room(s)[k]);
function earn(s, n) { s.res.respect += n; s.week.you += n; note(s, 'respect', n); }   // respect the player works for; only this counts for the week
function give(s, got) { for (const [k, n] of Object.entries(got)) if (k === 'respect') earn(s, n); else s.res[k] = Math.max(s.res[k], Math.min(room(s)[k], s.res[k] + n)); }
export const jobDone = (j) => j.had >= j.need;
export const allDone = (s) => s.daily.full !== '' && s.daily.full === s.daily.day;
function note(s, what, n = 1) {
  const d = s.daily;
  for (const j of d.jobs) if (j.id === what) j.had = Math.min(j.need, j.had + n);
  if (!d.jobs.length || allDone(s) || !d.jobs.every(jobDone)) return;
  d.streak = streakNow(s) + 1; d.full = d.day; d.paid = false;
}
export const streakNow = (s) => (s.daily.full && s.daily.full >= later(s.daily.day, -1) ? s.daily.streak : 0);   // one day missed and it is gone
export const streakPay = (s, streak = s.daily.streak) => amount(s, STREAK[(streak - 1) % STREAK.length]);
export const canCollect = (s, i) => jobDone(s.daily.jobs[i]) && !s.daily.jobs[i].paid;
export const canCollectAll = (s) => allDone(s) && !s.daily.paid;
export function collect(s, i) {
  if (!canCollect(s, i) || !hasRoom(s, amount(s, JOB_PAY))) return false;
  s.daily.jobs[i].paid = true;
  give(s, amount(s, JOB_PAY));
  return true;
}
export function collectAll(s) {
  if (!canCollectAll(s) || !hasRoom(s, streakPay(s))) return false;
  s.daily.paid = true;
  give(s, streakPay(s));
  return true;
}
// Call it with today's date as often as you like. Returns null, or when a new day began { week }: how the last week ended, if it did.
export function newDay(s, day, rng = Math.random) {
  const d = s.daily;
  if (s.guide !== null || day <= d.day) return null;
  for (const [i] of d.jobs.entries()) if (canCollect(s, i)) { d.jobs[i].paid = true; give(s, amount(s, JOB_PAY)); }   // what was left lying around, as far as it fits
  if (canCollectAll(s)) { d.paid = true; give(s, streakPay(s)); }
  const was = d.jobs.map((j) => j.id), can = Object.keys(JOBS).filter((id) => JOBS[id].can?.(s) ?? true), fresh = can.filter((id) => !was.includes(id)), ids = [];
  while (fresh.length && ids.length < 3) ids.push(...fresh.splice(Math.floor(rng() * fresh.length), 1));
  ids.push(...can.filter((id) => was.includes(id)).slice(0, 3 - ids.length));   // never the same three as yesterday
  d.day = day; d.jobs = ids.map((id) => ({ id, need: JOBS[id].need(s), had: 0, paid: false }));
  return { week: weekOf(day) === s.week.id ? null : newWeek(s, weekOf(day)) };
}

// The week. Gangs (simulated) score a little every hour, the strongest the most.
const PACE = Object.fromEntries(Object.keys(GANGS).map((id, i, all) => [id, 1 + 0.5 * (all.length - 1 - i)]));
function scoreHour(s, rng) { for (const id in s.week.gangs) if (rng() < 0.35) s.week.gangs[id] += Math.round(rng() * PACE[id]); }
export const weekRanking = (s) => [{ id: 'you', points: Math.floor(s.week.you) }, ...Object.entries(s.week.gangs).map(([id, points]) => ({ id, points }))].sort((a, b) => b.points - a.points);
export const PRIZES = [{ to: 1, pay: { clean: 0.5, respect: 50 } }, { to: 3, pay: { clean: 0.3, respect: 30 } }, { to: 8, pay: { clean: 0.15, respect: 15 } }, { to: 16, pay: { respect: 5 } }];
export const weekPrize = (s, place) => amount(s, PRIZES.find((p) => place <= p.to).pay);
function newWeek(s, id) {
  const { you } = s.week, place = weekRanking(s).findIndex((r) => r.id === 'you') + 1, got = s.week.id && you ? weekPrize(s, place) : null;
  if (got) give(s, got);
  s.week = { id, you: 0, gangs: Object.fromEntries(Object.keys(s.gangs).map((g) => [g, 0])) };
  return got && { place, points: Math.floor(you), got };
}

// On the street: one thing at a time, it starts on the hour and ends by itself. s.event is the last one, also when it is over.
export const EVENTS = {
  buyer: { hours: 2, more: 1.6 },                // pays more for product
  sweep: { hours: 1, share: 0.15, under: 0.1 },  // at the end the police take a share of the dirty cash, unless hardly any is left
  turf:  { hours: 3, guard: 0.75, loot: 1.3 },   // two gangs fight, and one of them is easier to rob
};
export const eventNow = (s) => (s.event && !s.event.over ? s.event : null);
const fighting = (s, gang) => eventNow(s)?.gang === gang;
export const hidden = (s) => s.res.dirty <= room(s).dirty * EVENTS.sweep.under;
export const seeEvent = (s) => { s.event.seen = true; };
function startEvent(s, rng) {
  if (s.guide !== null || s.lvl.trap < 2 || eventNow(s) || rng() >= 0.4) return;
  const near = Object.keys(s.gangs).filter((id) => Math.abs(s.gangs[id].lvl.trap - s.lvl.trap) <= 2), from = (all) => all[Math.floor(rng() * all.length)];
  const id = from(Object.keys(EVENTS).filter((id) => id !== s.event?.id && (id !== 'sweep' || s.t >= s.calm) && (id !== 'turf' || near.length > 1) && (id !== 'buyer' || s.lvl.grow)));
  s.event = { id, end: s.t + EVENTS[id].hours * HOUR, seen: false, over: false };
  if (id === 'turf') { s.event.gang = from(near); s.event.by = from(near.filter((g) => g !== s.event.gang)); }
}
// Returns what to tell the player, if anything. The police only find something when the player had the warning.
function endEvent(s) {
  s.event.over = true;
  if (s.event.id !== 'sweep' || !s.event.seen) return null;
  if (hidden(s)) { earn(s, 5); return { type: 'sweep', respect: 5 }; }
  const dirty = Math.floor(s.res.dirty * EVENTS.sweep.share * lossCut(s.lvl.lookout));
  s.res.dirty -= dirty;
  return { type: 'sweep', dirty };
}

// Stories: chapters open by capo level or by robberies won against a gang, and one new one can be read a day.
const OPENS = { capo: [1, 4, 8], gang: [1, 5] };
export function tale(s, id) {   // the next chapter of somebody, or null after the last one
  const n = s.read[id] ?? 0, capo = id in CAPOS, need = OPENS[capo ? 'capo' : 'gang'][n], have = capo ? s.capos[id] : s.wins[id] ?? 0;
  return need ? { n, need, have, open: have >= need } : null;
}
export const openTales = (s) => Object.keys(STORIES).filter((id) => tale(s, id)?.open);
export const canRead = (s) => s.guide === null && s.daily.day > s.taleDay;
export const TALE_PAY = { capo: { respect: 3 }, gang: { respect: 5 } };
export function readTale(s, id) {
  if (!canRead(s) || !tale(s, id)?.open) return false;
  s.read[id] = (s.read[id] ?? 0) + 1;
  s.taleDay = s.daily.day;
  if (id in CAPOS) please(s, id, 10);
  earn(s, TALE_PAY[id in CAPOS ? 'capo' : 'gang'].respect);
  return true;
}

// The side games. Each is a page of its own (side/*.html); these are the rules for who may play and what it brings. A night is a day of the player's own.
const tonight = (s, last) => s.daily.day > last;
// One More Floor: a bank tower, once a night, with two capos. What a good bag holds goes with what the player can store.
export const VAULT = { bag: 0.3, normal: 10000 };   // a normal bag of the page is this much of the room for dirty cash
export const vaultUnit = (s) => room(s).dirty * VAULT.bag / VAULT.normal;
export const vaultBlocked = (s) => (Object.keys(CAPOS).filter((id) => s.capos[id]).length < 2 ? 'capo' : !tonight(s, s.vault.day) ? 'night' : null);
export function startVault(s) {
  if (vaultBlocked(s)) return false;
  s.vault.day = s.daily.day;   // at the door, so a reload is no second try
  return true;
}
export function endVault(s, bag, rang) {
  const got = Number.isFinite(bag) ? Math.max(0, Math.min(Math.floor(bag), Math.floor(room(s).dirty - s.res.dirty))) : 0, police = rang && s.t >= s.calm;
  s.res.dirty += got;
  s.vault.best = Math.max(s.vault.best, got);
  if (police) s.event = { id: 'sweep', end: s.t + EVENTS.sweep.hours * HOUR, seen: false, over: false };
  return { got, police };
}

// Your Tag: one picture, on the player's own block and on the walls of gangs that were robbed. It never leaves this device.
const TAG_MOST = 150000;   // characters: a tag is 8,000 or so, more where the browser cannot make webp
const isTag = (pic) => typeof pic === 'string' && pic.length < TAG_MOST && /^data:image\/(webp|png);base64,[A-Za-z0-9+/=]+$/.test(pic);
export function setTag(s, pic) {
  if (!isTag(pic)) return false;
  s.tag.pic = pic;
  return true;
}
export const canSign = (s, gang) => !!s.tag.pic && s.wins[gang] > 0 && !s.tag.walls.includes(gang);
export const wallLevel = (s, gang) => Math.min(2, Math.floor((s.gangs[gang].lvl.trap - 1) / 3));   // how many lights, and a dog
// clean: nobody saw it. The same wall is either theirs to sign or your own billboard to take back.
export function signWall(s, gang, clean, back = false) {
  if (back ? s.tag.over !== gang : !canSign(s, gang)) return 0;
  const level = wallLevel(s, gang), respect = clean ? 5 + 3 * level : 2 + level;
  if (back) s.tag.over = null; else s.tag.walls.push(gang);
  earn(s, respect);
  return respect;
}

// Pink Slips: a race a night for the other car. Every car won stands on the block and gives a little; a better Garage brings better drivers.
export const RACES = {   // the easiest first
  bus:     { car: 'sky',    gives: ['back', 0.02] },    stoop:   { car: 'lime',   gives: ['respect', 0.03] }, corner: { car: 'pink',   gives: ['sell', 0.02] },
  low:     { car: 'teal',   gives: ['loot', 0.02] },    lantern: { car: 'yellow', gives: ['guard', 0.02] },   rust:   { car: 'brown',  gives: ['guns', 0.05] },
  copper:  { car: 'copper', gives: ['cost', -0.01] },   eastline: { car: 'green', gives: ['wash', 0.03] },    night:  { car: 'navy',   gives: ['attack', 0.02] },
  mercer:  { car: 'wine',   gives: ['heal', 0.05] },    glass:   { car: 'sand',   gives: ['respect', 0.05] }, ninth:  { car: 'orange', gives: ['make', 0.03] },
  dock:    { car: 'blue',   gives: ['back', 0.05] },    velvet:  { car: 'purple', gives: ['loot', 0.05] },    quiet:  { car: 'white',  gives: ['guard', 0.05] },
};
const carOf = Object.fromEntries(Object.entries(RACES).map(([gang, r]) => [r.car, gang]));
export const parked = (s) => s.race.won.filter((gang) => !(RACES[gang].car in s.race.held));   // won, and not lost again
export const myCars = (s) => { const all = [...('red' in s.race.held ? [] : ['red']), ...parked(s).map((gang) => RACES[gang].car)]; return all.length ? all : ['grey']; };
export const racers = (s) => Object.keys(RACES).slice(0, s.lvl.garage * 2);
export const raceBlocked = (s) => (!s.lvl.garage ? 'garage' : !tonight(s, s.race.day) ? 'night' : null);
export function startRace(s, gang, car) {
  if (raceBlocked(s) || !racers(s).includes(gang) || !myCars(s).includes(car)) return false;
  s.race.day = s.daily.day;
  return true;
}
// Returns { respect, won: a car that is new, back: cars that came home, lost: the car that is gone }.
export function endRace(s, gang, car, won) {
  const { race } = s, had = race.won.includes(gang), out = { respect: 0, won: null, back: [], lost: null };
  if (won) {
    out.back = Object.keys(race.held).filter((k) => race.held[k] === gang);
    for (const k of out.back) delete race.held[k];
    if (!had) { race.won.push(gang); out.won = RACES[gang].car; }
    out.respect = had ? 2 : 5;
    earn(s, out.respect);
  } else if (!had && car !== 'grey' && myCars(s).includes(car)) { race.held[car] = gang; out.lost = car; }   // for a car that is already yours you race for fun
  return out;
}

// The Rat: one case a week. Everybody who works for you can be the one who talks.
export const people = (s) => [...Object.keys(CAPOS).filter((id) => s.capos[id]), ...Object.keys(s.hands), ...Object.keys(s.soldiers), ...(s.lvl.motel ? ['cherry', 'slick'] : [])];
export const ratBlocked = (s) => (s.rat.file ? null : people(s).length < 4 ? 'people' : !s.daily.day || s.rat.week === weekOf(s.daily.day) ? 'week' : null);
export function keepCase(s, file) {
  if (ratBlocked(s) || !isCase(file)) return false;
  if (!s.rat.file) s.rat.week = weekOf(s.daily.day);
  s.rat.file = file;
  return true;
}
export const CALM = { hours: 24, more: 6, clean: 0.1, extra: 0.03 };   // right: hours without the police, and clean cash; more for every favour kept
export function endCase(s, who, kept) {
  const { file } = s.rat;
  if (!file) return null;
  s.rat.file = null; s.rat.n++;
  if (who === file.rat) {
    const hours = CALM.hours + CALM.more * kept, got = Math.max(0, Math.min(Math.round(room(s).clean * (CALM.clean + CALM.extra * kept)), Math.floor(room(s).clean - s.res.clean)));
    s.calm = s.t + hours * HOUR; s.res.clean += got;
    if (eventNow(s)?.id === 'sweep') s.event.over = true;
    return { right: true, hours, got };
  }
  const hurt = who in CAPOS ? [[who, 25]] : Object.keys(CAPOS).filter((id) => s.capos[id]).map((id) => [id, 8]);   // only capos have loyalty: for anybody else, all of them take it a little to heart
  for (const [id, n] of hurt) s.loyal[id] = Math.max(0, s.loyal[id] - n);
  return { right: false, hurt };
}
const isCase = (f) => !!f && Number.isInteger(f.favours) && Number.isInteger(f.purse) && f.purse >= 0 && f.purse <= f.favours && [0, 1, 2].includes(f.night) && Array.isArray(f.traits) && Array.isArray(f.six) && f.six.length > 3 && f.six.every((w) => typeof w?.id === 'string' && Array.isArray(w.alone) && Array.isArray(w.where))
  && f.six.some((w) => w.id === f.rat) && Array.isArray(f.clues) && f.clues.length > 2 && f.clues.every((k) => typeof k?.kind === 'string' && [0, 1, 2].includes(k.night));

// Strongest first. The player wins ties.
export const ranking = (s) => [{ id: 'you', power: power(s), trap: s.lvl.trap },
  ...Object.entries(s.gangs).map(([id, g]) => ({ id, power: power(g), trap: g.lvl.trap }))].sort((a, b) => b.power - a.power);

const none = () => Object.fromEntries(Object.keys(FROM).map((id) => [id, 0]));
export const newGame = (now) => ({
  v: 1, t: now,
  res: { product: 0, weapons: 0, dirty: 0, clean: 500, respect: 0 },
  lvl: { trap: 1, grow: 0, front: 0, stash: 0, ...none() },
  layout: newLayout(),   // where each building stands, and which junk is gone
  washing: 0,      // dirty cash sitting in the front
  hands: { toolbox: null },   // the right hands who work for you, and what each is doing
  gangs: newGangs(),
  nextRoll: now + HOUR,   // when the gangs roll next
  crew: crewMax(1),
  capos: { brass: 1, fingers: 0, echo: 0 },   // levels, 0 = not recruited
  loyal: { brass: 70, fingers: 70, echo: 70 },
  ups: Object.fromEntries(Object.keys(UPS).map((id) => [id, 0])),   // gear and training
  soldiers: {},    // who joined
  picks: {},       // building -> which of its two choices at level 5
  skills: noSkills(),   // capo -> how many skills of each tree, and the signature skill
  rain: 0,         // when Brass Rain is ready again
  guide: 0,        // step of the guided start, null when it is over
  bonusDay: '',    // last day the daily bonus was taken, as 2027-01-31
  grudges: {},     // gang id -> what it took from you; newest last
  daily: { day: '', jobs: [], streak: 0, full: '', paid: false },   // jobs: { id, need, had, paid }; full: the last day all three were done, paid: whether that was collected
  week: { id: '', you: 0, gangs: {} },   // points since the Monday in id
  event: null,     // on the street: { id, end, seen, over }, and for a turf fight gang and by
  vault: { day: '', best: 0 },   // the last night in the bank tower, and the best bag
  tag: { pic: '', walls: [], over: null },   // the picture, the gangs whose wall has it, and who painted over the one on the block
  race: { day: '', won: [], held: {} },   // the last race, the gangs whose car was won, and who has a car that was lost: { car: gang }
  rat: { week: '', n: 0, file: null },   // the week of the last case, how many are closed, and the open one
  calm: 0,         // until when the police stay away
  wins: {}, read: {}, taleDay: '',   // robberies won against each gang, chapters read, and the day of the last one
});

export const crewMinutes = (s) => 30 / edge(s, 'heal') / clinicSpeed(s.lvl.clinic);   // how long an empty crew rests
function run(s, minutes) {
  const c = room(s);
  s.res.product = Math.min(c.product, s.res.product + growNow(s) * minutes);
  s.res.weapons = Math.min(c.weapons, s.res.weapons + gunsNow(s) * minutes);
  s.res.dirty = Math.max(s.res.dirty, Math.min(c.dirty, s.res.dirty + motelNow(s) * minutes));
  s.res.respect += fronts(s, frontRespect) * minutes / 1440;
  // the Car Wash and the fronts fill the same room, side by side
  const wash = washNow(s), earn = frontsNow(s), space = Math.max(0, c.clean - s.res.clean);
  const busy = wash ? Math.min(minutes, s.washing / wash) : 0, both = Math.min(busy, space / (wash + earn || 1));
  const washed = both < busy || busy === minutes ? Math.min(s.washing, wash * both) : s.washing;
  s.washing -= washed;
  s.res.clean += Math.min(space - washed, earn * minutes);
  const emptied = washed > 0 && s.washing === 0;
  s.res.clean += washed;
  for (const id in CAPOS) if (s.capos[id]) s.loyal[id] = Math.max(0, s.loyal[id] - FADES * minutes / 1440);
  const most = crewMax(s.lvl.trap);
  s.crew = Math.min(most, s.crew + most / crewMinutes(s) * minutes);
  return emptied;
}

// Brings the game up to now. Returns what happened on the way: { type: 'built' | 'trained' | 'washed' | 'raid' | 'sweep' }.
export function advance(s, now, rng = Math.random) {
  if (now < s.t) {   // the device clock was set back: keep what is left of every job, lose nothing
    for (const j of Object.values(s.hands)) if (j) j.end -= s.t - now;
    s.nextRoll -= s.t - now;
    s.rain = Math.max(0, s.rain - (s.t - now)); s.calm = Math.max(0, s.calm - (s.t - now));
    for (const one of Object.values(s.soldiers)) one.until = Math.max(0, one.until - (s.t - now));
    if (s.event) s.event.end -= s.t - now;
    s.t = now;
    return [];
  }
  // stop at every finished job and every hourly roll, so each only counts from that moment on
  const events = [];
  do {
    const next = Math.min(now, s.nextRoll, eventNow(s)?.end ?? Infinity, ...Object.values(s.hands).map((j) => j?.end ?? Infinity));
    if (run(s, (next - s.t) / 60000)) events.push({ type: 'washed' });
    s.t = next;
    for (const [hand, j] of Object.entries(s.hands)) if (j && j.end <= next) {
      levels(s, j.id)[j.id]++;
      s.hands[hand] = null;
      events.push({ type: j.id in BUILDINGS ? 'built' : 'trained', id: j.id, hand });
    }
    if (eventNow(s)?.end <= next) {
      const told = endEvent(s);
      if (told) events.push(told);
    }
    if (s.nextRoll <= next) {
      const happened = rollHour(s, rng);
      if (happened) events.push({ type: 'raid', ...happened });
      scoreHour(s, rng); startEvent(s, rng);
      s.nextRoll += HOUR;
    }
  } while (s.t < now);
  return events;
}

// What will finish while the player is away. Raids are dice, so those cannot be known.
// shortcut: counts washing at today's speed, so it comes late when the Car Wash itself is being upgraded
export function upcoming(s) {
  const soon = Object.entries(s.hands).filter(([, j]) => j).map(([hand, { id, end }]) => ({ type: id in BUILDINGS ? 'built' : 'trained', id, hand, at: end }));
  if (s.washing > 0 && s.washing * (1 + frontsNow(s) / washNow(s)) <= room(s).clean - s.res.clean) soon.push({ type: 'washed', at: s.t + s.washing / washNow(s) * 60000 });
  return soon;
}

export const needs = (s, id) => Math.max(s.lvl[id] + 1, FROM[id] ?? 1);   // the Trap House level for the next level of a building
// Why an upgrade is not possible right now, or null when it is.
export function blocked(s, id) {
  const l = s.lvl[id];
  if (l >= MAX_LEVEL) return 'max';
  if (id !== 'trap' && needs(s, id) > s.lvl.trap) return 'locked';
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

const sellPrice = (s) => PRICE * edge(s, 'sell') * (eventNow(s)?.id === 'buyer' ? EVENTS.buyer.more : 1);
export const sellable = (s) => Math.min(Math.floor(s.res.product), Math.floor((room(s).dirty - s.res.dirty) / sellPrice(s)));
export const sellWorth = (s) => Math.floor(sellable(s) * sellPrice(s) + 1e-6);
export function sell(s) {
  const n = sellable(s);
  s.res.dirty += sellWorth(s);
  s.res.product -= n;
  note(s, 'sell', n);
  return n;
}

export const loadable = (s) => Math.floor(Math.min(s.res.dirty, washRoom(s.lvl.front) - s.washing));
export function loadWash(s) {
  const n = Math.max(0, loadable(s));
  s.res.dirty -= n;
  s.washing += n;
  note(s, 'wash', n);
  return n;
}

// What belongs to a day or a week. A part that does not add up starts over; it never costs the save.
function parseDays(s, blank) {
  const d = s.daily, w = s.week, e = s.event, count = (all, known, most = Infinity) => Object.fromEntries(Object.entries(all ?? {}).filter(([id, n]) => id in known && Number.isInteger(n) && n > 0 && n <= most)), day = (x) => x === '' || (typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x) && Number.isFinite(Date.parse(x)));
  if (!(day(d?.day) && day(d.full) && Number.isInteger(d.streak) && d.streak >= 0 && Array.isArray(d.jobs) && d.jobs.every((j) => j?.id in JOBS && j.need > 0 && j.had >= 0))) s.daily = blank.daily;
  if (!(day(w?.id) && w.you >= 0 && Object.values(w.gangs ?? {}).every((n) => n >= 0))) s.week = blank.week;
  else s.week.gangs = Object.fromEntries(Object.entries(w.gangs ?? {}).filter(([id]) => id in GANGS));
  if (!(e?.id in EVENTS && Number.isFinite(e.end) && (e.id !== 'turf' || (e.gang in GANGS && e.by in GANGS)))) s.event = null;
  s.wins = count(s.wins, GANGS); s.read = count(s.read, STORIES, 3); s.taleDay = day(s.taleDay) ? s.taleDay : '';
}
function parseSide(s, blank) {
  const day = (x) => typeof x === 'string' && (x === '' || /^\d{4}-\d\d-\d\d$/.test(x)), gangs = (x) => Array.isArray(x) && x.every((id) => id in GANGS) && new Set(x).size === x.length;
  if (!(day(s.vault?.day) && s.vault.best >= 0)) s.vault = blank.vault;
  if (!((s.tag?.pic === '' || isTag(s.tag?.pic)) && gangs(s.tag.walls) && (s.tag.over === null || s.tag.over in GANGS))) s.tag = blank.tag;
  if (!(day(s.race?.day) && gangs(s.race.won) && Object.entries(s.race.held ?? { x: 0 }).every(([car, gang]) => gang in GANGS && (car === 'red' || s.race.won.includes(carOf[car]))))) s.race = blank.race;
  if (!(day(s.rat?.week) && Number.isInteger(s.rat.n) && s.rat.n >= 0 && (s.rat.file === null || isCase(s.rat.file)))) s.rat = blank.rat;
  if (!Number.isFinite(s.calm)) s.calm = 0;
}
// Returns the saved game, or null when the text is not a usable save.
export function parseSave(text) {
  try {
    const s = JSON.parse(text), blank = newGame(0);
    s.nextRoll ??= s.t + HOUR; s.crew ??= crewMax(s.lvl.trap); s.capos ??= blank.capos; s.rain ??= 0; s.grudges ??= {}; s.bonusDay ??= ''; if (s.guide === undefined) s.guide = null;
    s.hands ??= { toolbox: s.build ? { ...s.build, ms: buildMs(s.build.id, s.lvl[s.build.id]) } : null };
    delete s.build;
    s.lvl = { ...none(), ...s.lvl }; s.ups = { ...blank.ups, ...s.ups }; s.loyal = { ...blank.loyal, ...s.loyal }; s.soldiers ??= {};   // saves from before these existed
    const whole = (got, want) => Object.keys(want).every((k) => Number.isFinite(got[k]) && got[k] >= 0);
    const ok = s.v === 1 && Number.isFinite(s.t) && Number.isFinite(s.washing) && Number.isFinite(s.nextRoll) && Number.isFinite(s.crew) && Number.isFinite(s.rain) && typeof s.bonusDay === 'string' && (s.guide === null || (Number.isInteger(s.guide) && s.guide >= 0 && s.guide < 8)) && whole(s.capos, blank.capos)
      && Object.entries(s.grudges).every(([id, took]) => id in GANGS && whole(took, { product: 0, dirty: 0 })) && whole(s.res, blank.res) && whole(s.lvl, blank.lvl) && whole(s.ups, blank.ups) && Object.values(s.ups).every(Number.isInteger) && whole(s.loyal, blank.loyal)
      && Object.entries(s.soldiers).every(([id, one]) => id in SOLDIERS && whole(one, { jobs: 0, until: 0 }) && [null, 'hurt', 'arrested'].includes(one.out))
      && 'toolbox' in s.hands && Object.entries(s.hands).every(([hand, j]) => hand in HANDS && (j === null || ((j.id in BUILDINGS || j.id in CAPOS || j.id in UPS) && Number.isFinite(j.end) && j.ms > 0)));
    if (!ok) return null;
    s.skills = parseSkills(s);
    parseDays(s, blank); parseSide(s, blank);
    s.picks = Object.fromEntries(Object.entries(s.picks ?? {}).filter(([id, i]) => id in PICKS && (i === 0 || i === 1) && s.lvl[id] >= PICK_AT));   // one that does not add up can be made again
    s.gangs = Object.fromEntries(Object.entries(blank.gangs).map(([id, g]) => [id, s.gangs?.[id] ?? g]));   // gangs added since this save join now
    return Object.values(s.gangs).every((g) => whole(g.res, blank.res) && whole(g.lvl, blank.gangs.bus.lvl)) ? settle(s) : null;
  } catch { return null; }
}
