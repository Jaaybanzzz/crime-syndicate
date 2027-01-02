import * as R from './rules.js?v=1798904575';
import { icon } from './icons.js?v=1798904575';
import { GUIDE, GUIDE_END, moveGuide } from './guide.js?v=1798904575';
import { createWorld } from './world.js?v=1798904575';
import { sound, soundOn, setSound } from './sound.js?v=1798904575';
import { createOnline } from './online.js?v=1798904575';
import { CHARACTERS, EFFECTS, HANDS, SOLDIERS, TAGS, TREES } from './characters.js?v=1798904575';
import { STORIES } from './stories.js?v=1798904575';
import { FROM, LOTS, land, nextLand } from '../map/layout.js?v=1798904575';

const KEY = 'crime-syndicate';
const $ = (id) => document.getElementById(id);
const num = (n) => Math.floor(n + 1e-6).toLocaleString('en-US');   // 999.9999999 is 1000 after many small ticks
const cash = (n) => '$' + num(n);
const many = (n, what) => `${num(n)} ${what}${Math.floor(n) === 1 ? '' : 's'}`;
const hud = (n) => (n < 100000 ? num(n) : Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n));
const gangName = (id) => `${R.GANGS[id].name} (simulated)`, boss = (id) => `../map/art/boss-${id}.webp`, handFace = (id) => `../map/art/hand-${id}.webp`, soldierFace = (id) => `../map/art/soldier-${id}.webp`;
const nameOf = (id) => (R.BUILDINGS[id] ?? R.CAPOS[id] ?? R.UPS[id]).name;
const haulText = (o) => [o.dirty && `${cash(o.dirty)} dirty cash`, o.product && `${num(o.product)} product`].filter(Boolean).join(' and ') || 'nothing';
const raidText = (r) => (r.won ? `${gangName(r.gang)} robbed you: ${haulText(r)}.` : `You fought off ${gangName(r.gang)}.`);
const upIcon = (id) => R.UPS[id].street ? id : ({ weapon: 'weapons', range: 'target' }[R.UPS[id].slot ?? id] ?? R.UPS[id].slot ?? id), upPic = (id) => `<img class="pic" src="icons/${upIcon(id)}.webp" alt="">`;
const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const news = [];   // what the short messages said, newest first
let hideNote = 0;
function log(text) {
  news.unshift({ text, at: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) });
  news.length = Math.min(news.length, 30);
}
function say(text) {
  put($('note'), text);
  clearTimeout(hideNote);
  if (!text) return;
  log(text);
  hideNote = setTimeout(() => put($('note'), ''), 3000 + text.length * 60);
}
const duration = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return h ? `${h}h\u00a0${m}m` : m ? `${m}m\u00a0${s % 60}s` : `${s}s`;   // never broken over two lines
};

const doneText = (e) => (R.UPS[e.id]?.capo ? `${nameOf(e.id)} is ready` : R.UPS[e.id]?.street ? `${nameOf(e.id)}: Lv. ${game.ups[e.id]} is done` : e.id in R.UPS ? `The crew is done at the ${nameOf(e.id)}` : `${nameOf(e.id)} ${e.type === 'built' ? 'is finished' : 'finished training'}`);
const sweepText = (e) => (e.respect ? `The police turned the block over and found nothing. +${e.respect} respect.` : `The police took ${cash(e.dirty)} dirty cash.`);
const eventText = (e) => (e.type === 'raid' ? raidText(e) : e.type === 'sweep' ? sweepText(e) : e.hand ? `${doneText(e)}. ${HANDS[e.hand].name} is free.` : 'The Car Wash is done. Everything inside is clean.');

let game;
let away = null;   // while the page is hidden: the game as it was, and what happened since
function load() {
  const text = localStorage.getItem(KEY);
  const saved = text && R.parseSave(text);
  if (text && !saved) localStorage.setItem(KEY + '-broken', text);   // never lose a save we cannot read
  game = saved || R.newGame(Date.now());
  if (saved) report(structuredClone(game), R.advance(game, Date.now()));
  else say(text ? 'Your save could not be read, so this is a new game. The old one is kept on this device.' : '');
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(game)); } catch { say('This browser is not letting the game save.'); }
}
// Things that happened by themselves while the player was looking. The big ones get a popup, the others a short message.
function happened(events) {
  const big = (e) => (e.type === 'raid' && e.won) || (e.type === 'sweep' && e.dirty) || e.id === 'trap' || (e.type === 'built' && game.lvl[e.id] === R.PICK_AT), small = events.filter((e) => !big(e));
  if (small.length) { say(small.map(eventText).join(' ')); sound('done'); }
  for (const e of events.filter(big)) {
    log(eventText(e));
    if (e.type === 'raid') popup(raidPopup(`${gangName(e.gang)} took this from you. Clean cash is always safe.`, [e.dirty && ['dirty', `−${cash(e.dirty)} dirty cash`], e.product && ['product', `−${num(e.product)} product`], game.tag.over === e.gang && ['tag', 'They painted over your tag']], e.gang));
    else if (e.type === 'sweep') popup({ title: 'They found it', text: 'The police took a share of your dirty cash. Next time, wash it or spend it before they come.', lines: [['dirty', `−${cash(e.dirty)} dirty cash`]], art: '../map/art/face-cop.webp', bad: true, sound: 'robbed' });
    else if (e.id === 'trap') popup(trapPopup());
    if (e.type === 'built' && R.canPick(game, e.id)) popup(pickPopup(e.id));
  }
}
const AWAY = 5 * 60000;   // gone longer than this: one popup with everything
function report(before, events) {
  if (game.t - before.t < AWAY) { happened(events); return; }
  const raids = events.filter((e) => e.type === 'raid' || e.type === 'sweep').map(eventText), got = [];
  const product = game.res.product - before.res.product + events.reduce((n, e) => n + (e.product ?? 0), 0), clean = before.washing - game.washing, earned = game.res.clean - before.res.clean - clean;
  const rooms = game.lvl.motel ? game.res.dirty - before.res.dirty + events.reduce((n, e) => n + (e.dirty ?? 0), 0) : 0;
  const weapons = Math.floor(game.res.weapons) - Math.floor(before.res.weapons), respect = Math.floor(game.res.respect) - Math.floor(before.res.respect);
  if (product >= 1) got.push(`${num(product)} product made`);
  if (clean >= 1) got.push(`${cash(clean)} washed`);
  if (earned >= 1) got.push(`${cash(earned)} earned by your fronts`);
  if (rooms >= 1) got.push(`${cash(rooms)} dirty from the Motel`);
  if (weapons >= 1) got.push(`${many(weapons, 'weapon')} made`);
  if (respect >= 1) got.push(`${num(respect)} respect`);
  for (const e of events) if (e.hand) got.push(doneText(e));
  const raidsText = raids.length > 2 ? `${raids.length} raids on you. Latest: ${raids.at(-1)}` : raids.join(' ');
  log(`You were gone ${duration(game.t - before.t)}. ${got.length ? got.join(', ') + '. ' : raids.length ? '' : 'Nothing new.'}${raidsText}`);
  Object.assign(shown, before.res);   // the bars count up from what the player last saw
  const robbed = events.findLast((e) => e.type === 'raid' && e.won), text = `You were gone ${duration(game.t - before.t)}. ${raidsText || (got.length ? 'This is what your crew did.' : 'Nothing new.')}`;
  const lines = [product >= 1 && ['product', `${num(product)} product made`], clean >= 1 && ['clean', `${cash(clean)} washed`], earned >= 1 && ['clean', `${cash(earned)} from your fronts`], rooms >= 1 && ['dirty', `${cash(rooms)} from the Motel`], weapons >= 1 && ['weapons', `${many(weapons, 'weapon')} made`], respect >= 1 && ['respect', `+${num(respect)} respect`], ...events.filter((e) => e.hand).map((e) => [e.type === 'built' ? e.id : e.id in R.UPS ? upIcon(e.id) : 'crew', doneText(e)])];
  popup(robbed ? raidPopup(text, lines, robbed.gang) : { title: 'Welcome back', text, lines, sound: 'done' });
  if (game.lvl.trap > before.lvl.trap) popup(trapPopup());
  for (const id in R.BUILDINGS) if (before.lvl[id] < R.PICK_AT && R.canPick(game, id)) popup(pickPopup(id));
}

// Popups for the big moments. They wait in line, and one shows at a time: never over a question or while a building is being placed.
// { title, text, lines: [[icon, text]], yes, run()?, no?, bad?, art?, sound? }; a function in the line just runs when its turn comes.
const line = [];
let current = null, offered = '';
const popup = (q) => line.push(q);
const raidPopup = (text, lines, gang) => ({ title: 'You got robbed', text, lines, art: boss(gang), bad: true, sound: 'robbed', yes: 'Hit back', no: 'Later', run: () => { closeMenus(); openMenu('revenge'); } });
function trapPopup() {
  const l = game.lvl.trap, was = land(l - 1), now = land(l), fresh = Object.keys(FROM).filter((id) => FROM[id] === l);
  return { title: `Trap House Lv. ${l}`, art: `../map/art/trap-${l}.webp`, sound: 'done',
    text: l === 2 ? 'Careful: from now on, other gangs can rob you. A better Safehouse helps to keep them out.' : 'Your headquarters moved up.',
    lines: [['buildings', `Buildings can reach Lv. ${l}`], ['crew', `Your crew grows to ${R.crewMax(l)}`], now.w * now.h > was.w * was.h && ['trap', 'You have more land'], ...fresh.map((id) => [id, `New: you can build a ${nameOf(id)}`])] };
}
const pickPopup = (id) => ({ title: 'Your call', art: pic(id), sound: 'done', yes: 'Choose', no: 'Later', run: () => { closeMenus(); openMenu('b-' + id); openMenu('pick-' + id); },
  text: `The ${nameOf(id)} is level ${game.lvl[id]}. Now it can become one of two things.`, lines: R.PICKS[id].map((p) => [p.icon, `${p.name}: ${giveText(p.gives)}`]) });
function nextPopup() {
  const busy = () => current || placing || side || menus.at(-1) === 'ask';
  while (line.length && !busy()) { const q = line.shift(); if (typeof q === 'function') q(); else openPopup(q); }
  const e = R.eventNow(game);
  if (e && !e.seen && !busy() && !menus.length && free()) { R.seeEvent(game); save(); openPopup(eventPopup(e)); }   // only then can the police find something
  // once a day, as soon as nothing else is going on
  if (busy() || menus.length || offered === today() || !R.bonusReady(game, today()) || !bonusRoom()) return;
  offered = today();
  openPopup({ title: 'Daily bonus', text: 'Free clean cash, once a day. Three new jobs are waiting too: Menu, then Today.', lines: [['clean', `${cash(R.bonus(game))} clean cash`]], yes: 'Take it', no: 'Later', run: () => play(takeBonus), sound: 'done' });
}
function openPopup(q) {
  current = q;
  put($('popTitle'), q.title); put($('popText'), q.text);
  $('popLines').innerHTML = (q.lines ?? []).filter(Boolean).map(([id, text]) => `<li class="${id}">${icon(id)}${text}</li>`).join('');
  $('popArt').hidden = !q.art;
  if (q.art) $('popArt').src = q.art;
  put($('popYes'), q.yes ?? 'OK'); put($('popNo'), q.no ?? '');
  $('popNo').hidden = !q.no;
  $('popup').classList.toggle('bad', !!q.bad);
  $('popup').classList.toggle('bang', !q.bad && ['done', 'win'].includes(q.sound));   // three shots go through the paper, in time with the sound
  $('popYes').disabled = $('popNo').disabled = true;   // it may open under a finger that was going somewhere else
  setTimeout(() => { $('popYes').disabled = $('popNo').disabled = false; }, 500);
  $('popup').showModal();
  if (q.sound) sound(q.sound);
  if (q.bad) flash();
}
function closePopup(run) { $('popup').close(); current = null; run?.(); draw(); }
$('popYes').onclick = () => closePopup(current.run);
$('popNo').onclick = () => closePopup();
$('popup').oncancel = (e) => { e.preventDefault(); if (!$('popYes').disabled) closePopup(); };
$('popup').onclose = () => { if (current && !$('popup').open) { current = null; draw(); } };   // a second Escape or the back gesture can close it without asking

// Effects. They only show what already happened in the game, so nothing depends on them.
const still = matchMedia('(prefers-reduced-motion: reduce)');
let from = [innerWidth / 2, innerHeight / 2];   // the last button pressed: what you earn flies from there to its bar
document.addEventListener('click', (e) => {
  const r = e.target.closest('button')?.getBoundingClientRect();
  if (!r) return;
  from = [r.left + r.width / 2, r.top + r.height / 2];
  sound('tap');
}, true);
function effect(className, html, ms) {
  const el = document.createElement('div');
  el.className = className; el.innerHTML = html; el.ariaHidden = 'true';
  document.body.append(el);
  setTimeout(() => el.remove(), ms);
  return el;
}
function flash() { $('flash').hidden = false; setTimeout(() => { $('flash').hidden = true; }, 900); }
function showChange(k, n, robbed) {
  const bar = $(k).closest('.bar'), r = bar.getBoundingClientRect(), money = k === 'product' ? '' : '$';
  const el = effect(`gain ${k}${robbed ? ' robbed' : n < 0 ? ' less' : ''}`, `${n < 0 ? '−' : '+'}${money}${hud(Math.abs(n))}`, 1600);
  if (innerHeight > 480) Object.assign(el.style, { top: r.top + 'px', right: innerWidth - r.left + 6 + 'px' }); else Object.assign(el.style, { top: r.bottom + 6 + 'px', right: innerWidth - r.right + 'px' });
  if (still.matches) return;
  el.animate([{ opacity: 0, translate: '12px 0' }, { opacity: 1, translate: '0 0', offset: 0.15 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: 1600, fill: 'forwards' });
  if (n < 0) return;
  const to = bar.querySelector('.icon').getBoundingClientRect(), [x, y] = from;
  for (let i = 0; i < 7; i++) {
    const coin = effect(`fly ${k}`, icon(k), 1100), dx = (Math.random() - 0.5) * 110, dy = (Math.random() - 0.5) * 70;
    Object.assign(coin.style, { left: x - 10 + 'px', top: y - 10 + 'px' });
    coin.animate([{ translate: '0 0', scale: 0.4 }, { translate: `${dx}px ${dy}px`, scale: 1.3, offset: 0.35, easing: 'ease-in' }, { translate: `${to.left - x + 8}px ${to.top - y + 8}px`, scale: 0.8 }], { duration: 620 + i * 50, easing: 'ease-out', fill: 'forwards' });
    setTimeout(() => coin.remove(), 620 + i * 50);
  }
  setTimeout(() => bar.animate([{ scale: 1.1 }, { scale: 1 }], 220), 640);
}
// what changed in the bars since was, shown once no popup is in the way
function change(was, robbed = false) {
  const diff = ['clean', 'dirty', 'product'].map((k) => [k, Math.floor(game.res[k] + 1e-6) - Math.floor(was[k] + 1e-6)]).filter(([, n]) => n);
  if (!diff.length) return;
  popup(() => setTimeout(() => {
    for (const [k, n] of diff) showChange(k, n, robbed);
    if (robbed) { flash(); sound('robbed'); } else if (diff.some(([, n]) => n > 0)) sound('cash');
  }, robbed ? 1200 : 0));
}

// The bars count towards the real number, and wait while a popup is open.
const shown = {};
let counting = false;
function drawBars() {
  const c = R.room(game);
  let more = false;
  for (const k of ['clean', 'dirty', 'product']) {
    const money = k === 'product' ? '' : '$', bar = $(k).closest('.bar'), left = game.res[k] - (shown[k] ?? NaN);
    if (!current || !(k in shown)) shown[k] = Math.abs(left) >= 1 && !still.matches ? shown[k] + left * 0.12 : game.res[k];
    more ||= !current && shown[k] !== game.res[k];
    put($(k), money + hud(shown[k]));
    put($(k + 'Cap'), `/${hud(c[k])}`);
    bar.style.setProperty('--full', Math.min(1, shown[k] / c[k]).toFixed(3));
    bar.classList.toggle('isfull', shown[k] >= c[k]);
  }
  if (more && !counting) { counting = true; requestAnimationFrame(() => { counting = false; drawBars(); }); }
}

// The store app (app/) has the phone itself give the alerts, so they also come when the game is closed. In a browser these are undefined.
const native = window.Capacitor?.Plugins, phone = native?.LocalNotifications;
let allowed = 'default';
async function askPhone(what) {
  allowed = { granted: 'granted', denied: 'denied' }[(await phone[what]()).display] ?? 'default';
  draw();
}
if (phone) askPhone('checkPermissions');
const ALERTS = Array.from({ length: Object.keys(HANDS).length + 1 }, (_, i) => ({ id: i + 1 }));   // every right hand, and the Car Wash
async function planAlerts() {   // not exact: an exact alert opens the settings of an Android phone to ask for it
  const notifications = R.upcoming(game).map((e, i) => ({ id: i + 1, title: 'Crime Syndicate', body: eventText(e), isExactNotification: false, schedule: { at: new Date(e.at), allowWhileIdle: true } }));
  if (allowed === 'granted' && notifications.length) await phone.schedule({ notifications });
}

// Device notifications in a browser, for when the game is open but not on screen.
const canNotify = 'Notification' in window && 'serviceWorker' in navigator;
if (canNotify) navigator.serviceWorker.register('sw.js').catch(() => {});
async function notify(text) {
  if (!canNotify || Notification.permission !== 'granted') return;
  const worker = await navigator.serviceWorker.ready;
  await worker.showNotification('Crime Syndicate', { body: text, icon: 'icon-192.png' });
}
function drawAlerts() {
  const state = phone ? allowed : canNotify ? Notification.permission : 'missing';
  const when = phone ? 'Hear about finished buildings and washed cash, also while the game is closed.' : 'Hear about finished buildings, washed cash and raids while the game is open in the background.';
  put($('alerts').querySelector('p'), {
    granted: `On. ${when}`,
    denied: `Blocked. You can allow them ${phone ? 'for this game in the settings of your phone' : 'for this page in your browser settings'}.`,
    default: when,
    missing: 'This browser does not support them here. On an iPhone, add the game to your home screen first.',
  }[state]);
  $('notify').hidden = state !== 'default';
}
$('notify').onclick = async () => { if (phone) return askPhone('requestPermissions'); await Notification.requestPermission(); draw(); };

const helpText = (id, other) => (R.helped(game, id) ? ` That is 10% faster, thanks to the ${other} next door.` : ` Move it next to the ${other} for 10% more.`);
const percentOf = (n) => `${Math.round(n * 100)}%`, perHour = (n) => num(n * 60);
const FRONT_TEXT = { deli: 'Snacks in front, business in the back.', barber: 'Everybody talks in the chair.', club: 'The whole city stands in line.' };
const INFO = {
  trap: (l) => `Your headquarters. Other buildings can go up to level ${l}.`,
  grow: (l) => {
    if (!l) return 'Not built. Makes product over time.';
    const full = game.res.product >= R.room(game).product;
    return `Makes ${num(R.growNow(game))} product a minute.${helpText('grow', 'Safehouse')}${full ? ' Stopped: no room for more product.' : ''}`;
  },
  front: (l) => {
    if (!l) return 'Not built. Turns dirty cash into clean cash.';
    const full = game.washing > 0 && game.res.clean >= R.room(game).clean;
    return `Washes ${cash(R.washNow(game))} a minute.${helpText('front', 'Trap House')} ${cash(game.washing)} inside${full ? ', stopped: no room for more clean cash' : game.washing > 0 ? `, done in ${duration(game.washing / R.washNow(game) * 60000)}` : ''}.`;
  },
  stash: (l) => `${l ? '' : 'Not built. '}Raises how much cash, product and weapons you can hold.`,
  workshop: (l) => {
    if (!l) return 'Not built. Makes weapons over time. They go along on robberies, make your crew stronger and are used up.';
    const has = game.res.weapons, most = R.room(game).weapons;
    return `Makes ${perHour(R.gunsNow(game))} weapons an hour. You have ${num(has)} of ${num(most)}${has >= most ? ', so it stopped: no room for more' : ''}. Each one makes one of your crew ${percentOf(R.gun(game))} stronger on a robbery, and is used up.`;
  },
  lookout: (l) => (l ? `A raid on you takes ${percentOf(1 - R.lossCut(l))} less, and your block is ${percentOf(R.defence(l) - 1)} harder to raid.` : 'Not built. Cameras, dogs and guards. Raids on you fail more often and take less.'),
  motel: (l) => (l ? `Brings in ${cash(R.motelNow(game) * 60)} dirty cash an hour, also while you are away.${game.res.dirty >= R.room(game).dirty ? ' It stopped: no room for more dirty cash.' : ''}` : 'Not built. Rooms by the hour. Slick and the girls work the front, and every customer leaves dirty cash, also while you are away.'),
  clinic: (l) => (l ? `Your crew rests ${percentOf(R.clinicSpeed(l) - 1)} faster. A full crew is ready again in ${num(R.crewMinutes(game))} minutes.` : 'Not built. Gets your crew back on their feet sooner after a robbery.'),
  garage: (l) => (l ? `Your crew carries ${percentOf(R.garageLoad(l) - 1)} more loot home from every robbery.` : 'Not built. Cars and vans, so your crew carries more loot home from a robbery.'),
  ...Object.fromEntries(Object.keys(R.FRONTS).map((id) => [id, (l) => {
    if (!l) return `Not built. ${FRONT_TEXT[id]} Earns a little clean cash and respect, also while you are away.`;
    return `Earns ${cash(R.frontCash(id, l) * R.edge(game, 'earn') * 60)} clean cash an hour and ${num(R.frontRespect(id, l))} respect a day, also while you are away.${game.res.clean >= R.room(game).clean ? ' The cash stopped: no room for more.' : ''}`;
  }])),
};
// who works at a building: a face, a name and a line in its menu
const STAFF = { motel: [['slick', 'Slick Fontaine', 'I do not sell anything. I introduce people.'], ['cherry', 'Miss Cherry', 'They talk, I listen, you get rich.']] };
const ACTIONS = {
  grow: { title: 'Sell all your product?', yes: 'Sell it', info: () => `You sell ${num(R.sellable(game))} product for ${cash(R.sellWorth(game))} dirty cash.`, text: () => { const n = R.sellable(game); return n > 0 ? `Sell ${num(n)} product for ${cash(R.sellWorth(game))} dirty` : game.res.product < 1 ? 'No product to sell' : 'No room for more dirty cash'; }, ready: () => R.sellable(game) > 0, run: () => R.sell(game) },
  front: { title: 'Wash your dirty cash?', yes: 'Wash it', info: () => `${cash(R.loadable(game))} dirty cash goes into the Car Wash. You cannot take it back out dirty.`, text: () => { const n = R.loadable(game); return n > 0 ? `Put ${cash(n)} dirty cash in` : game.res.dirty < 1 ? 'No dirty cash to wash' : 'The Car Wash is full'; }, ready: () => R.loadable(game) > 0, run: () => R.loadWash(game) },
};

// The side games (side/*.html) are pages of their own, in a frame over everything. They read window.show and give their result back through it.
let side = null;
function openSide(page, title, show) {
  side = { events: [], covered: [...document.body.children].filter((el) => el.id !== 'side' && !el.inert) };
  for (const el of side.covered) el.inert = true;
  window.show = { ...show, close: closeSide };
  const frame = document.createElement('iframe');
  frame.title = title; frame.src = `side/${page}.html${new URL(import.meta.url).search}`;   // the same stamp as this file, so a new game never shows an old page
  frame.onload = () => frame.contentWindow.focus();
  $('side').replaceChildren(frame); $('side').hidden = false;
  put($('note'), ''); world.sleep(true);
}
function closeSide() {
  if (!side) return;
  const { events, covered } = side;
  side = window.show = null;
  $('side').hidden = true; $('side').replaceChildren(); world.sleep(false);
  for (const el of covered) el.inert = false;
  if (events.length) happened(events);
  showMenu();
}
// what a side game did to the save. The bars only show it when the page is closed.
function sideDid(move) { const was = { ...game.res }, got = move(); change(was); save(); return got; }

function tick() {
  const events = R.advance(game, Date.now()), turned = R.newDay(game, today());
  if (turned?.week) popup(weekPopup(turned.week));
  if (turned) save();
  guideOn();
  if (!events.length) return;
  if (side) { side.events.push(...events); return; }   // told when the page is closed
  if (!away) { happened(events); return; }
  away.events.push(...events);
  save();   // what was announced must still be true after a reload
  notify(events.map(eventText).join(' '));
}
function play(move) {
  tick();
  let was = { ...game.res };
  const done = jobsDone();
  move();
  if (jobsDone() > done) jobNews();
  change(was);
  was = { ...game.res };
  guideOn();
  change(was, true);   // the guide only ever takes: its own raid
  save();
  draw();
}

// what a right hand is doing, as in "upgrading the Grow House"
const jobText = (id) => (R.UPS[id]?.street ? { lights: 'putting up street lights', walls: 'building the walls', corners: 'finding corner boys' }[id] : R.UPS[id]?.capo ? `getting ${nameOf(id)}` : id in R.UPS ? `training the crew at the ${nameOf(id)}` : id in R.CAPOS ? `training ${nameOf(id)}` : `${game.lvl[id] ? 'upgrading' : 'building'} the ${nameOf(id)}`);
const left = (j) => duration(j.end - game.t);
const quickest = (id) => duration(R.jobMs(game, id, R.bestHand(game, id)));
const BUSY = ' (no right hand is free)';
function upgradeText(id) {
  const l = game.lvl[id], why = R.blocked(game, id), j = R.job(game, id);
  if (j) return `${HANDS[j.hand].name} is ${l ? 'upgrading' : 'building'}: ${left(j)} left`;
  if (why === 'max') return 'Highest level';
  if (why === 'locked') return `Locked until Trap House Lv. ${R.needs(game, id)}`;
  const price = `${l ? `Upgrade to Lv. ${l + 1}` : 'Build'}: ${cash(R.price(game, id))}, ${quickest(id)}`;
  return price + ({ busy: BUSY, storage: ' (needs a bigger Safehouse)', cash: ' (not enough clean cash)' }[why] ?? '');
}

// one-tap revenge sends everyone, under the capo with the best odds
const strongest = (gang) => Object.keys(R.CAPOS).filter((id) => game.capos[id]).sort((a, b) => R.robOdds(game, gang, b, 1, 0, along()) - R.robOdds(game, gang, a, 1, 0, along()))[0];

// Menus. One sheet, one page at a time; menus holds the way back. 'gang-bus' is the page gang, about bus.
const TITLES = {
  menu: 'Menu', tag: 'Your tag', buildings: 'Buildings', lots: 'Lots next door', street: 'The street', hands: 'Right hands', rob: 'Rob', revenge: 'Revenge', ranks: 'Rankings', crew: 'Crew', capos: 'Capos', soldiers: 'Soldiers', gear: 'Gear', training: 'Training', loyalty: 'Loyalty', faction: 'Faction', chat: 'Chat', war: 'Turf war',
  today: 'Today', daily: 'Daily jobs', event: 'On the street', stories: 'Stories', week: 'This week',
  shop: 'Shop', rat: 'The Rat', bonus: 'Daily bonus', news: 'News', settings: 'Settings', alerts: 'Notifications', sound: 'Sound', size: 'Screen size', credits: 'Credits', privacy: 'Privacy', reset: 'New game',
};
const LINKS = { factionLinks: ['chat', 'war'], settings: ['alerts', 'sound', 'size', 'credits', 'privacy', 'reset'] };
const menus = [];
let opener = null;
const split = (menu) => (/^(gang|skills|jobs|pick|tale)-/.test(menu) ? menu.split('-') : [menu]);
function showMenu() {
  const [page, arg] = split(menus.at(-1)), was = $('sheet').hidden;
  $('sheet').hidden = $('scrim').hidden = !page;
  for (const el of [$('world'), $('dock'), $('left'), $('placing')]) el.inert = !!page;
  const under = menus.at(page === 'ask' ? -2 : -1) ?? '', on = page === 'ask' && question.on !== undefined ? question.on : under.startsWith('b-') ? under.slice(2) : null;
  const turf = view !== 'city' ? null : under.startsWith('gang-') ? under.slice(5) : under === 'ranks' ? 'you' : null, seen = on ?? turf;   // a gang's blocks are outlined on the city map
  world.select(on, turf);
  if (seen === null) world.settle();
  if (!page) { if (!was) opener?.focus({ preventScroll: true }); draw(); return; }
  for (const el of $('pages').children) el.hidden = el.id !== page;
  // a building, and a question about something on the map, leave the map in sight
  $('scrim').className = seen === null ? '' : 'clear';
  $('back').hidden = menus.length < 2;
  put($('title'), page === 'ask' ? question.title : page === 'tale' ? CHARACTERS[arg].name : TITLES[page] ?? R.GANGS[arg]?.name ?? R.CAPOS[arg]?.name ?? HANDS[arg]?.name ?? R.BUILDINGS[arg ?? page.slice(2)].name);
  put($('sub'), '');
  if (page === 'rob') buildRob();
  if (page === 'stories') buildTales();
  $('pages').scrollTop = 0;
  draw();
  if (seen !== null) world.reveal(seen, $('sheet').offsetHeight);
  if (page === 'ranks') $('ranking').querySelector('.you').scrollIntoView({ block: 'center' });
  $('title').focus({ preventScroll: true });
}
function openMenu(menu) {
  if (!menus.length) opener = document.activeElement;
  put($('note'), '');   // it is in the news, and must not sit on the menu's title
  if (placing && menu !== 'ask') stopPlacing();
  if (menu.startsWith('b-') && view !== 'block') setView('block');
  menus.push(menu);
  showMenu();
}
function closeMenus() { menus.length = 0; showMenu(); }
function goBack() { menus.pop(); showMenu(); }

// Nothing that costs, spends or ends something happens on one tap: it goes through this question first.
// { title, text(), yes, run(), ready()?, danger?, on?, job?, hand? }; on is the thing on the map it is about, job is what a right hand is sent to do.
let question = null, asked = 0;
function ask(q) {
  question = q; asked = Date.now();
  $('askHands').hidden = !q.job;
  $('askHands').innerHTML = q.job ? Object.keys(game.hands).map((id) => `<button type="button" data-hand="${id}"><img src="${handFace(id)}" alt=""><b>${HANDS[id].name}</b><small></small></button>`).join('') : '';
  openMenu('ask');
  setTimeout(draw, 510);
}
function drawAsk() {
  put($('askText'), question.text());
  for (const b of $('askHands').children) {
    const id = b.dataset.hand, busy = game.hands[id];
    b.disabled = !!busy;
    b.ariaPressed = id === question.hand;
    put(b.querySelector('small'), busy ? `Busy: ${left(busy)}` : duration(R.jobMs(game, question.job, id)) + (R.inTrade(id, question.job) ? ', own trade' : ''));
  }
  put($('yes'), question.yes);
  $('yes').classList.toggle('danger', !!question.danger);
  $('yes').classList.toggle('act', !question.danger);
  $('yes').disabled = Date.now() - asked < 500 || question.ready?.() === false;   // a double tap must not answer it
}
$('askHands').onclick = (e) => { const b = e.target.closest('button'); if (b) { question.hand = b.dataset.hand; draw(); } };
// Every upgrade and every training goes through here: what it costs, and which right hand does it.
function askJob(id, hand = R.bestHand(game, id)) {
  if (id in R.UPS) {
    const { capo, slot, street } = R.UPS[id], l = game.ups[id];
    const q = { job: id, hand, title: street ? { lights: 'More street lights?', walls: 'Better walls?', corners: 'One more corner boy?' }[id] : capo ? `Get the ${R.GEAR[slot].levels[l]}?` : id === 'gym' ? 'Train at the gym?' : 'Train at the range?', yes: street ? 'Do it' : capo ? 'Get it' : 'Train', ready: () => R.upBlocked(game, id) === null && game.hands[q.hand] === null,
      text: () => `${street ? `Lv. ${l + 1}: ` : capo ? `For ${R.CAPOS[capo].name}: ` : 'For the whole crew: '}${upEffect(id, l + 1)}. It costs ${cash(R.upCost(game, id))} dirty cash. You have ${cash(game.res.dirty)}. Who does it?`,
      run: () => { if (R.payUp(game, id, q.hand)) { sound('build'); say(`${HANDS[q.hand].name} is ${jobText(id)}.`); if (split(menus.at(-1))[0] === 'jobs') goBack(); } } };
    ask(q);
    return;
  }
  const capo = id in R.CAPOS, l = (capo ? game.capos : game.lvl)[id], blocked = capo ? R.capoBlocked : R.blocked;
  const q = { job: id, hand, title: capo ? `Train ${nameOf(id)} to Lv. ${l + 1}?` : `Upgrade the ${nameOf(id)}?`, yes: capo ? 'Train' : 'Upgrade',
    ready: () => blocked(game, id) === null && game.hands[q.hand] === null,
    text: () => `${capo ? `It costs ${cash(R.capoCost(l))} dirty cash. You have ${cash(game.res.dirty)}.` : `It goes to Lv. ${l + 1}. It costs ${cash(R.price(game, id))} clean cash. You have ${cash(game.res.clean)}.`} Who does it?`,
    run: () => { if (capo ? R.payCapo(game, id, q.hand) : R.upgrade(game, id, undefined, q.hand)) { sound('build'); say(`${HANDS[q.hand].name} is ${jobText(id)}.`); if (split(menus.at(-1))[0] === 'jobs') goBack(); } } };
  ask(q);
}
$('no').onclick = goBack;
$('yes').onclick = () => { const q = question; goBack(); play(q.run); };

// Putting a building down on the map. The same shape as a question, plus cancel() and menu, the menu to open after.
let placing = null;
function place(q) { placing = q; closeMenus(); }
function drawPlacing() {
  $('placing').hidden = !placing;
  $('dock').hidden = !!placing;
  if (!placing) return;
  put($('placeTitle'), placing.title);
  put($('placeText'), placing.text());
  put($('placeYes'), placing.yes);
  $('placeYes').disabled = placing.ready?.() === false;
}
function stopPlacing() { const q = placing; placing = null; q.cancel(); draw(); }
function startPlacing(id, hand) { if (view !== 'block') setView('block'); world.place(id, hand); }
$('placeNo').onclick = stopPlacing;
$('placeYes').onclick = () => { const q = placing; placing = null; play(q.run); sound('build'); openMenu(q.menu); };

// your block, the city, or the block of one gang
let view = 'block', guest = null;
function setView(next, gang = null) { view = next; guest = gang; world.show(next, gang); }
function drawView() {
  const name = view === 'city' ? 'Block' : 'City';
  if ($('cityBtn').textContent !== name) $('cityBtn').innerHTML = `${view === 'city' ? `<img class="pic" src="${pic('trap')}" alt="">` : icon('buildings')}<b>${name}</b>`;
  $('where').hidden = view === 'block';
  put($('where'), guest ? `${R.GANGS[guest].name}, a simulated gang` : 'Rival gangs are simulated.');
  const e = view === 'block' && !menus.length && free() && R.eventNow(game);
  $('now').hidden = !e;
  if (e) put($('now'), `${EVENT[e.id].title}: ${duration(e.end - game.t)} left`);
  $('robBtn').dataset.open = guest ? 'gang-' + guest : 'rob';
}
$('cityBtn').onclick = () => { setView(view === 'city' ? 'block' : 'city'); draw(); };
$('visit').onclick = () => { setView('guest', split(menus.at(-1))[1]); closeMenus(); };

$('back').onclick = goBack;
$('close').onclick = $('scrim').onclick = closeMenus;
function stepBack() {
  if (side) $('side').firstChild.contentWindow.leave?.();
  else if (current) $('popup').dispatchEvent(new Event('cancel'));
  else if (menus.length) goBack();
  else if (placing) stopPlacing();
  else return false;
  return true;
}
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !current) stepBack(); });
native?.App?.addListener('backButton', () => { if (!stepBack()) native.App.minimizeApp(); });   // the back key of an Android phone
document.addEventListener('click', (e) => {
  const button = e.target.closest('[data-open], [data-sku]');
  if (button?.dataset.open === 'reset') ask(ERASE);
  else if (button?.dataset.open === 'tower') openTower();
  else if (button?.dataset.open === 'tag') openTag();
  else if (button?.dataset.open === 'race') openRace();
  else if (button?.dataset.open === 'rat') openRat();
  else if (button?.dataset.open) openMenu(button.dataset.open);
  if (button?.dataset.sku) say(`${button.dataset.sku} is not for sale yet. No money was taken.`);
});

const pic = (id) => `../map/art/${id}-${game.lvl[id] || 1}.webp`;   // the building as it looks now, or its first level
function drawPic(img, id) {
  if (img.getAttribute('src') !== pic(id)) img.src = pic(id);
  img.classList.toggle('none', !game.lvl[id]);
}
const row = (open, left, name, small = '') => `<button class="row" type="button" data-open="${open}"><span class="n">${left}</span><span><b>${name}</b><small>${small}</small></span><em></em>${icon('next')}</button>`;
const free = () => game.guide === null;
const world = createWorld($('world'), {
  pick: (id) => { if (!id) closeMenus(); else if (free() || GUIDE[game.guide].menu === 'b-' + id) openMenu('b-' + id); },
  gang: (id) => { if (free()) openMenu(id === 'you' ? 'ranks' : 'gang-' + id); },
  ask: (q) => { if (free()) ask(q); },
  lot: (side) => { if (!free()) return; if (R.lotBlocked(game, side)) openMenu('lots'); else askLot(side); },
  place, say, time: duration, draw: () => draw(),
});
for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon);
// Both stores refuse an app with parts that do not work yet, so the store app has no Shop and no Faction until they do.
$('menu').innerHTML = ['buildings', 'hands', 'crew', 'ranks', 'faction', 'tag', 'shop', 'today', 'news', 'settings'].filter((id) => !(native && ['shop', 'faction'].includes(id))).map((id) => `<button type="button" data-open="${id}">${id === 'hands' ? `<img class="icon face" src="${handFace('toolbox')}" alt="">` : icon({ ranks: 'respect', today: 'bonus' }[id] ?? id)}${TITLES[id]}</button>`).join('');
$('buildings').innerHTML = ['lots', 'street'].map((id) => row(id, `<img class="pic" src="icons/${id === 'lots' ? 'lots' : 'lights'}.webp" alt="">`, TITLES[id])).join('') + Object.entries(R.BUILDINGS).map(([id, b]) => row('b-' + id, '<img class="pic" alt="">', b.name)).join('');
for (const [place, links] of Object.entries(LINKS)) $(place).innerHTML = links.map((id) => row(id, '', TITLES[id])).join('');

const cards = {};
for (const id of Object.keys(R.BUILDINGS)) {
  const el = document.createElement('div');
  el.id = 'b-' + id;
  el.hidden = true;
  el.innerHTML = `<div class="about"><img class="pic" alt=""><p></p></div>${(STAFF[id] ?? []).map(([who, name, says]) => `<div class="staff"><img src="../map/art/face-${who}.webp" alt=""><p><b>${name}</b>“${says}”</p></div>`).join('')}<progress max="1" aria-label="Building progress" hidden></progress>${ACTIONS[id] ? '<button class="act" type="button"></button>' : ''}<button class="up" type="button"></button><p class="chosen"></p><button class="choice" type="button" data-open="pick-${id}">Choose what it becomes</button><button class="rush" type="button" data-sku="Rush build" hidden>Rush build: finish it now</button><button class="move" type="button">Move</button>`;
  const card = cards[id] = { pic: el.querySelector('.pic'), info: el.querySelector('p'), bar: el.querySelector('progress'), act: el.querySelector('.act'), up: el.querySelector('.up'), rush: el.querySelector('.rush'), chosen: el.querySelector('.chosen'), choice: el.querySelector('.choice'), move: el.querySelector('.move') };
  card.up.onclick = () => {
    if (game.lvl[id]) askJob(id); else startPlacing(id);   // picking the spot is its question
  };
  card.move.onclick = () => startPlacing(id);
  if (card.act) card.act.onclick = () => { const { title, yes, info, ready, run } = ACTIONS[id]; ask({ title, yes, text: info, ready, run }); };
  $('pages').append(el);
}
cards.garage.info.parentNode.insertAdjacentHTML('afterend', `<div id="racing" class="list">${row('race', '<img class="pic" src="../map/art/street-car-red-x.webp" alt="">', 'Pink Slips')}</div>`);
function drawBuilding(id) {
  const card = cards[id], l = game.lvl[id], going = R.job(game, id);
  put($('sub'), l ? `Lv. ${l}` : '');
  drawPic(card.pic, id);
  put(card.info, INFO[id](l));
  if (id === 'garage') {
    $('racing').hidden = !l;
    put($('racing').querySelector('small'), `${R.raceBlocked(game) ? `You raced tonight. Again in ${duration(midnight())}` : 'Race a gang boss. The winner takes the car'}. ${game.race.won.length} of 15 won`);
  }
  put(card.up, upgradeText(id));
  card.up.disabled = R.blocked(game, id) !== null;
  card.up.classList.toggle('lead', !l && !card.up.disabled);
  card.bar.hidden = !going;
  card.rush.hidden = !going || !!native;
  card.move.hidden = !(l || going);
  const can = R.canPick(game, id), mine = R.PICKS[id][game.picks[id]], [a, b] = R.PICKS[id];
  card.choice.hidden = !can;
  card.chosen.hidden = !l || can;
  put(card.chosen, mine ? `${mine.name}: ${giveText(mine.gives)}.` : `At level ${R.PICK_AT} you choose: ${a.name} or ${b.name}.`);
  if (going) card.bar.value = 1 - (going.end - game.t) / going.ms;
  if (!card.act) return;
  card.act.hidden = !l;
  put(card.act, ACTIONS[id].text());
  card.act.disabled = !ACTIONS[id].ready();
}

const effectText = ([, what, by]) => `${by < 0 ? '−' : '+'}${Math.round(Math.abs(by) * 100)}% ${EFFECTS[what]}`;
// The choice at level 5 of a building: two cards, and it stays for good.
const giveText = ([what, by]) => effectText(['', what, by]);
function drawPick(id) {
  put($('sub'), `Lv. ${game.lvl[id]}`);
  put($('pickText'), id in game.picks ? 'You made your choice.' : 'Pick one. It stays for good, and its sign goes up in front of the building.');
  if ($('pickList').dataset.id !== id) {
    $('pickList').dataset.id = id;
    $('pickList').innerHTML = R.PICKS[id].map((p, i) => `<div class="capo in"><img src="icons/${p.icon}.webp" alt=""><h3>${p.name}</h3><p>${giveText(p.gives)}</p><div><button class="act" type="button" data-i="${i}">Choose this</button></div></div>`).join('');
  }
  for (const b of $('pickList').querySelectorAll('button')) { const mine = game.picks[id] === Number(b.dataset.i); b.disabled = !R.canPick(game, id); b.classList.toggle('act', !b.disabled); put(b, mine ? 'Your choice' : b.disabled ? 'Not chosen' : 'Choose this'); }
}
$('pickList').onclick = (e) => {
  const i = e.target.closest('button')?.dataset.i, id = $('pickList').dataset.id, p = R.PICKS[id]?.[i];
  if (p) ask({ title: `${p.name}?`, yes: 'Choose it', text: () => `The ${nameOf(id)} gives ${giveText(p.gives)} from now on. This cannot be undone.`, ready: () => R.canPick(game, id),
    run: () => { if (R.choose(game, id, Number(i))) { sound('win'); say(`${nameOf(id)}: ${p.name}.`); if (split(menus.at(-1))[0] === 'pick') goBack(); } } });
};

// The lots next door: one card for each side of the block.
const lotCards = Object.fromEntries(Object.entries(R.SIDES).map(([side, lot]) => {
  const el = document.createElement('div');
  el.className = 'capo in';
  el.innerHTML = `<img src="icons/lots.webp" alt=""><h3>${lot.name}<span></span></h3><p>${giveText(lot.gives)}, and room to build. Along the ${lot.street} street.</p><div><button type="button"></button></div>`;
  el.querySelector('button').onclick = () => askLot(side);
  $('lotList').append(el);
  return [side, { stamp: el.querySelector('span'), go: el.querySelector('button') }];
}));
const askLot = (side) => { const { name, street, gives } = R.SIDES[side], { cost } = R.nextLot(game); ask({ title: `Buy the ${name.toLowerCase()}?`, yes: 'Buy it', on: 'lot-' + side, ready: () => R.lotBlocked(game, side) === null,
  text: () => `It lies along the ${street} street. It costs ${cash(cost)} clean cash. You have ${cash(game.res.clean)}. You get more room to build, and ${giveText(gives)}.`,
  run: () => { if (R.buyLot(game, side)) popup({ title: 'It is yours', text: `The ${name.toLowerCase()} along the ${street} street belongs to your block now.`, lines: [['trap', 'More room to build'], ['lots', giveText(gives)]], sound: 'win', yes: 'Nice' }); } }); };
function drawLots() {
  const next = R.nextLot(game), more = nextLand(game.lvl.trap);
  put($('lotText'), `${next ? 'Pick a side. The next lot costs more, whichever you take.' : 'Every lot next door is yours.'}${more ? ` At Trap House Lv. ${more.trap} your own land grows too, for free.` : ''}`);
  for (const [side, card] of Object.entries(lotCards)) {
    const why = R.lotBlocked(game, side), has = game.layout.lots[side];
    put(card.stamp, `${has} of ${LOTS}`);
    put(card.go, why === 'max' ? 'All yours' : why === 'locked' ? `From Trap House Lv. ${next.needs}: ${cash(next.cost)}` : `Buy: ${cash(next.cost)}${{ storage: ' (needs a bigger Safehouse)', cash: ' (not enough clean cash)' }[why] ?? ''}`);
    card.go.disabled = why !== null; card.go.classList.toggle('act', !why);
  }
}

// Right hands: who works for you, what each of them is doing, and the list of jobs to send one on.
const handCards = {};
for (const [id, h] of Object.entries(HANDS)) {
  const el = document.createElement('div');
  el.className = 'capo';
  el.innerHTML = `<img src="${handFace(id)}" alt=""><h3>${h.name}<span></span></h3><p>${h.role}. A quarter faster with ${h.trade}.</p><div><progress max="1" aria-label="Progress of ${h.name}" hidden></progress><button type="button"></button></div><details><summary>Read the story</summary><p><q>${h.line}</q></p><p>${h.story}</p></details>`;
  const card = handCards[id] = { el, state: el.querySelector('span'), bar: el.querySelector('progress'), go: el.querySelector('button') };
  card.go.onclick = () => {
    if (id in game.hands) { openMenu('jobs-' + id); return; }
    ask({ title: `Hire ${h.name}?`, yes: 'Hire', ready: () => R.hireBlocked(game, id) === null, text: () => `It costs ${cash(h.cost)} dirty cash. You have ${cash(game.res.dirty)}. One more upgrade can run at the same time.`,
      run: () => { if (R.hire(game, id)) popup({ title: `${h.name} is in`, text: h.line, lines: [['buildings', `${Object.keys(game.hands).length} upgrades at the same time`]], art: handFace(id), sound: 'win', yes: 'Give a job', no: 'Later', run: () => openMenu('jobs-' + id) }); } });
  };
  $('handList').append(el);
}
function drawHands() {
  for (const [id, card] of Object.entries(handCards)) {
    const h = HANDS[id], j = game.hands[id], why = R.hireBlocked(game, id), mine = id in game.hands;
    card.el.classList.toggle('in', mine);
    put(card.state, !mine ? 'Not hired' : j ? 'Busy' : 'Free');
    card.bar.hidden = !j;
    if (j) card.bar.value = 1 - (j.end - game.t) / j.ms;
    put(card.go, j ? `${jobText(j.id).replace(/^./, (c) => c.toUpperCase())}: ${left(j)}` : mine ? 'Give a job' : why === 'respect' ? `Joins at ${h.respect} respect`
      : `Hire: ${cash(h.cost)} dirty` + ({ storage: ' (needs a bigger Safehouse)', cash: ' (not enough dirty cash)' }[why] ?? ''));
    card.go.disabled = mine ? !!j : why !== null;
    card.go.classList.toggle('act', !card.go.disabled);
  }
}
$('jobList').innerHTML = [...Object.keys(R.BUILDINGS), ...Object.keys(R.CAPOS), ...Object.keys(R.UPS)].map((id) => `<button class="row" type="button" data-job="${id}"><span class="n">${id in R.UPS ? upPic(id) : id in R.CAPOS ? `<img src="../map/art/capo-${id}.webp" alt="">` : '<img class="pic" alt="">'}</span><span><b>${nameOf(id)}</b><small></small></span><em></em>${icon('next')}</button>`).join('');
$('jobList').onclick = (e) => {
  const id = e.target.closest('button')?.dataset.job, hand = split(menus.at(-1))[1];
  if (!id) return;
  if (id in R.BUILDINGS && !game.lvl[id]) startPlacing(id, hand); else askJob(id, hand);
};
function drawJobs(hand) {
  const busy = game.hands[hand];
  put($('sub'), busy ? 'Busy' : 'Free');
  put($('jobText'), busy ? `${HANDS[hand].name} is ${jobText(busy.id)}: ${left(busy)} left.` : `What should ${HANDS[hand].name} do? Times in green are in this right hand’s own trade.`);
  for (const el of $('jobList').children) {
    if (el.dataset.job in R.UPS) { drawUp(el, el.dataset.job, hand); el.hidden = ['capo', 'max', 'locked'].includes(R.upBlocked(game, el.dataset.job)); el.disabled ||= !!busy; continue; }
    const id = el.dataset.job, capo = id in R.CAPOS, l = (capo ? game.capos : game.lvl)[id], why = (capo ? R.capoBlocked : R.blocked)(game, id), j = R.job(game, id);
    el.hidden = capo && !l;
    if (!capo) drawPic(el.querySelector('.pic'), id);
    el.disabled = !!busy || why !== null;
    put(el.querySelector('small'), j ? `${HANDS[j.hand].name} is on it: ${left(j)} left` : why === 'max' ? 'Highest level' : why === 'locked' ? `Locked until Trap House Lv. ${capo ? l + 1 : R.needs(game, id)}`
      : `${capo ? `Train to Lv. ${l + 1}` : l ? `Upgrade to Lv. ${l + 1}` : 'Build'}: ${capo ? `${cash(R.capoCost(l))} dirty` : cash(R.price(game, id))}${{ storage: ' (needs a bigger Safehouse)', cash: ' (not enough)' }[why] ?? ''}`);
    put(el.querySelector('em'), j || ['max', 'locked'].includes(why) ? '' : duration(R.jobMs(game, id, hand)));
    el.classList.toggle('trade', R.inTrade(hand, id));
  }
}
// the faces over the map: lit when free, with a bar under each job
let shownHands = '';
function drawHandsButton() {
  const ids = Object.keys(game.hands), free = R.freeHands(game).length;
  if (shownHands !== (shownHands = ids.join())) $('handsBtn').firstElementChild.innerHTML = ids.map((id) => `<span data-hand="${id}"><img src="${handFace(id)}" alt=""><progress max="1" aria-hidden="true"></progress></span>`).join('');
  for (const el of $('handsBtn').firstElementChild.children) {
    const j = game.hands[el.dataset.hand];
    el.classList.toggle('busy', !!j);
    el.lastElementChild.value = j ? 1 - (j.end - game.t) / j.ms : 0;
  }
  put($('handsBtn').lastElementChild, `${free}/${ids.length} free`);
  const open = Object.keys(HANDS).some((id) => R.hireBlocked(game, id) === null);
  $('handsBtn').classList.toggle('dot', open);
  $('menu').querySelector('[data-open=hands]').classList.toggle('dot', open);
}

// the story of a capo or a gang boss, and what they change
const story = (id) => {
  const c = CHARACTERS[id], list = (cls, all) => all.map(([text]) => `<li class="${cls}">${text}</li>`).join('');
  return `<summary>${c.role}: read the story</summary><p><q>${c.line}</q></p><p>${c.story}</p><ul>${list('pro', [c.bonus, ...c.pros])}${list('con', c.cons)}</ul>${id in R.CAPOS ? `<small>What happens on a robbery counts when ${c.name} leads it. The rest helps as soon as ${c.name} has joined.</small>` : ''}`;
};
const capoCards = {}, face = (id) => `../map/art/capo-${id}.webp`;
for (const [id, c] of Object.entries(R.CAPOS)) {
  const el = document.createElement('div');
  el.className = 'capo';
  el.innerHTML = `<img src="${face(id)}" alt=""><h3>${c.name}<span></span></h3><p>${c.perk}</p><button type="button"></button><button class="skillsBtn" type="button" data-open="skills-${id}"></button><details>${story(id)}</details>`;
  capoCards[id] = { el, level: el.querySelector('span'), up: el.querySelector('button'), skills: el.querySelector('.skillsBtn') };
  capoCards[id].up.onclick = () => {
    const l = game.capos[id];
    if (l) { askJob(id); return; }
    ask({ title: `Recruit ${c.name}?`, yes: 'Recruit', text: () => `It costs ${cash(R.capoCost(l))} dirty cash. You have ${cash(game.res.dirty)}.`, ready: () => R.capoBlocked(game, id) === null, run: () => { if (R.payCapo(game, id)) popup({ title: `${c.name} is in`, text: `A new capo joined you. ${c.perk}`, lines: [['respect', 'Ready to lead your crew']], art: face(id), sound: 'win' }); } });
  };
  $('capoList').append(el);
  $('capo').append(new Option(c.name, id));
}
function drawCapos() {
  for (const [id, card] of Object.entries(capoCards)) {
    const l = game.capos[id], why = R.capoBlocked(game, id), j = R.job(game, id);
    card.el.classList.toggle('in', !!l);
    put(card.level, l ? `Lv. ${l}` : 'Not recruited');
    put(card.up, j ? `Training with ${HANDS[j.hand].name}: ${left(j)}` : why === 'max' ? 'Highest level' : why === 'respect' ? `Joins at ${R.CAPOS[id].respect} respect` : why === 'locked' ? `Locked until Trap House Lv. ${l + 1}`
      : `${l ? `Train to Lv. ${l + 1}` : 'Recruit'}: ${cash(R.capoCost(l))} dirty${l ? `, ${quickest(id)}` : ''}` + ({ busy: BUSY, storage: ' (needs a bigger Safehouse)', cash: ' (not enough dirty cash)' }[why] ?? ''));
    card.up.disabled = why !== null;
    const points = R.skillPoints(game, id);
    put(card.skills, points ? `Skills: ${pointText(points)} to spend` : 'Skills');
    card.skills.classList.toggle('dot', points > 0);
  }
}

// The skill tree of one capo: two trees side by side, and the signature skill below both.
const pointText = (n) => `${n} skill point${n === 1 ? '' : 's'}`;
let shownSkills = '';
function drawSkills(id) {
  const c = CHARACTERS[id], l = game.capos[id], points = R.skillPoints(game, id), now = JSON.stringify([id, l, game.skills[id], game.t >= game.rain]);
  put($('sub'), l ? `Lv. ${l}` : 'Not recruited');
  put($('skillText'), !l ? `${c.name} has to join first. Every level after the first gives a skill point.` : points ? `${pointText(points)} to spend. Skills stay for good.` : l < R.MAX_LEVEL ? `No skill points left. Train ${c.name} to Lv. ${l + 1} for the next one.` : 'Every skill point is spent.');
  if (shownSkills === (shownSkills = now)) return;
  const node = (tree, i, name, text) => {
    const has = game.skills[id][tree], why = R.skillBlocked(game, id, tree), got = i < has, next = i === has && !why;
    return `<button class="skill${got ? ' got' : next ? ' next' : ''}" type="button" data-tree="${tree}"${next ? '' : ' disabled'}><b>${name}</b><small>${text}</small><em>${got ? 'Learned' : next ? 'Learn: 1 point' : i === has && why === 'points' ? 'Needs a point' : tree === 'signature' ? 'Finish one tree first' : 'Locked'}</em></button>`;
  };
  $('skillTree').innerHTML = c.trees.map((t) => `<section><h3>${TREES[t].name}</h3>${TREES[t].skills.map((skill, i) => node(t, i, skill[0], effectText(skill))).join('')}</section>`).join('')
    + `<section class="signature"><h3>Signature skill</h3>${node('signature', 0, c.signature[0], c.signature[1] + (id === 'brass' && game.skills.brass.signature ? (R.rainReady(game, id) ? ' Ready now.' : ' Used; it comes back.') : ''))}</section>`;
}
$('skillTree').onclick = (e) => {
  const tree = e.target.closest('.skill')?.dataset.tree, id = split(menus.at(-1))[1];
  if (!tree || R.skillBlocked(game, id, tree)) return;
  const c = CHARACTERS[id], skill = TREES[tree]?.skills[game.skills[id][tree]], [name, text] = skill ? [skill[0], `${effectText(skill)}.${R.LEADS.includes(skill[1]) ? ` It counts when ${c.name} leads.` : ''}`] : c.signature;
  ask({ title: `Learn ${name}?`, yes: 'Learn it', ready: () => R.skillBlocked(game, id, tree) === null, text: () => `${text} It costs 1 of your ${pointText(R.skillPoints(game, id))} for ${c.name}, and it cannot be undone.`,
    run: () => { if (R.learn(game, id, tree)) { say(`${c.name} learned ${name}.`); sound('done'); } } });
};

// Crew upgrades: gear of each capo and training of the whole crew. One row each, here and on the job list of a right hand.
const upRow = (id) => `<button class="row" type="button" data-up="${id}"><span class="n">${upPic(id)}</span><span><b></b><small></small></span><em></em>${icon('next')}</button>`;
const SHORT = { attack: 'strength', loot: 'loot', back: 'crew back at once', risk: 'soldier risk' };
const upEffect = (id, l, words = true) => (R.UPS[id].street ? R.STREET[id].gives.map(([what, by]) => `+${percentOf(by * l)}${words ? ` ${EFFECTS[what]}` : ''}`).join(', ') : id === 'range' ? `+${percentOf(R.gun({ ups: { range: l } }))}${words ? ' strength for each weapon' : ''}` : (R.UPS[id].slot ? R.GEAR[R.UPS[id].slot].gives : [['attack', R.DRILLS.gym.by]]).map(([what, by]) => `${by < 0 ? '−' : '+'}${percentOf(Math.abs(by * l))}${words ? ` ${SHORT[what]}` : ''}`).join(', '));
// hand: on the job list of that right hand, which shows the time and not what you have
function drawUp(el, id, hand) {
  const { slot, name, needs } = R.UPS[id], l = game.ups[id], why = R.upBlocked(game, id), j = R.job(game, id), names = R.GEAR[slot]?.levels;
  put(el.querySelector('b'), hand ? name : slot ? (l ? names[l - 1] : `No ${slot} yet`) : `${name}${l ? `, Lv. ${l}` : ''}`);
  el.querySelector('img').classList.toggle('none', !l);
  const next = slot ? names[l] : `Lv. ${l + 1}`, problem = { busy: BUSY, storage: ' (needs a bigger Safehouse)', cash: ' (not enough dirty cash)' }[why] ?? '';
  put(el.querySelector('small'), j ? `${HANDS[j.hand].name} is on it: ${left(j)} left` : hand ? `${next}: ${cash(R.upCost(game, id))} dirty${problem}`
    : `${l ? `${upEffect(id, l)}. ` : ''}${why === 'max' ? 'The best there is.' : `${l ? `Next: ${next},` : `${next}:`} ${upEffect(id, l + 1, !l)}${why === 'locked' ? `, from Trap House Lv. ${needs(l)}` : problem}`}`);
  put(el.querySelector('em'), j || ['max', 'locked'].includes(why) ? '' : hand ? duration(R.jobMs(game, id, hand)) : cash(R.upCost(game, id)));
  el.classList.toggle('trade', !!hand && R.inTrade(hand, id));
  el.disabled = why !== null;
}
$('gearList').innerHTML = Object.entries(R.CAPOS).map(([capo, c]) => `<section data-capo="${capo}"><h3>${c.name}</h3><div class="list">${Object.keys(R.UPS).filter((id) => R.UPS[id].capo === capo).map(upRow).join('')}</div><small>Has to join first.</small></section>`).join('');
$('drillList').innerHTML = Object.keys(R.DRILLS).map(upRow).join('');
$('streetList').innerHTML = Object.keys(R.STREET).map(upRow).join('');
$('gearList').onclick = $('drillList').onclick = $('streetList').onclick = (e) => { const id = e.target.closest('[data-up]')?.dataset.up; if (id) askJob(id); };
function drawUps(page) {
  for (const el of $(page).querySelectorAll('[data-up]')) drawUp(el, el.dataset.up);
  for (const el of $(page).querySelectorAll('[data-capo]')) { const joined = !!game.capos[el.dataset.capo]; el.querySelector('div').hidden = !joined; el.lastElementChild.hidden = joined; }
}

// Named soldiers: who they are, and who is hurt or caught.
const personCard = (place, face, name, story = '') => {
  const el = document.createElement('div');
  el.className = 'capo';
  el.innerHTML = `<img src="${face}" alt=""><h3>${name}<span></span></h3><p></p><small></small><div><progress max="100" aria-label="Loyalty of ${name}" hidden></progress><button type="button"></button></div>${story}`;
  $(place).append(el);
  return { el, stamp: el.querySelector('h3 span'), info: el.querySelector('p'), small: el.querySelector('small'), bar: el.querySelector('progress'), go: el.querySelector('button') };
};
const soldierCards = Object.fromEntries(Object.entries(SOLDIERS).map(([id, c]) => [id, personCard('soldierList', soldierFace(id), c.name, `<details><summary>Read the story</summary><p><q>${c.line}</q></p><p>${c.story}</p></details>`)]));
for (const [id, card] of Object.entries(soldierCards)) card.go.onclick = () => {
  const { name, cost, line } = SOLDIERS[id];
  if (game.soldiers[id]) ask({ title: `Bail out ${name}?`, yes: 'Pay bail', ready: () => game.soldiers[id].out === 'arrested' && R.isOut(game, id) && R.bailCost(game) <= game.res.dirty, text: () => `It costs ${cash(R.bailCost(game))} dirty cash. You have ${cash(game.res.dirty)}. Without it, ${name} is back in ${duration(game.soldiers[id].until - game.t)}.`, run: () => { if (R.bail(game, id)) say(`${name} is out.`); } });
  else ask({ title: `Recruit ${name}?`, yes: 'Recruit', ready: () => R.soldierBlocked(game, id) === null, text: () => `It costs ${cash(cost)} dirty cash. You have ${cash(game.res.dirty)}.`,
    run: () => { if (R.recruit(game, id)) popup({ title: `${name} is in`, text: line, lines: [['crew', traitText(id)]], art: soldierFace(id), sound: 'win' }); } });
};
const traitText = (id) => effectText([, SOLDIERS[id].trait[0], R.traitNow(game, id)]);
function drawSoldiers() {
  for (const [id, card] of Object.entries(soldierCards)) {
    const one = game.soldiers[id], out = one && R.isOut(game, id) ? one.out : null, why = R.soldierBlocked(game, id), next = one && R.RANKS[R.rank(one.jobs) + 1];
    card.el.classList.toggle('in', !!one);
    put(card.stamp, !one ? 'Not in yet' : out === 'hurt' ? 'Hurt' : out ? 'Caught' : R.RANKS[R.rank(one.jobs)].name);
    card.stamp.classList.toggle('stamp-bad', !!out);
    put(card.info, traitText(id));
    put(card.small, !one ? '' : out ? `Back in ${duration(one.until - game.t)}` : `Ready.${next ? ` ${many(next.from - one.jobs, 'robbery').replace('robberys', 'robberies')} to ${next.name}.` : ' The highest rank.'}`);
    card.go.hidden = !!one && out !== 'arrested';
    card.go.parentElement.hidden = card.go.hidden;
    put(card.go, one ? `Pay bail: ${cash(R.bailCost(game))} dirty${R.bailCost(game) > game.res.dirty ? ' (not enough)' : ''}` : why === 'respect' ? `Joins at ${SOLDIERS[id].respect} respect` : `Recruit: ${cash(SOLDIERS[id].cost)} dirty` + ({ storage: ' (needs a bigger Safehouse)', cash: ' (not enough)' }[why] ?? ''));
    card.go.disabled = one ? R.bailCost(game) > game.res.dirty : why !== null;
    card.go.classList.toggle('act', !card.go.disabled);
  }
}

// Loyalty: one card for each capo who joined.
const loyalCards = Object.fromEntries(Object.entries(R.CAPOS).map(([id, c]) => [id, personCard('loyalList', face(id), c.name)]));
for (const [id, card] of Object.entries(loyalCards)) card.go.onclick = () => ask({ title: `Give ${R.CAPOS[id].name} a cut?`, yes: 'Give it', ready: () => R.cutBlocked(game, id) === null, text: () => `It costs ${cash(R.cutCost(game))} dirty cash. You have ${cash(game.res.dirty)}. Loyalty goes up by 20.`, run: () => { if (R.giveCut(game, id)) say(`${R.CAPOS[id].name} counts it twice and nods.`); } });
const MOOD_TEXT = { Loyal: '+10% strength and loot when leading.', Steady: 'Does the job. No bonus, no trouble.', Slacking: '−15% strength and loot when leading.', Flipped: '−40% strength and loot when leading. Talks, too: raids on you take a quarter more.' };
const sour = (id) => game.capos[id] && R.mood(game.loyal[id]).by < 0;
function drawLoyalty() {
  for (const [id, card] of Object.entries(loyalCards)) {
    const n = game.loyal[id], { name } = R.mood(n), why = R.cutBlocked(game, id);
    card.el.hidden = !game.capos[id];
    card.el.classList.add('in');
    put(card.stamp, name); card.stamp.classList.toggle('stamp-bad', sour(id));
    put(card.info, MOOD_TEXT[name]); put(card.small, `Loyalty ${Math.round(n)} of 100`);
    card.bar.hidden = false; card.bar.value = n;
    put(card.go, why === 'full' ? 'Happy for now' : `Give a cut: ${cash(R.cutCost(game))} dirty${why === 'cash' ? ' (not enough)' : ''}`);
    card.go.disabled = why !== null;
    card.go.classList.toggle('act', !why);
  }
}

// The crew menu: one line for each part, with how it stands.
$('crewLinks').innerHTML = [['capos', `<img src="${face('brass')}" alt="">`], ['soldiers', `<img src="${soldierFace('bishop')}" alt="">`], ['gear', '<img class="pic" src="icons/vest.webp" alt="">'], ['training', '<img class="pic" src="icons/gym.webp" alt="">'], ['loyalty', '<img class="pic" src="icons/clean.webp" alt="">']].map(([id, img]) => row(id, img, TITLES[id])).join('');
function drawCrew() {
  const capos = Object.keys(R.CAPOS).filter((id) => game.capos[id]), points = capos.reduce((n, id) => n + R.skillPoints(game, id), 0), soldiers = Object.keys(game.soldiers), out = soldiers.length - R.ready(game).length, bad = capos.filter(sour);
  put($('crew').querySelector('p'), crewText());
  const text = {
    capos: `${capos.length} of ${Object.keys(R.CAPOS).length} joined${points ? `, ${pointText(points)} to spend` : ''}`,
    soldiers: soldiers.length ? `${soldiers.length} of ${Object.keys(SOLDIERS).length} joined${out ? `, ${out} out` : ''}` : 'Nobody yet',
    gear: 'A weapon, a vest and a car for each capo', training: Object.keys(R.DRILLS).map((id) => `${nameOf(id)} Lv. ${game.ups[id]}`).join(', '),
    loyalty: bad.length ? bad.map((id) => `${R.CAPOS[id].name}: ${R.mood(game.loyal[id]).name.toLowerCase()}`).join(', ') : 'Nobody is slacking',
  };
  for (const el of $('crewLinks').children) put(el.querySelector('small'), text[el.dataset.open]);
}

// Who goes along: the highest ranks, until the player picks.
let chosen = null;
const along = () => { const ready = R.ready(game); return chosen ? chosen.filter((id) => ready.includes(id)) : ready.sort((a, b) => game.soldiers[b].jobs - game.soldiers[a].jobs).slice(0, R.ALONG); };
let shownAlong = '';
function drawAlong() {
  const ids = Object.keys(game.soldiers), going = along();
  $('alongBox').hidden = !ids.length;
  put($('alongText'), `Soldiers who go along: ${going.length} of ${R.ALONG}`);
  if (shownAlong !== (shownAlong = ids.join())) $('along').innerHTML = ids.map((id) => `<button type="button" data-id="${id}"><img src="${soldierFace(id)}" alt=""><b>${SOLDIERS[id].name}</b><small></small></button>`).join('');
  for (const b of $('along').children) {
    const id = b.dataset.id, out = R.isOut(game, id);
    b.disabled = out; b.ariaPressed = going.includes(id);
    put(b.querySelector('small'), out ? `${game.soldiers[id].out === 'hurt' ? 'Hurt' : 'Caught'}: ${duration(game.soldiers[id].until - game.t)}` : R.RANKS[R.rank(game.soldiers[id].jobs)].name);
  }
}
$('along').onclick = (e) => { const id = e.target.closest('button')?.dataset.id, going = along(); if (id) { chosen = going.includes(id) ? going.filter((x) => x !== id) : [...going, id].slice(-R.ALONG); draw(); } };
const andList = (all) => all.filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1');
const soldierLines = (r) => r.soldiers.map(({ id, out, rank }) => (out ? ['crew', `${SOLDIERS[id].name} ${out === 'hurt' ? 'got hurt' : 'got caught'}: back in ${duration(game.soldiers[id].until - game.t)}`] : rank && ['respect', `${SOLDIERS[id].name} is now ${rank}`]));

let wanted = Infinity;   // how many to send; everyone until the player picks a number
const crewToSend = () => Math.min(wanted, Math.floor(game.crew));
const armed = (crew) => ($('arm').firstElementChild.checked ? R.gunsFor(game, crew) : 0);   // how many weapons go along
const percent = (gang, capo, crew) => { const p = R.robOdds(game, gang, capo, crew, armed(crew), along()) * 100; return p < 1 ? '<1%' : Math.round(p) + '%'; };
const lootText = (gang, capo) => { const loot = R.robLoot(game, gang, capo, along()); return `$${hud(loot.dirty)} dirty, ${hud(loot.product)} product`; };
const crewText = () => (game.crew < 1 ? 'Your crew is resting.' : `${num(game.crew)} of ${R.crewMax(game.lvl.trap)} crew ready${game.res.weapons >= 1 ? `, ${many(game.res.weapons, 'weapon')}` : ''}.`) + ` A full crew rests ${num(R.crewMinutes(game))} minutes.`;
function askCrew(gang, capo, crew) {
  const revenge = gang in game.grudges;
  ask({ title: revenge ? `Hit back at ${R.GANGS[gang].name}?` : `Rob ${R.GANGS[gang].name}?`, yes: revenge ? 'Hit back' : 'Rob them', ready: () => crew() >= 1,
    text: () => `${R.CAPOS[capo].name} takes ${andList([`${crew()} of your crew`, ...along().map((id) => SOLDIERS[id].name), armed(crew()) && many(armed(crew()), 'weapon')])} to ${gangName(gang)}. ${percent(gang, capo, crew())} chance. Win or lose, they have to rest after${armed(crew()) ? ' and the weapons are used up' : ''}.${R.rainReady(game, capo) ? ' Brass Rain makes them hit twice as hard this time.' : ''}${along().length ? ` If it goes wrong, a soldier has a ${percentOf(R.risk(game, capo, along(), false))} chance to get hurt or caught.` : ''}`, run: () => sendCrew(gang, capo, crew()) });
}
function sendCrew(gang, capo, crew) {
    const guns = armed(crew), r = R.rob(game, gang, capo, crew, game.guide === null ? Math.random : () => 0, guns, along()), used = guns && ['weapons', `${many(guns, 'weapon')} used up`];   // the guided robberies always work
    if (!r) return;
    const who = gangName(gang);
    log(r.won ? `${r.revenge ? `Revenge on ${who}` : `You robbed ${who}`}: got ${haulText(r)}, +${r.respect} respect.` : `${who} held you off. You got ${haulText(r)}${r.safe ? ', but the whole crew got away' : ', and the crew needs rest'}.`);
    popup(r.won
      ? { title: r.revenge ? 'Paid back' : 'You robbed them', text: `${R.CAPOS[capo].name} is back from ${who}.${r.dirty || r.product ? '' : ' You had no room for the loot.'}`, sound: 'win', ...(R.canSign(game, gang) ? { yes: 'Sign their wall', no: 'Later', run: () => openTag(gang) } : { yes: 'Nice' }), art: face(capo),
        lines: [r.dirty && ['dirty', `+${cash(r.dirty)} dirty cash`], r.product && ['product', `+${num(r.product)} product`], ['respect', `+${r.respect} respect`], ...soldierLines(r), used] }
      : { title: 'They held you off', text: `${who} was too strong this time. ${r.dirty || r.product ? `${R.CAPOS[capo].name} still grabbed something on the way out.` : 'You got nothing.'}`,
        lines: [r.dirty && ['dirty', `+${cash(r.dirty)} dirty cash`], r.product && ['product', `+${num(r.product)} product`], ['crew', r.safe ? 'Nobody was caught: the crew is ready' : 'Your crew needs rest'], ...soldierLines(r), used], art: face(capo), sound: 'lose' });
}
// best odds first; the order only changes when the menu opens, so rows never move under a finger
function buildRob() {
  $('robList').innerHTML = Object.keys(R.GANGS).map((id) => [id, R.robOdds(game, id, strongest(id), R.crewMax(game.lvl.trap))]).sort((a, b) => b[1] - a[1]).map(([id]) => row('gang-' + id, `<img src="${boss(id)}" alt="">`, R.GANGS[id].name)).join('');
}
$('tower').innerHTML = row('tower', '<img class="pic" src="side/art/vault-bag.webp" alt="">', 'One More Floor');
function openTower() {
  openSide('vault', 'One More Floor', { crew: Object.keys(R.CAPOS).filter((id) => game.capos[id]), unit: R.vaultUnit(game), best: game.vault.best, start: () => { const ok = R.startVault(game); save(); return ok; },
    end: (bag, rang) => sideDid(() => { const r = R.endVault(game, bag, rang); log(`The bank tower: ${cash(r.got)} dirty cash.${r.police ? ' The alarm went off.' : ''}`); return r; }) });
}
// Your Tag: on its own it opens at the wall or on your street, with a gang right at that gang's wall. The picture stays on this device.
function openTag(gang) {
  const them = (id) => ({ id, gang: R.GANGS[id].name, level: R.wallLevel(game, id), tag: TAGS[id] });
  openSide('tag', 'Your tag', { pic: game.tag.pic, wall: gang && them(gang), over: game.tag.over && them(game.tag.over), save: (pic) => { const ok = R.setTag(game, pic); save(); return ok; },
    sign: (id, clean, back) => sideDid(() => { const n = R.signWall(game, id, clean, back); log(`${back ? 'You took your billboard back from' : 'Your tag is on the wall of'} ${gangName(id)}. +${n} respect.`); return n; }) });
}
// Pink Slips: the same street, and every car that was won stands on the block.
function openRace() {
  const car = (gang) => R.RACES[gang].car;
  openSide('race', 'Pink Slips', { racers: R.racers(game), gains: Object.fromEntries(Object.entries(R.RACES).map(([id, r]) => [id, giveText(r.gives)])), won: game.race.won.map(car), held: { ...game.race.held }, free: !R.raceBlocked(game), again: duration(midnight()),
    start: (id, mine) => { const ok = R.startRace(game, id, mine); save(); return ok; },
    end: (id, mine, won) => sideDid(() => { const r = R.endRace(game, id, mine, won); log(won ? `You beat ${R.GANGS[id].boss} of ${gangName(id)} in a race.${r.won ? ' The car is yours.' : ''}` : `${R.GANGS[id].boss} of ${gangName(id)} beat you in a race.${r.lost ? ' Your car is gone.' : ''}`); return r; }) });
}
$('sign').onclick = () => openTag(split(menus.at(-1))[1]);
function drawRob() {
  const shut = R.vaultBlocked(game), room = R.room(game).dirty - game.res.dirty;
  put($('tower').querySelector('small'), shut === 'capo' ? 'A bank tower at night. Needs two capos' : shut ? `The guards are awake. Again in ${duration(midnight())}` : `A bank tower at night. Room for ${cash(Math.max(0, room))} dirty`);
  $('tower').firstChild.disabled = !!shut;
  put($('crewText'), crewText());
  const crew = Math.floor(game.crew);
  for (const el of $('robList').children) {
    const gang = split(el.dataset.open)[1];
    put(el.querySelector('small'), `Simulated. ${R.eventNow(game)?.gang === gang ? 'In a turf fight. ' : ''}${lootText(gang, 'brass')}`);
    put(el.querySelector('em'), crew < 1 ? '' : percent(gang, strongest(gang), crew));
    el.classList.toggle('grudge', gang in game.grudges);
  }
}
function drawGang(gang) {
  const g = game.gangs[gang], crew = Math.floor(game.crew), capo = $('capo').value, power = R.ranking(game).find((r) => r.id === gang).power;
  put($('sub'), 'Simulated');
  if (!$('bossFace').src.endsWith(boss(gang).slice(2))) { $('bossFace').src = boss(gang); $('bossStory').open = false; }
  if ($('bossStory').dataset.id !== gang) { $('bossStory').dataset.id = gang; $('bossStory').innerHTML = story(gang); }
  put($('gangInfo'), `Run by ${R.GANGS[gang].boss}. Trap House Lv. ${g.lvl.trap}, ${num(power)} power. Winning gets you ${lootText(gang, capo)}.${R.eventNow(game)?.gang === gang ? ` They are in a turf fight for ${duration(R.eventNow(game).end - game.t)} more: easier to rob.` : ''}`);
  for (const [id, c] of Object.entries(R.CAPOS)) {
    const option = $('capo').querySelector(`[value=${id}]`), l = game.capos[id];
    option.disabled = !l;
    put(option, `${c.name}${l ? `, Lv. ${l}${sour(id) ? `, ${R.mood(game.loyal[id]).name.toLowerCase()}` : ''}. ${c.perk}` : ' (not recruited)'}`);
  }
  $('capo').disabled = false;
  if (!$('capoFace').src.endsWith(face(capo).slice(2))) $('capoFace').src = face(capo);
  $('visit').hidden = guest === gang;
  const signed = game.tag.walls.includes(gang);
  $('sign').hidden = !game.tag.pic || !(signed || R.canSign(game, gang));
  put($('sign'), signed ? 'Your tag is on their wall' : 'Spray your tag on their wall'); $('sign').disabled = signed;
  $('send').max = Math.max(1, crew);
  $('send').value = Math.max(1, crewToSend());
  $('send').disabled = crew < 1;
  put($('sendText'), crew < 1 ? crewText() : `Send ${crewToSend()} of ${crew} crew`);
  const guns = R.gunsFor(game, crewToSend());
  drawAlong();
  $('arm').hidden = guns < 1;
  put($('arm').lastElementChild, `Take ${many(guns, 'weapon')} along. They are used up.`);
  const button = $('gang').querySelector('.act');
  put(button, crew < 1 ? 'Crew is resting' : `${gang in game.grudges ? 'Take revenge' : 'Rob them'}: ${percent(gang, capo, crewToSend())} chance`);
  button.disabled = crew < 1;
}
$('send').oninput = () => { wanted = $('send').valueAsNumber >= Number($('send').max) ? Infinity : $('send').valueAsNumber; draw(); };
$('capo').onchange = $('arm').onchange = () => draw();
$('gang').querySelector('.act').onclick = () => askCrew(split(menus.at(-1))[1], $('capo').value, crewToSend);

let shownGrudges = '';
function drawRevenge() {
  const ids = Object.keys(game.grudges).reverse(), crew = Math.floor(game.crew);
  if (shownGrudges !== (shownGrudges = ids.join())) {
    $('revenge').innerHTML = ids.map((id) => `<div class="hit"><div class="led"><img src="${boss(id)}" alt=""><p></p></div><button class="act" type="button" data-hit="${id}"></button></div>`).join('') || '<p>Nobody owes you anything right now.</p>';
  }
  for (const button of $('revenge').querySelectorAll('button')) {
    const gang = button.dataset.hit;
    put(button.previousElementSibling.querySelector('p'), `${gangName(gang)} took ${haulText(game.grudges[gang])}.`);
    put(button, crew < 1 ? 'Crew is resting' : `Hit back with all ${crew}: ${percent(gang, strongest(gang), crew)} chance`);
    button.disabled = crew < 1;
  }
}
$('revenge').onclick = (e) => { const gang = e.target.closest('button')?.dataset.hit; if (gang) askCrew(gang, strongest(gang), () => Math.floor(game.crew)); };

let shownRanking = '';
function drawRanks() {
  const rows = R.ranking(game);
  put($('rankLinks').querySelector('small'), weekRow());
  if (shownRanking === (shownRanking = JSON.stringify(rows))) return;
  const focused = document.activeElement?.closest('#ranking') && document.activeElement.dataset.open;
  $('ranking').innerHTML = rows.map((r, i) => {
    const text = `Trap House Lv. ${r.trap}, ${num(r.power)} power`;
    return `<li>${r.id === 'you' ? `<div class="row you"><span class="n">${i + 1}</span><span><b>Your crew</b><small>${text}</small></span></div>` : row('gang-' + r.id, i + 1, R.GANGS[r.id].name, `Simulated. ${text}`)}</li>`;
  }).join('');
  if (focused) $('ranking').querySelector(`[data-open=${focused}]`)?.focus();
}

const today = () => new Date().toLocaleDateString('sv');   // local day as 2027-01-31
const bonusRoom = () => R.room(game).clean - game.res.clean >= R.bonus(game);
const takeBonus = () => { if (R.takeBonus(game, today())) say('Daily bonus taken. Come back tomorrow for more.'); };
function drawBonus() {
  const ready = R.bonusReady(game, today()), room = bonusRoom(), button = $('bonus').querySelector('button');
  put($('bonus').querySelector('p'), ready ? 'Free clean cash, once a day. A bigger Safehouse gives a bigger bonus.' : 'You already took it today. Come back tomorrow.');
  button.hidden = !ready;
  put(button, room ? `Take ${cash(R.bonus(game))} clean cash` : `Make room for ${cash(R.bonus(game))} clean cash`);
  button.disabled = !room;
}
$('bonus').querySelector('button').onclick = () => ask({ title: 'Take your bonus?', yes: 'Take it', text: () => `You get ${cash(R.bonus(game))} clean cash. The next one is tomorrow.`,
  ready: () => R.bonusReady(game, today()) && bonusRoom(), run: takeBonus });

// Today: what is new every day. The three jobs and the streak, what happens on the street, the stories and the week.
const GOT = { clean: (n) => `${cash(n)} clean cash`, dirty: (n) => `${cash(n)} dirty cash`, product: (n) => `${num(n)} product`, weapons: (n) => many(n, 'weapon'), respect: (n) => `${num(n)} respect` };
const payLines = (got) => Object.entries(got).map(([k, n]) => [k, `+${GOT[k](n)}`]), payText = (got) => andList(Object.entries(got).map(([k, n]) => GOT[k](n)));
const midnight = () => new Date().setHours(24, 0, 0, 0) - Date.now();
const weekLeft = () => { const d = (8 - (new Date(Date.now() + midnight()).getDay() || 7)) % 7; return d ? many(d + 1, 'day') : duration(midnight()); };
const TASKS = {   // what it says, its picture, and where to do it
  sell: [(n) => `Sell ${num(n)} product`, 'product', 'b-grow'], wash: [(n) => `Put ${cash(n)} in the Car Wash`, 'dirty', 'b-front'], rob: [(n) => `Win ${n} robberies`, 'rob', 'rob'],
  crew: [(n) => `Send ${num(n)} of your crew out`, 'crew', 'rob'], respect: [(n) => `Earn ${n} respect`, 'respect', 'rob'], strong: [() => 'Rob a gang with a Trap House as high as yours', 'target', 'rob'],
  build: [(n) => `Give your right hands ${n} jobs`, 'buildings', 'hands'], guns: [(n) => `Take ${num(n)} weapons along`, 'weapons', 'rob'], along: [(n) => `Win ${n} robberies with a soldier along`, 'vest', 'rob'], cut: [() => 'Give a capo a cut', 'clean', 'loyalty'],
};
const jobsDone = () => game.daily.jobs.filter(R.jobDone).length;
function jobNews() {
  if (!R.canCollectAll(game)) { say('A daily job is done. Collect it under Menu, then Today.'); return; }
  popup({ title: 'All three done', text: `Your streak: ${many(R.streakNow(game), 'day')}. Do all three again tomorrow and it keeps growing.`, lines: payLines(R.streakPay(game)), sound: 'win', yes: 'Collect', no: 'Later', run: () => { closeMenus(); openMenu('today'); openMenu('daily'); } });
}
const take = (run, got) => play(() => { if (run()) say(`You got ${payText(got)}.`); });
$('streak').innerHTML = R.STREAK.map((pay, i) => `<li><img src="icons/${Object.keys(pay)[0]}.webp" alt=""><b><span>Day </span>${i + 1}</b></li>`).join('');
$('streakGo').onclick = () => take(() => R.collectAll(game), R.streakPay(game));
let shownDaily = '';
function drawDaily() {
  const { jobs, day } = game.daily, all = R.allDone(game), n = R.streakNow(game), now = all ? n : n + 1, pay = R.streakPay(game, now), job = R.amount(game, R.JOB_PAY), spot = (now - 1) % R.STREAK.length;
  put($('sub'), `${jobsDone()} of 3`);
  put($('dailyText'), !jobs.length ? 'The first three jobs come when the guide is over.' : `Three jobs a day. New ones in ${duration(midnight())}.`);
  for (const [i, el] of [...$('streak').children].entries()) { el.className = i < spot || (i === spot && all && game.daily.paid) ? 'got' : i === spot ? 'now' : ''; el.ariaCurrent = i === spot ? 'step' : null; }
  put($('streakText'), `${n ? `Streak: ${many(n, 'day')}. ` : ''}${all && game.daily.paid ? 'Today’s is yours. Come back tomorrow for the next one.' : `All three ${all ? 'are done' : 'done'}: ${payText(pay)}.`}`);
  $('streakGo').hidden = !R.canCollectAll(game);
  put($('streakGo'), R.hasRoom(game, pay) ? `Collect ${payText(pay)}` : `Make room for ${payText(pay)}`);
  $('streakGo').disabled = !R.hasRoom(game, pay);
  if (shownDaily !== (shownDaily = day + jobs.map((j) => j.id))) $('dailyList').innerHTML = jobs.map((j, i) => `<div class="task"><span class="n"><img class="pic" src="icons/${TASKS[j.id][1]}.webp" alt=""></span><div><b>${TASKS[j.id][0](j.need)}</b><progress max="${j.need}" aria-label="Progress"></progress><small></small></div><button type="button" data-i="${i}"></button></div>`).join('');
  for (const [i, el] of [...$('dailyList').children].entries()) {
    const j = jobs[i], done = R.jobDone(j), b = el.querySelector('button');
    el.classList.toggle('done', j.paid);
    el.querySelector('progress').value = j.had;
    put(el.querySelector('small'), j.paid ? 'Collected' : `${num(j.had)} of ${num(j.need)}. Pays ${payText(job)}`);
    put(b, !done ? 'Go there' : R.hasRoom(game, job) ? 'Collect' : 'No room');
    b.hidden = j.paid; b.disabled = done && !R.hasRoom(game, job); b.classList.toggle('act', done && !b.disabled);
  }
}
$('dailyList').onclick = (e) => {
  const i = Number(e.target.closest('button')?.dataset.i ?? -1), j = game.daily.jobs[i];
  if (!j) return;
  if (R.jobDone(j)) take(() => R.collect(game, i), R.amount(game, R.JOB_PAY)); else openMenu(TASKS[j.id][2]);
};

// What can happen on the street. Every one of them leads to a menu that is already there.
const EVENT = {
  buyer: { title: 'Rare buyer', face: () => '../map/art/face-buyer.webp', says: 'Mr. Sable: “I do not haggle. I overpay, once.”', text: () => `Somebody with money is in town and pays ${percentOf(R.EVENTS.buyer.more - 1)} more for your product.`, icon: 'product', line: () => `+${percentOf(R.EVENTS.buyer.more - 1)} for everything you sell`, go: () => 'b-grow', yes: 'Go and sell' },
  sweep: { title: 'Police raid', face: () => '../map/art/face-cop.webp', says: 'Lieutenant Crowe: “I am not in a hurry. You should be.”', text: () => `When the time is up, they take ${percentOf(R.EVENTS.sweep.share * R.lossCut(game.lvl.lookout))} of the dirty cash they find. Wash it or spend it: with less than ${cash(R.room(game).dirty * R.EVENTS.sweep.under)} they find nothing, and you get respect.`, icon: 'dirty', line: () => (R.hidden(game) ? 'You have almost none: you are safe' : `${cash(game.res.dirty)} dirty cash lies around`), go: () => 'b-front', yes: 'Go and wash' },
  turf: { title: 'Turf fight', face: (e) => boss(e.gang), says: '', text: (e) => `${gangName(e.by)} went after ${gangName(e.gang)}. While they fight, ${R.GANGS[e.gang].name} is easier to rob, and there is ${percentOf(R.EVENTS.turf.loot - 1)} more to carry.`, icon: 'rob', line: (e) => `${R.GANGS[e.gang].name}: easier to rob`, go: (e) => 'gang-' + e.gang, yes: 'Look at them' },
};
const eventPopup = (e) => { const t = EVENT[e.id]; return { title: t.title, text: t.text(e), lines: [[t.icon, t.line(e)], ['news', `${duration(e.end - game.t)} left`]], art: t.face(e), sound: 'lose', yes: t.yes, no: 'Later', run: () => openMenu(t.go(e)) }; };
function drawEvent() {
  const e = R.eventNow(game), t = e && EVENT[e.id];
  if (e && !e.seen) R.seeEvent(game);
  put($('sub'), e ? `${duration(e.end - game.t)}` : 'Quiet');
  $('event').querySelector('.led').hidden = $('eventGo').hidden = !e;
  $('eventSays').hidden = !t?.says;
  put($('eventInfo'), `${e ? '' : 'Nothing going on right now. '}${game.lvl.trap < 2 ? 'It starts when your Trap House is Lv. 2.' : 'A few times a day something happens: a rare buyer, a police raid, or a fight between two simulated gangs.'}`);
  if (!e) return;
  if (!$('eventFace').src.endsWith(t.face(e).slice(2))) $('eventFace').src = t.face(e);
  put($('eventText'), t.text(e)); put($('eventSays'), t.says); put($('eventGo'), t.yes);
}
$('eventGo').onclick = () => { const e = R.eventNow(game); if (e) openMenu(EVENT[e.id].go(e)); };

// Stories: everybody with a face has chapters, and one new one can be read a day.
const look = (id) => (id in R.CAPOS ? face(id) : boss(id));
const taleText = (id, sim = '') => {
  const t = R.tale(game, id), capo = id in R.CAPOS;
  return sim + (!t ? 'You know the whole story.' : t.open ? `Chapter ${t.n + 1} is ready${R.canRead(game) ? '' : ' for tomorrow'}.` : capo ? (t.have ? `Chapter ${t.n + 1} at Lv. ${t.need}.` : 'Has to join first.') : `Rob them ${t.need - t.have > 1 ? `${t.need - t.have} more times` : t.have ? 'once more' : 'once'} for chapter ${t.n + 1}.`);
};
function buildTales() {
  const open = R.openTales(game), first = (id) => (open.includes(id) ? 0 : game.read[id] ? 1 : 2);
  $('storyList').innerHTML = Object.keys(STORIES).sort((a, b) => first(a) - first(b)).map((id) => row('tale-' + id, `<img src="${look(id)}" alt="">`, CHARACTERS[id].name)).join('');
}
function drawStories() {
  put($('storiesText'), R.canRead(game) ? 'One new chapter a day. Capos open up with their level, bosses when you rob them.' : `You read today’s chapter. The next one in ${duration(midnight())}.`);
  for (const el of $('storyList').children) { const id = el.dataset.open.slice(5); put(el.querySelector('small'), taleText(id, id in R.CAPOS ? '' : 'Simulated gang. ')); put(el.querySelector('em'), `${game.read[id] ?? 0}/${STORIES[id].length}`); el.classList.toggle('dot', R.canRead(game) && !!R.tale(game, id)?.open); }
}
let shownTale = '';
function drawTale(id) {
  const t = R.tale(game, id), n = game.read[id] ?? 0, ready = t?.open && R.canRead(game);
  put($('sub'), `${n} of ${STORIES[id].length}`);
  if (!$('taleFace').src.endsWith(look(id).slice(2))) $('taleFace').src = look(id);
  put($('taleInfo'), `${CHARACTERS[id].role}${id in R.CAPOS ? '' : ` of ${gangName(id)}`}. ${taleText(id)}`);
  $('taleGo').hidden = !t?.open;
  put($('taleGo'), ready ? `Read chapter ${t.n + 1}` : `Chapter ${n + 1}: in ${duration(midnight())}`);
  $('taleGo').disabled = !ready;
  if (shownTale !== (shownTale = id + n)) $('taleList').innerHTML = STORIES[id].slice(0, n).map(([title, text], i) => `<article class="hit"><h3>${i + 1}. ${title}</h3><p>${text}</p></article>`).join('');
}
$('taleGo').onclick = () => {
  const id = split(menus.at(-1))[1], chapter = STORIES[id]?.[game.read[id] ?? 0], capo = id in R.CAPOS;
  play(() => { if (R.readTale(game, id)) popup({ title: chapter[0], text: chapter[1], art: look(id), sound: 'build', yes: 'Close', lines: [...payLines(R.TALE_PAY[capo ? 'capo' : 'gang']), capo && ['crew', `${CHARACTERS[id].name}: +10 loyalty`]] }); });
};

// The weekly ranking: points are the respect earned since Monday.
const weekPopup = ({ place: n, points, got }) => ({ title: `Week over: #${n}`, text: `You made ${many(points, 'point')} against 15 simulated gangs. A new week starts, and everybody is at zero.`, lines: payLines(got), sound: n < 4 ? 'win' : 'done' });
$('rankLinks').innerHTML = row('week', '<img class="pic" src="icons/respect.webp" alt="">', TITLES.week);
let shownWeek = '';
function drawWeek() {
  const rows = R.weekRanking(game), me = rows.findIndex((r) => r.id === 'you') + 1;
  put($('sub'), `#${me}`);
  put($('weekText'), `A point for every respect you earn: robberies, daily jobs and stories. Ends in ${weekLeft()}, then everybody starts at zero.`);
  put($('prizes'), `Prizes: ${R.PRIZES.map((p, i) => `#${i ? `${R.PRIZES[i - 1].to + 1} to ${p.to}` : 1}: ${payText(R.weekPrize(game, p.to))}`).join('. ')}.`);
  if (shownWeek === (shownWeek = JSON.stringify(rows))) return;
  $('weekList').innerHTML = rows.map((r, i) => `<li>${r.id === 'you' ? `<div class="row you"><span class="n">${i + 1}</span><span><b>Your crew</b></span><em>${num(r.points)}</em></div>` : `<div class="row"><span class="n">${i + 1}</span><span><b>${R.GANGS[r.id].name}</b><small>Simulated</small></span><em>${num(r.points)}</em></div>`}</li>`).join('');
}
const weekRow = () => `You are #${R.weekRanking(game).findIndex((r) => r.id === 'you') + 1} with ${many(game.week.you, 'point')}`;

// The list of it all. news(): is there something to collect or to read?
$('today').innerHTML = [['daily', 'target'], ['event', 'lights'], ['stories', 'news'], ['rat', '../../map/art/face-cop'], ['week', 'respect'], ['bonus', 'clean']].map(([id, pic]) => row(id, `<img class="pic" src="icons/${pic}.webp" alt="">`, TITLES[id])).join('');
const fresh = () => ({ daily: R.canCollectAll(game) || game.daily.jobs.some((j, i) => R.canCollect(game, i)), stories: R.canRead(game) && R.openTales(game).length > 0, rat: !R.ratBlocked(game), bonus: R.bonusReady(game, today()) });
// The Rat: one case a week, and it waits until somebody is accused.
function ratRow() {
  const shut = R.ratBlocked(game), calm = game.calm > game.t ? ` No police for ${duration(game.calm - game.t)}.` : '';
  return shut === 'people' ? 'Somebody will talk, once four people work for you' : shut ? `Case closed.${calm} A new one in ${weekLeft()}` : game.rat.file ? `The case is open.${calm}` : 'Somebody talks to the police. Find out who';
}
function openRat() {
  openSide('rat', 'The Rat', { people: R.people(game), n: game.rat.n, file: game.rat.file, keep: (f) => { R.keepCase(game, JSON.parse(JSON.stringify(f))); save(); },
    end: (who, kept) => sideDid(() => { const r = R.endCase(game, who, kept); log(r?.right ? `You found the rat. No police for ${r.hours} hours.` : 'You accused the wrong one. The rat is still there.'); return r; }) });
}
function drawToday() {
  const e = R.eventNow(game), n = R.openTales(game).length, dot = fresh(), text = {
    daily: `${jobsDone()} of 3 done${R.streakNow(game) ? `, streak ${many(R.streakNow(game), 'day')}` : ''}`, event: e ? `${EVENT[e.id].title}: ${duration(e.end - game.t)} left` : 'Quiet right now',
    stories: n ? `${many(n, 'chapter')} ready${R.canRead(game) ? '' : ', the next one tomorrow'}` : 'Rob gangs and train capos for more', week: weekRow(), rat: ratRow(), bonus: dot.bonus ? `${cash(R.bonus(game))} clean cash is waiting` : 'Taken. Back tomorrow',
  };
  for (const el of $('today').children) { put(el.querySelector('small'), text[el.dataset.open]); el.classList.toggle('dot', !!dot[el.dataset.open]); }
  $('today').querySelector('[data-open=rat]').disabled = !!R.ratBlocked(game);
}

let shownNews = -1;
function drawNews() {
  if (shownNews === (shownNews = news[0])) return;
  $('news').replaceChildren(...(news.length ? news : [{ text: 'Nothing has happened yet.', at: '' }]).map((n) => {
    const p = document.createElement('p'), small = document.createElement('small');
    small.textContent = n.at;
    p.append(n.text, small);
    return p;
  }));
}

const SIZES = { Small: 0.85, Normal: 1, Large: 1.15 }, SIZE_KEY = KEY + '-size';
const sizeName = () => (localStorage.getItem(SIZE_KEY) in SIZES ? localStorage.getItem(SIZE_KEY) : 'Normal');
for (const name in SIZES) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = name;
  button.onclick = () => { try { localStorage.setItem(SIZE_KEY, name); } catch { say('This browser is not letting the game save.'); } drawSize(); };
  $('sizes').append(button);
}
function drawSize() {
  document.documentElement.style.setProperty('--ui', SIZES[sizeName()]);
  for (const b of $('sizes').children) b.ariaPressed = b.textContent === sizeName();
}
drawSize();
for (const on of [true, false]) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = on ? 'On' : 'Off';
  button.onclick = () => { try { setSound(on); } catch { say('This browser is not letting the game save.'); } drawSound(); sound('cash'); };
  $('sounds').append(button);
}
function drawSound() { for (const b of $('sounds').children) b.ariaPressed = (b.textContent === 'On') === soundOn(); }
// menus start below the bars, whatever those hold
new ResizeObserver(() => document.documentElement.style.setProperty('--top', Math.ceil($('top').getBoundingClientRect().bottom) + 'px')).observe($('top'));

const online = createOnline({ power: () => R.power(game), page: () => menus.at(-1), ask, say, popup, time: duration, draw: () => draw() });
const DRAW = {
  ...online,
  ask: drawAsk,
  rob: drawRob, gang: drawGang, revenge: drawRevenge, ranks: drawRanks, crew: drawCrew, capos: drawCapos, soldiers: drawSoldiers, gear: () => drawUps('gear'), training: () => drawUps('training'), street: () => drawUps('street'), lots: drawLots, today: drawToday, daily: drawDaily, event: drawEvent, stories: drawStories, tale: drawTale, week: drawWeek, pick: drawPick, loyalty: drawLoyalty, hands: drawHands, jobs: drawJobs, skills: drawSkills, bonus: drawBonus, news: drawNews, alerts: drawAlerts, sound: drawSound,
  buildings: () => {
    const [lots, street, ...rest] = $('buildings').children, next = R.nextLot(game);
    put(lots.querySelector('small'), `${R.lotsHad(game)} of ${LOTS * 2} bought${!next ? '' : next.needs > game.lvl.trap ? `, next from Trap House Lv. ${next.needs}` : `, next ${cash(next.cost)}`}`);
    put(street.querySelector('small'), Object.keys(R.STREET).map((id) => `${nameOf(id)} ${game.ups[id]}`).join(', '));
    for (const el of rest) { const id = el.dataset.open.slice(2); el.classList.toggle('dot', R.canPick(game, id)); drawPic(el.querySelector('.pic'), id); put(el.querySelector('small'), R.canPick(game, id) ? `Lv. ${game.lvl[id]}. Choose what it becomes` : R.job(game, id) ? upgradeText(id) : game.lvl[id] ? `Lv. ${game.lvl[id]}` : R.needs(game, id) > game.lvl.trap ? `From Trap House Lv. ${R.needs(game, id)}` : 'Not built'); } },
  ...Object.fromEntries(Object.keys(R.BUILDINGS).map((id) => ['b-' + id, () => drawBuilding(id)])),
};
function draw() {
  nextPopup();
  if (!counting) drawBars();
  put($('rankNo'), `#${R.ranking(game).findIndex((r) => r.id === 'you') + 1}`);
  put($('respect'), `${num(game.res.respect)} respect`);
  put($('crewCount'), `${num(game.crew)}/${R.crewMax(game.lvl.trap)} crew`);
  $('revengeBtn').hidden = !Object.keys(game.grudges).length;
  const gift = Object.values(fresh()).some(Boolean);
  $('menu').querySelector('[data-open=today]').classList.toggle('dot', gift);
  const points = Object.keys(R.CAPOS).some((id) => R.skillPoints(game, id) > 0 || sour(id));
  $('menu').querySelector('[data-open=crew]').classList.toggle('dot', points);
  const choice = Object.keys(R.PICKS).some((id) => R.canPick(game, id));
  $('menu').querySelector('[data-open=buildings]').classList.toggle('dot', choice);
  $('menu').querySelector('[data-open=tag]').classList.toggle('dot', !!game.tag.over);
  $('menuBtn').classList.toggle('dot', gift || points || choice || !!game.tag.over);
  drawHandsButton();
  world.draw(game);
  drawView();
  drawPlacing();
  const [page, arg] = split(menus.at(-1));
  DRAW[page]?.(arg);
  drawGuide();
}

function endGuide() {
  log(GUIDE_END);
  popup({ title: 'The block is yours', text: GUIDE_END, sound: 'win', yes: 'Let’s go' });
}
function guideOn() {
  const was = game.guide;
  moveGuide(game);
  if (was !== null && game.guide === null) endGuide();
}
// What to press next on the way to the step's target, and how to say it. A building on the map has no button here.
function guideWay(step) {
  const now = menus.at(-1);
  if (placing && !now) return [$('placeYes'), ' Drag it where you want it.'];
  if (now === 'ask' && menus.at(-2) === step.menu) return [$('yes'), ''];
  if (now === step.menu) return [document.querySelector(step.target), ''];
  if (step.menu.startsWith('gang-')) return now === 'rob' ? [$('robList').querySelector(`[data-open=${step.menu}]`), ' Pick them from the list.'] : [$('robBtn'), ' Tap Rob.'];
  if (step.menu === 'revenge') return [$('revengeBtn'), ' Tap the red button.'];
  return [null, ` Tap the ${R.BUILDINGS[step.menu.slice(2)].name}.`];
}
let shownGuide = null, lastTarget = null;
function drawGuide() {
  const step = game.guide === null ? null : GUIDE[game.guide];
  $('coach').hidden = !step || !!current;
  $('note').hidden = !!step;
  if (shownGuide !== game.guide) {
    shownGuide = game.guide;
    for (const b of document.querySelectorAll('#left button, #dock button, #pages button:not(#yes)')) b.disabled = false;
    if (menus.length && menus.at(-1) !== step?.menu) { closeMenus(); return; }   // closing draws again
  }
  const [target, hint] = step ? guideWay(step) : [null, ''];
  world.highlight(step && !target ? step.menu.slice(2) : null);
  if (target !== lastTarget) {
    lastTarget?.classList.remove('target');
    target?.classList.add('target');
    lastTarget = target;
    if (target && menus.length) target.scrollIntoView({ block: 'nearest' });
  }
  if (!step) return;
  const going = R.job(game, step.menu.slice(2));   // the step's own building is going up: nothing to press
  put($('coach').querySelector('p'), going ? step.text(game, haulText) : step.text(menus.at(-1) === step.menu ? game : { ...game, hands: { toolbox: null } }, haulText) + hint);
  for (const b of document.querySelectorAll('#left button, #dock button, #pages button:not(#yes, #no), #pages select, #pages input')) if (b !== target) b.disabled = true;
  if (target?.dataset.open) target.disabled = false;
}
$('skip').onclick = () => {
  menus.length = 0;
  ask({ title: 'Skip the guide?', yes: 'Skip it', text: () => 'It will not come back. Your game goes on from here.', run: () => { game.guide = null; endGuide(); } });
};

const ERASE = { title: 'Erase this game?', yes: 'Erase it', danger: true, text: () => `Everything you have on this device is gone, and you start over. It cannot be undone.${online.known() ? ' Your name and your faction stay.' : ''}`, run: () => {
  localStorage.removeItem(KEY);
  wanted = Infinity; chosen = null;
  $('capo').value = 'brass';
  news.length = line.length = 0;
  for (const k in shown) delete shown[k];
  shownGuide = null;
  if (view !== 'block') setView('block');
  load(); closeMenus();
} };
const leave = () => { away = { before: structuredClone(game), events: [] }; };
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { leave(); save(); if (phone) planAlerts(); return; }
  phone?.cancel({ notifications: ALERTS });
  const { before, events } = away ?? { before: structuredClone(game), events: [] };
  away = null;
  events.push(...R.advance(game, Date.now()));
  report(before, events);
  draw();
});
addEventListener('pagehide', save);
// a second open tab follows the first instead of overwriting it
addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) { game = R.parseSave(e.newValue) ?? game; draw(); } });

load(); save(); draw();
if (document.hidden) leave();
setInterval(() => { tick(); if (!document.hidden && !side) draw(); }, 250);
setInterval(() => { if (!document.hidden) save(); }, 5000);
