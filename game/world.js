// Puts the map (../map) behind the menus. It holds no game state of its own: everything it changes goes through rules.js.
import * as R from './rules.js?v=1798830050';
import { shape } from './icons.js?v=1798830050';
import { SIZE, PAIRS, fits, offers, touching, rivalLayout, turf, HOMES } from '../map/layout.js?v=1798830050';
import { createStage } from '../map/stage.js?v=1798830050';
import { createBlock } from '../map/block.js?v=1798830050';
import { createCity } from '../map/city.js?v=1798830050';

export function createWorld(el, ui) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Map. Every building is also in Menu, and every gang is also in Rob.');
  el.append(canvas);

  let game = R.newGame(Date.now()), ranking = [], owner = {}, levels = null;
  const full = (k) => game.res[k] >= R.room(game)[k];
  const stage = createStage(canvas);
  const block = createBlock({
    lvl: () => game.lvl, layout: () => game.layout,
    state: () => ({ crew: game.crew, washing: full('clean') ? 0 : game.washing, productFull: full('product'), build: (id) => game.build?.id === id && ui.time(game.build.end - game.t) }),
    onPick(what) {
      if (what?.ghost) ui.draw();
      else if (what?.junk !== undefined) askJunk(what.junk);
      else ui.pick(what?.building ?? null);
    },
  });
  // Signs over buildings that want something. Not during the guide, which does its own pointing.
  const SIGNS = Object.fromEntries(Object.entries({ product: '#6fb7c9', dirty: '#e59a3c', up: '#f4f0de' }).map(([k, colour]) => [k, { colour, shape: shape(k) }]));
  for (const k of ['product', 'dirty']) { SIGNS[k].img = new Image(); SIGNS[k].img.src = `icons/${k}.webp`; }
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function wants(id) {
    if (game.guide !== null || game.build?.id === id) return null;
    if (id === 'grow' && R.sellable(game) > 0 && game.res.product >= R.room(game).product / 2) return 'product';
    if (id === 'front' && game.washing < 1 && R.loadable(game) >= 1) return 'dirty';
    return R.blocked(game, id) === null ? 'up' : null;
  }
  let signs = [];
  const home = {
    ...block.scene,
    labels(c, toScreen, zoom) {
      block.scene.labels(c, toScreen, zoom);
      signs = block.ghost() ? [] : block.tops(zoom).map(({ id, at }) => ({ id, sign: SIGNS[wants(id)], at: toScreen(at) })).filter((s) => s.sign);
      for (const { sign, at: [x, y] } of signs) {
        const bob = still.matches ? 0 : Math.sin(performance.now() / 260 + x) * 2;
        c.save();
        c.translate(x - 13, y - 51 + bob);
        c.fillStyle = '#14130f'; c.strokeStyle = sign.colour; c.lineWidth = 2;
        c.beginPath(); c.roundRect(0, 0, 26, 26, 5); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(8, 27); c.lineTo(18, 27); c.lineTo(13, 32); c.fillStyle = sign.colour; c.fill();
        if (sign.img?.naturalWidth) c.drawImage(sign.img, 1.5, 1.5, 23, 23);
        else { c.translate(5, 5); c.scale(2 / 3, 2 / 3); c.fill(sign.shape, 'evenodd'); }
        c.restore();
      }
    },
    tap(at, [x, y]) {
      const s = signs.find((s) => Math.abs(x - s.at[0]) < 22 && Math.abs(y - s.at[1] + 38) < 22);
      if (s && !block.ghost()) ui.pick(s.id); else block.scene.tap(at, [x, y]);
    },
  };
  const rank = (id) => { const i = ranking.findIndex((r) => r.id === id); return { place: i + 1, name: id === 'you' ? 'You' : R.GANGS[id].name, ...ranking[i] }; };
  const city = createCity({ owner: () => owner, rank, grudges: () => game.grudges, onPick: (id) => id && ui.gang(id) });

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
    reveal(on, height) { if (on in HOMES) stage.reveal(city.spot(on), height); else if (typeof on === 'number' || game.layout.at[on] || offers(game.layout, game.lvl.trap)[on]) stage.reveal(block.spot(on), height); },
    settle: stage.settle,
    show(view, gang) {
      if (view === 'guest') {
        const { lvl } = game.gangs[gang], at = rivalLayout(gang, lvl);
        stage.show(createBlock({ lvl: () => lvl, layout: () => at, onPick() {}, readOnly: true }).scene);
      } else stage.show(view === 'city' ? city.scene : home);
    },
    place(id) {
      const fresh = !game.layout.at[id], spot = () => { const g = block.ghost(); return [g.x, g.y]; };
      const free = () => fits(game.layout, id, ...spot(), game.lvl.trap);
      block.place(id, ...(game.layout.at[id] ?? offers(game.layout, game.lvl.trap)[id] ?? [0, 0]));
      ui.place({
        title: `${fresh ? 'Place' : 'Move'} the ${R.BUILDINGS[id].name}`, yes: fresh ? `Build: $${R.price(game, id)}` : 'Put it here', menu: 'b-' + id,
        text: () => (free() ? 'It fits here.' + perk(id) : 'It does not fit there.'),
        ready: () => free() && (!fresh || R.blocked(game, id) === null),
        run() { if (fresh) R.upgrade(game, id, spot()); else R.place(game, id, spot()); block.drop(); },
        cancel: block.drop,
      });
    },
  };
}
