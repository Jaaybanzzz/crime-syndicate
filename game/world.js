// Puts the map (../map) behind the menus. It holds no game state of its own: everything it changes goes through rules.js.
import * as R from './rules.js?v=1798904575';
import { HANDS, TAGS } from './characters.js?v=1798904575';
import { shape } from './icons.js?v=1798904575';
import { SIZE, PAIRS, fits, offers, touching, rivalLayout, turf, HOMES } from '../map/layout.js?v=1798904575';
import { createStage } from '../map/stage.js?v=1798904575';
import { createBlock } from '../map/block.js?v=1798904575';
import { createCity } from '../map/city.js?v=1798904575';

// a piece of photo paper pinned over a building; what is drawn next goes on it, from the middle of its top edge, until restore()
function card(c, x, y, w, h, turn) {
  c.save();
  c.translate(x, y); c.rotate(turn);
  c.shadowColor = '#000a'; c.shadowBlur = 5; c.shadowOffsetY = 2;
  c.fillStyle = '#e6dbbf'; c.fillRect(-w / 2, 0, w, h);
  c.shadowColor = 'transparent';
}

// The billboard: the player's tag on old paper, and over it the name of a gang that painted over it. Made once for each picture.
const SIGN = { key: null };
function billboard({ pic, over }) {
  if (!pic) return null;
  if (SIGN.key === pic + over) return SIGN.cv;
  SIGN.key = pic + over;
  const cv = SIGN.cv = Object.assign(document.createElement('canvas'), { width: 384, height: 192 }), c = cv.getContext('2d'), img = new Image();
  const put = () => {
    c.fillStyle = '#d8cdb4'; c.fillRect(0, 0, 384, 192);
    const k = Math.min(360 / img.naturalWidth, 176 / img.naturalHeight), w = Math.min(360, img.naturalWidth * k * 1.25), h = img.naturalHeight * k;
    c.drawImage(img, 192 - w / 2, 96 - h / 2, w, h);
    if (!over) return;
    const [word, , fill, line, back] = TAGS[over];
    c.font = "150px 'Permanent Marker', cursive"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.save(); c.translate(192, 100); c.scale(Math.min(1, 320 / c.measureText(word).width), 1);
    for (const [colour, width] of [[back, 44], [line, 24], [fill, 0]]) { c.strokeStyle = c.fillStyle = colour; c.lineWidth = width; if (width) c.strokeText(word, 0, 0); c.fillText(word, 0, 0); }
    c.restore();
  };
  img.onload = () => document.fonts.load("20px 'Permanent Marker'").then(put, put);
  img.src = pic;
  return cv;
}

export function createWorld(el, ui) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Map. Every building is also in Menu, and every gang is also in Rob.');
  el.append(canvas);

  let game = R.newGame(Date.now()), ranking = [], owner = {}, levels = null;
  const CHOICES = Object.fromEntries([...new Set(Object.values(R.PICKS).flat().map((p) => p.icon))].map((k) => { const img = new Image(); img.src = `icons/${k}.webp`; return [k, img]; }));
  const saleText = () => { const next = game.guide === null && R.nextLot(game); return !next ? null : next.needs > game.lvl.trap ? `From Lv. ${next.needs}` : `$${next.cost.toLocaleString('en-US')}`; };
  const full = (k) => game.res[k] >= R.room(game)[k];
  const stage = createStage(canvas);
  const block = createBlock({
    lvl: () => game.lvl, layout: () => game.layout,
    state: () => ({ tag: billboard(game.tag), cars: R.parked(game).map((gang) => R.RACES[gang].car), street: game.ups, event: R.eventNow(game)?.id, pick: (id) => (id in game.picks ? CHOICES[R.PICKS[id][game.picks[id]].icon] : null), lot: saleText(), crew: game.crew, washing: full('clean') ? 0 : game.washing, productFull: full('product'), build: (id) => { const j = R.job(game, id); return j && ui.time(j.end - game.t); } }),
    onPick(what) {
      if (what?.ghost) ui.draw();
      else if (what?.junk !== undefined) askJunk(what.junk);
      else if (what?.lot) ui.lot(what.lot);
      else ui.pick(what?.building ?? null);
    },
  });
  // Signs over buildings that want something. Not during the guide, which does its own pointing.
  const SIGNS = Object.fromEntries(['product', 'dirty', 'up', 'pick'].map((k) => [k, { shape: shape(k) }]));
  for (const k of ['product', 'dirty']) { SIGNS[k].img = new Image(); SIGNS[k].img.src = `icons/${k}.webp`; }
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function wants(id) {
    if (game.guide !== null) return null;
    if (R.canPick(game, id)) return 'pick';
    if (R.job(game, id)) return null;
    if (id === 'grow' && R.sellable(game) > 0 && game.res.product >= R.room(game).product / 2) return 'product';
    if (id === 'front' && game.washing < 1 && R.loadable(game) >= 1) return 'dirty';
    return R.blocked(game, id) === null ? 'up' : null;
  }
  let signs = [];
  const faces = Object.fromEntries(Object.keys(HANDS).map((id) => { const img = new Image(); img.src = `../map/art/hand-${id}.webp`; return [id, img]; }));
  const home = {
    ...block.scene,
    labels(c, toScreen, zoom) {
      block.scene.labels(c, toScreen, zoom);
      signs = block.ghost() ? [] : block.tops(zoom).map(({ id, at }) => ({ id, sign: SIGNS[wants(id)], at: toScreen(at) })).filter((s) => s.sign);
      // whoever is at work looks out over the building
      for (const { id, at } of block.ghost() ? [] : block.tops(zoom)) {
        const j = R.job(game, id), [x, y] = toScreen(at), img = faces[j?.hand];
        if (!img?.naturalWidth) continue;
        card(c, x, y - 64, 40, 46, -0.05);
        c.drawImage(img, 120, 60, 272, 272, -17, 3, 34, 34);
        c.restore();
      }
      for (const { sign, at: [x, y] } of signs) {
        const bob = still.matches ? 0 : Math.sin(performance.now() / 260 + x) * 2;
        const k = !sign.img && signs.length > 4 ? 0.62 : 1;   // arrows get smaller when nearly every building has one
        card(c, x, y - 21 - 31 * k + bob, 30 * k, 30 * k, 0.05);
        if (sign.img?.naturalWidth) c.drawImage(sign.img, -13, 2, 26, 26);
        else { c.translate(-9 * k, 6 * k); c.scale(3 / 4 * k, 3 / 4 * k); c.fillStyle = '#1b1509'; c.fill(sign.shape, 'evenodd'); }
        c.restore();
      }
    },
    tap(at, [x, y]) {
      const s = signs.find((s) => Math.abs(x - s.at[0]) < 22 && Math.abs(y - s.at[1] + 38) < 22);
      if (s && !block.ghost()) ui.pick(s.id); else block.scene.tap(at, [x, y]);
    },
  };
  const rank = (id) => { const i = ranking.findIndex((r) => r.id === id); return { place: i + 1, name: id === 'you' ? 'You' : R.GANGS[id].name, ...ranking[i] }; };
  const city = createCity({ owner: () => owner, rank, grudges: () => game.grudges, fight: () => R.eventNow(game)?.gang, onPick: (id) => id && ui.gang(id) });

  function askJunk(i) {
    ui.ask({
      title: 'Clear this junk?', yes: 'Clear it', on: i,
      text: () => `It is gone for good. You get $${R.junkWorth(game, i)} dirty cash.`,
      run() { const found = R.clearJunk(game, i); if (found !== null) ui.say(`Cleared. You found $${found} dirty cash in it.`); },
    });
  }
  // what this spot is good for, while a building is being placed
  const perk = (id) => Object.entries(PAIRS).filter((pair) => pair.includes(id) && touching(block.planned(), ...pair))
    .map(([a, b]) => ` Next to the ${R.BUILDINGS[b].name}, the ${R.BUILDINGS[a].name} works 10% faster.`).join('');

  stage.show(home);
  return {
    draw(now) {
      game = now;
      ranking = R.ranking(game);
      owner = turf(ranking).owner;
      for (const id in SIZE) if (levels && game.lvl[id] > levels[id]) block.celebrate(id);
      levels = { ...game.lvl };
    },
    highlight: block.highlight,
    select(on, gang) { block.select(on); city.pick(gang); },   // what the open menu is about gets an outline
    reveal(on, height) { if (on in HOMES) stage.reveal(city.spot(on), height); else if (typeof on === 'number' || String(on).startsWith('lot-') || game.layout.at[on] || offers(game.layout, game.lvl.trap)[on]) stage.reveal(block.spot(on), height); },
    settle: stage.settle, sleep: stage.sleep,
    show(view, gang) {
      if (view === 'guest') {
        const { lvl } = game.gangs[gang], at = rivalLayout(gang, lvl), n = Math.floor(lvl.trap / 2), street = { lights: n, walls: n, corners: n };   // a gang's street goes with its Trap House
        stage.show(createBlock({ lvl: () => lvl, layout: () => at, state: () => ({ street, tag: game.tag.walls.includes(gang) ? billboard({ pic: game.tag.pic, over: null }) : null }), onPick() {}, readOnly: true }).scene);
      } else stage.show(view === 'city' ? city.scene : home);
    },
    place(id, hand = R.bestHand(game, id)) {   // hand: the right hand who builds it, when it is new
      const fresh = !game.layout.at[id], spot = () => { const g = block.ghost(); return [g.x, g.y]; };
      const free = () => fits(game.layout, id, ...spot(), game.lvl.trap);
      block.place(id, ...(game.layout.at[id] ?? offers(game.layout, game.lvl.trap)[id] ?? [0, 0]));
      ui.place({
        title: `${fresh ? 'Place' : 'Move'} the ${R.BUILDINGS[id].name}`, yes: fresh ? `Build: $${R.price(game, id)}` : 'Put it here', menu: 'b-' + id,
        text: () => (free() ? (fresh && hand ? `${HANDS[hand].name} builds it in ${ui.time(R.jobMs(game, id, hand))}.` : 'It fits here.') + perk(id) : 'It does not fit there.'),
        ready: () => free() && (!fresh || (R.blocked(game, id) === null && game.hands[hand] === null)),
        run() { if (fresh) R.upgrade(game, id, spot(), hand); else R.place(game, id, spot()); block.drop(); },
        cancel: block.drop,
      });
    },
  };
}
