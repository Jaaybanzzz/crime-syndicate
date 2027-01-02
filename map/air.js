// What makes the block feel real: soft shadows, weeds in the wind, wet road, fog, steam, things in the air, gun shots, rain and the time of day.
// Every look has its own switch here. Soft shapes are painted once on a small canvas and then drawn as a picture, which a phone can do fast.
import { iso, quad, path } from './stage.js?v=1798904575';
import { seeded } from './layout.js?v=1798904575';

export const LOOKS = { shadows: true, weeds: true, puddles: true, fog: true, steam: true, sparks: true, rain: true, sky: true };
export const force = { hour: null, rain: null };   // for tests and pictures: the hour (0 to 24) and how hard it rains (0 to 1)
const still = matchMedia('(prefers-reduced-motion: reduce)');
const made = {};
function once(key, w, h, draw) {
  if (!made[key]) { made[key] = Object.assign(document.createElement('canvas'), { width: w, height: h }); draw(made[key].getContext('2d')); }
  return made[key];
}
// a round soft spot, 128 wide
const spot = (colour) => once('spot' + colour, 128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, colour); r.addColorStop(0.45, colour + '80'); r.addColorStop(1, colour + '00'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});
function blot(c, colour, x, y, w, h, alpha) { c.globalAlpha = alpha; c.drawImage(spot(colour), x - w / 2, y - h / 2, w, h); c.globalAlpha = 1; }

export const shadow = (c, [x, y], w, alpha = 0.6) => LOOKS.shadows && blot(c, '#000000', x + w * 0.06, y, w, w * 0.5, alpha);
// under a building: its footprint, blurred. Safari has no canvas filter, so the blur is that of a shadow whose own shape is out of sight
export function footing(c, { x, y, s }) {
  if (!LOOKS.shadows) return;
  const w = s * 64 + 60, h = s * 32 + 44, p = once('foot' + s, w * 2, h * 2, (g) => {
    g.shadowColor = '#000'; g.shadowBlur = 26; g.shadowOffsetX = 4000; g.beginPath();
    for (const [a, b] of [[w / 2, h - 22], [w - 30, h / 2], [w / 2, 22], [30, h / 2]]) g.lineTo(a * 2 - 4000, b * 2);
    g.fill(); g.fill();
  }), [px, py] = iso(x, y);
  c.globalAlpha = 0.75; c.drawImage(p, px - w / 2 + 5, py - h + 25, w, h); c.globalAlpha = 1;
}

// ---- the sky: dawn and dusk come by the player's own clock; at night the pictures are as they were painted. Light at the top and at the bottom of the screen
const SKY = [[0, 0, 0], [0, 0, 0]], DAWN = [[78, 66, 92], [40, 60, 92]], DUSK = [[110, 56, 30], [70, 38, 76]], HOURS = [[0, SKY], [5, SKY], [7.5, DAWN], [18.5, DUSK], [21.5, SKY], [24, SKY]];
function light() {
  const now = new Date(), h = force.hour ?? now.getHours() + now.getMinutes() / 60, i = HOURS.findIndex(([to]) => h < to), [a, from] = HOURS[i - 1], [b, to] = HOURS[i], k = (h - a) / (b - a);
  return from.map((rgb, n) => rgb.map((v, j) => Math.round(v + (to[n][j] - v) * k)));
}
// one stretch of 20 minutes in four is wet, the same one for everybody; it takes half a minute to start and to stop
const SPELL = 1200e3;
export function raining() {
  if (!LOOKS.rain) return 0;
  if (force.rain !== null) return force.rain;
  const now = Date.now(), wetAt = (n) => seeded('rain' + n)() < 0.25, n = Math.floor(now / SPELL), into = now % SPELL / 30e3, left = SPELL / 30e3 - into;
  return wetAt(n) ? Math.min(1, wetAt(n - 1) ? 1 : into, wetAt(n + 1) ? 1 : left) : 0;
}
const dice = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
// over the whole screen, also outside the map, so no edge shows
export function weather(c, t) {
  const { width: w, height: h } = c.canvas, u = Math.min(devicePixelRatio || 1, 2), rain = raining();
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  if (LOOKS.sky) {
    const [up, down] = light();
    if (Math.max(...up, ...down)) { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `rgb(${up})`); g.addColorStop(1, `rgb(${down})`); c.fillStyle = g; c.globalCompositeOperation = 'color-dodge'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'screen'; c.globalAlpha = 0.16; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; }   // dodge makes what is there brighter and keeps black black; the little screen on top is the haze
  }
  if (rain) {
    c.globalAlpha = 0.16 * rain; c.fillStyle = '#0a1422'; c.fillRect(0, 0, w, h);
    if (!still.matches) for (const [n, long, speed, alpha, thick] of [[170, 20, 900, 0.3, 0.9], [80, 38, 1400, 0.42, 1.4]]) {   // far drops and near ones
      c.globalAlpha = alpha * rain; c.strokeStyle = '#c4d6f2'; c.lineWidth = thick * u; c.beginPath();
      for (let i = 0; i < n; i++) { const fall = (dice(i + n) * (h + 80 * u) + t * speed * u) / (h + 80 * u), y = fall % 1 * (h + 80 * u) - 40 * u, x = dice(i * 3 + Math.floor(fall) * 7 + n) * w * 1.1; c.moveTo(x, y); c.lineTo(x - long * 0.16 * u, y + long * u); }
      c.stroke();
    }
  }
  c.restore();
}
// where drops hit the ground: small rings on the street, the sidewalk and the front of the lot
export function splashes(c, far, t) {
  const rain = raining(); if (!rain || still.matches) return;
  c.strokeStyle = '#cfe0fa'; c.lineWidth = 0.7;
  for (let i = 0; i < 90 * rain; i++) {
    const p = t * 2.4 + dice(i) * 9, n = Math.floor(p), k = p - n, d = dice(i + n * 13) * far, off = 1.5 - dice(i * 5 + n * 3) * 6, [x, y] = i % 2 ? iso(d, off) : iso(off, d);
    c.globalAlpha = 0.5 * (1 - k); c.beginPath(); c.ellipse(x, y, 1 + k * 5, 0.5 + k * 2.5, 0, 0, 7); c.stroke();
  }
  c.globalAlpha = 1;
}

// ---- weeds between the slabs: two colours, each one path
const GREENS = ['#2f4226', '#4d5734'];
export function weeds(c, l, free, t) {
  if (!LOOKS.weeds) return;
  const rng = seeded('weeds' + l.w + l.h), wind = Math.sin(t * 0.6) * 1.2;
  c.lineWidth = 1; c.lineCap = 'round';
  const tufts = Array.from({ length: Math.round(l.w * l.h * 0.42) }, () => [rng() * l.w, rng() * l.h, rng(), rng()]).filter(([x, y]) => free(Math.floor(x), Math.floor(y)));
  for (const k of [0, 1]) {
    c.strokeStyle = GREENS[k]; c.beginPath();
    for (const [x, y, a, b] of tufts) {
      const [px, py] = iso(k ? Math.round(x) : x, k ? y : Math.round(y)), lean = wind + Math.sin(t * 2.1 + x * 1.3 + y) * 1.3;
      for (let i = -2; i <= 2; i++) { const high = (3 + a * 6 - Math.abs(i)) * (0.7 + b * 0.5); c.moveTo(px + i * 0.9, py); c.quadraticCurveTo(px + i * 1.3, py - high * 0.6, px + i * (1.6 + b) + lean, py - high); }
    }
    c.stroke();
  }
}

// ---- the wet road: how far along, how far from the lot, how wide and how deep the puddle is, in tiles
const PUDDLES = [[2.3, -2.1, 2, 1.3], [5.1, -3, 1.1, 0.7], [8.1, -2.2, 2.2, 1.4], [11.4, -1.7, 1.2, 0.8], [14, -2.5, 2.3, 1.4], [18.6, -2.1, 2, 1.2], [23, -2.3, 2, 1.3]];
const blob = (k) => Array.from({ length: 30 }, (_, i) => { const a = i / 30 * Math.PI * 2, r = 0.72 + 0.14 * Math.sin(a * 2 + k) + 0.15 * Math.sin(a * 3 + k * 2.4) + 0.07 * Math.sin(a * 5 + k); return [Math.cos(a) * r, Math.sin(a) * r]; });
// art(along, right): the picture of the building that stands there, if there is one: { art, x, y, colour }
export function wet(c, far, lamps, art, t) {
  if (!LOOKS.puddles) return;
  const rain = raining();
  for (const right of [true, false]) {
    const at = (d, off) => (right ? iso(d, off) : iso(off, d)), m = right ? -0.5 : 0.5;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const d of lamps) { const [x, y] = at(d, -2); c.globalAlpha = 0.42 + 0.35 * rain; c.drawImage(spot('#a8703a'), x - 15, y - 30, 30, 84 + 40 * rain); }   // every lamp draws a streak on wet asphalt
    c.restore();
    for (const [k, [d, off, w, h]] of PUDDLES.entries()) {
      if (d > far - 2) continue;
      const [x, y] = at(d, off), round = blob(k).map(([a, b]) => at(d + a * w / 2, off + b * h / 2));
      c.save(); path(c, round); c.fillStyle = '#0b1019d0'; c.fill(); c.clip();
      blot(c, '#5f83b8', x - 12, y - 4, 90, 46, 0.2);   // the night sky
      const b = art(d, right);
      if (b) {   // mirrored in the line of the kerb, so it stands upside down in the water
        const [bx, by] = at(d, off + h / 2 + 0.1), base = -b.h * 0.12;
        c.globalAlpha = 0.55; c.save(); c.transform(1, 2 * m, 0, -1, 0, 2 * (by - m * bx) + base); c.drawImage(b.art, b.x, by + m * (b.mid - bx) - b.h + 16 + b.dy, b.w, b.h); c.restore();
        blot(c, b.colour, x, y + 2, 70, 50, 0.3);
      }
      blot(c, '#ffca85', x + 9 + Math.sin(t * 1.3 + k) * 1.5, y, 9, 70, 0.3);
      c.globalAlpha = 0.1; c.strokeStyle = '#cfe2ff'; c.lineWidth = 0.7; c.beginPath();
      const ring = (t * 0.5 + k * 0.37) % 1; if (!rain) { c.globalAlpha = 0.22 * (1 - ring); c.ellipse(x - 8, y - 2, ring * 16, ring * 8, 0, 0, 7); c.stroke(); }   // a drop falls in; in the rain splashes() does it
      c.restore();
      c.globalAlpha = 0.16; c.strokeStyle = '#8b9bb5'; c.lineWidth = 0.6; path(c, round); c.stroke(); c.globalAlpha = 1;
    }
  }
}

// ---- fog, steam and what the wind carries
const MANHOLES = [[7.6, -2.2], [-2.2, 9.6], [17.6, -2.2], [-2.2, 19.6]];
export function createAir() {
  const steam = [], bits = [], shots = [], notes = []; let gust = 2, copter = -25;
  const age = (list, dt) => { for (let i = list.length; i--;) if ((list[i].age += dt) > list[i].life) list.splice(i, 1); };
  return {
    fog(c, [x0, y0, x1, y1], t) {
      if (!LOOKS.fog) return;
      const p = once('fog', 512, 256, (g) => { const r = seeded('fog'); for (let i = 0; i < 46; i++) { const w = 90 + r() * 150; blot(g, '#9fb0c8', 60 + r() * 392, 60 + r() * 136, w, w * 0.5, 0.16); } });
      const w = x1 - x0;
      for (const [k, speed, high, alpha] of [[0, 7, 0.55, 0.34], [1, -11, 0.3, 0.26]]) {
        const step = w * 0.75, x = x0 - step + (((t * speed + k * 300) % step) + step) % step;
        c.globalAlpha = alpha * (1 + 0.5 * raining()); for (let i = 0; i < 3; i++) c.drawImage(p, x + i * step, y0 + (y1 - y0) * high + Math.sin(t * 0.2 + k) * 8, step * 1.25, (y1 - y0) * 0.62);
      }
      c.globalAlpha = 1;
    },
    // fires: where a barrel burns; lamps: the lights themselves
    drift(c, far, { fires, lamps, t, dt }) {
      if (LOOKS.steam) {
        for (const [x, y] of MANHOLES) if (Math.max(x, y) < far && Math.random() < dt * 5) { const [px, py] = iso(x, y); steam.push({ x: px + Math.random() * 6 - 3, y: py, age: 0, life: 3.4, drift: 4 + Math.random() * 5 }); }
        for (const p of steam) { const k = p.age / p.life; blot(c, '#c3cad6', p.x + p.drift * p.age, p.y - p.age * 17, 10 + k * 40, 10 + k * 36, 0.34 * Math.min(1, k * 6) * (1 - k)); }
        age(steam, dt);
      }
      if (!LOOKS.sparks) return;
      for (const [x, y] of fires) {
        blot(c, '#ff8a30', x, y + 6, 150 + Math.sin(t * 11) * 9 + Math.sin(t * 23) * 6, 78, 0.5);
        if (Math.random() < dt * 9) bits.push({ x: x + Math.random() * 6 - 3, y: y - 14, vx: Math.random() * 8 - 2, vy: -18 - Math.random() * 20, age: 0, life: 1 + Math.random() * 1.4, ember: true });
      }
      if ((gust -= dt) < 0) { gust = 2.5 + Math.random() * 5; const d = Math.random() * 14, [x, y] = Math.random() < 0.5 ? iso(d, -1.4) : iso(-1.4, d); bits.push({ x, y, vx: 16 + Math.random() * 18, vy: 3, age: 0, life: 6, turn: Math.random() * 6, bill: Math.random() < 0.4 }); }
      for (const p of bits) {
        const end = Math.min(1, (p.life - p.age) * 2);
        p.x += (p.vx + Math.sin(p.age * 5 + p.y) * 5) * dt;
        if (p.ember) { p.y += p.vy * dt; c.globalAlpha = end; c.fillStyle = p.age < p.life / 2 ? '#ffc46b' : '#ff6a2a'; c.fillRect(p.x, p.y, 1.3, 1.3); continue; }
        p.y += p.vy * dt;   // a page of yesterday's paper, or a bill nobody picked up
        const hop = Math.abs(Math.sin(p.age * 1.9)) * 9, a = p.turn + p.age * 3;
        blot(c, '#000000', p.x, p.y, 9, 4, 0.4 * end);
        c.save(); c.globalAlpha = end; c.translate(p.x, p.y - hop); c.rotate(a); c.scale(1, 0.35 + 0.5 * Math.abs(Math.sin(a * 1.3))); c.fillStyle = p.bill ? '#7fae74' : '#b9b3a2'; c.fillRect(-3, -2, 6, p.bill ? 2.6 : 4.4); c.restore();
      }
      c.globalAlpha = 1; age(bits, dt);
      if (!still.matches) { c.fillStyle = '#fff3cf'; for (const [i, [x, y]] of lamps.entries()) for (const k of [0, 1]) { const a = t * (3 + k) + i * 2 + k * 3; c.globalAlpha = 0.75; c.fillRect(x + Math.cos(a) * 6 + Math.sin(a * 2.7) * 3, y + Math.sin(a * 1.6) * 4, 1, 1); } c.globalAlpha = 1; }
    },
    // one shot in the air from the tip of a gun; ground: how high the feet are
    fire(x, y, dx, dy, ground) { shots.push({ x, y, dx, dy, ground, age: 0, life: 1.5, sx: -dx * 30 - 8 - Math.random() * 14, spin: Math.random() * 9, sparks: Array.from({ length: 6 }, () => [dx * 60 + Math.random() * 60 - 30, dy * 60 + Math.random() * 60 - 30]) }); },
    note(x, y, text) { notes.push({ x, y, text, age: 0, life: 1.8 }); },
    bangs(c, dt) {
      for (const s of shots) {
        const a = s.age;
        if (a < 0.09) {   // the flash: a star at the tip, and its light on the street
          c.save(); c.globalCompositeOperation = 'lighter'; blot(c, '#ffb347', s.x, s.ground, 130, 64, 0.55); blot(c, '#ffd98a', s.x, s.y, 34, 34, 1);
          c.fillStyle = '#fff6d8'; c.beginPath();
          for (let i = 0; i < 10; i++) { const q = i / 10 * Math.PI * 2, r = i % 2 ? 2 : 6 + (i * 7 % 4); c.lineTo(s.x + s.dx * 4 + Math.cos(q) * r, s.y + s.dy * 4 + Math.sin(q) * r); }
          c.fill(); c.restore();
        }
        if (a < 0.28) {   // the bullet's line
          const from = a * 900, to = from + 46; c.globalAlpha = 1 - a / 0.28; c.strokeStyle = '#ffe3a0'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(s.x + s.dx * from, s.y + s.dy * from); c.lineTo(s.x + s.dx * to, s.y + s.dy * to); c.stroke();
          c.fillStyle = '#ffc060'; for (const [vx, vy] of s.sparks) c.fillRect(s.x + vx * a, s.y + vy * a + 120 * a * a, 1.2, 1.2);
        }
        blot(c, '#b9bcc4', s.x + s.dx * 5 + a * 5, s.y - 3 - a * 13, 7 + a * 20, 7 + a * 18, 0.45 * Math.max(0, 1 - a / 1.3));
        // the empty shell: up, down, and two bounces on the concrete
        const fall = s.ground - s.y - 12, land = 0.16 + Math.sqrt(fall / 210), q = a - land, y = q < 0 ? s.y + 12 - 67 * a + 210 * a * a : s.ground - (q < 0.3 ? Math.sin(q / 0.3 * Math.PI) * 6 : q < 0.48 ? Math.sin((q - 0.3) / 0.18 * Math.PI) * 2 : 0);
        c.save(); c.globalAlpha = Math.min(1, (s.life - a) * 4); c.translate(s.x + s.sx * Math.min(a, land + 0.5), Math.min(s.ground, y)); c.rotate(s.spin + Math.min(a, land + 0.4) * 19); c.fillStyle = '#e2b04a'; c.fillRect(-1.3, -0.5, 2.6, 1.1); c.restore();
      }
      age(shots, dt);
      c.textAlign = 'center'; c.font = '700 11px system-ui'; c.lineWidth = 3; c.lineJoin = 'round';
      for (const n of notes) { c.globalAlpha = Math.min(1, (n.life - n.age) * 2); c.strokeStyle = '#0b1a0b'; c.fillStyle = '#8fe07a'; c.strokeText(n.text, n.x, n.y - n.age * 15); c.fillText(n.text, n.x, n.y - n.age * 15); }
      c.globalAlpha = 1; age(notes, dt);
    },
    // now and then the police look down: a light that sweeps over the block
    search(c, [x0, y0, x1, y1], t, dt, hunt = false) {   // hunt: they do not go away
      if (still.matches || !LOOKS.sparks) return;
      copter += dt; if (copter > 8) copter = hunt ? -2 : -35 - Math.random() * 40;
      if (hunt && copter < -2) copter = -2;
      if (copter < 0) return;
      const k = copter / 8, x = x0 + (x1 - x0) * (0.1 + 0.8 * k), y = (y0 + y1) / 2 + Math.sin(k * 9) * 70, hx = x + 120 - k * 190, hy = y - 290, fade = Math.min(1, k * 8, (1 - k) * 8);
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.14 * fade;
      const g = c.createLinearGradient(hx, hy, x, y); g.addColorStop(0, '#dfeaff'); g.addColorStop(1, '#dfeaff30'); c.fillStyle = g;
      c.beginPath(); c.moveTo(hx, hy); c.lineTo(x - 58, y); c.ellipse(x, y, 58, 29, 0, Math.PI, 0, true); c.closePath(); c.fill();
      blot(c, '#dfeaff', x, y, 132, 66, 0.5 * fade); c.restore();
      c.save(); c.globalAlpha = fade; c.translate(hx, hy); c.fillStyle = '#05070b'; c.beginPath(); c.ellipse(0, 0, 13, 6, 0, 0, 7); c.fill(); c.fillRect(8, -2, 24, 2.5); c.fillRect(29, -7, 3, 8); c.fillRect(-9, 7, 19, 1.3);
      c.globalAlpha = fade * 0.5; c.fillRect(-30 * Math.abs(Math.cos(t * 30)), -9, 60 * Math.abs(Math.cos(t * 30)), 1.3); c.globalAlpha = fade; c.fillStyle = Math.sin(t * 7) > 0 ? '#ff3b3b' : '#4d7dff'; c.beginPath(); c.arc(-4, 6, 1.8, 0, 7); c.fill(); c.restore();
    },
  };
}
