// Shared by the side games: One More Floor, Your Tag, Pink Slips and The Rat. Each is a page of its own, shown by the game (openSide in main.js) in a frame over everything.
// GAME is what the game hands over, and the only way back to it. Opened on its own a page is a try-out: GAME is null and nothing is saved.
const GAME = parent !== window ? parent.show ?? null : null;
const HERE = document.currentScript.src, ART = new URL('../../map/art/', HERE).href, ICONS = new URL('../icons/', HERE).href, $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const cash = (n) => '$' + Math.round(n).toLocaleString('en-US');
const wait = (ms) => new Promise((done) => setTimeout(done, still ? Math.min(ms, 60) : ms));
let audio = null;
// tone(pitch, seconds, { to, wave, loud, at }): one short note. noise(seconds, { bright, loud, at }): a hiss, a hit or a shot.
function ready() { if (document.hidden || localStorage.getItem('crime-syndicate-sound') === 'off' || !navigator.userActivation?.hasBeenActive) return false; try { audio ??= new AudioContext(); } catch { return false; } if (audio.state !== 'running') audio.resume(); return true; }
function tone(from, length, { to = from, wave = 'triangle', loud = 0.1, at = 0 } = {}) {
  if (!ready()) return;
  const t = audio.currentTime + at, o = audio.createOscillator(), g = audio.createGain();
  o.type = wave; o.frequency.setValueAtTime(from, t); o.frequency.linearRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + length);
}
function noise(length, { bright = 2000, loud = 0.12, at = 0 } = {}) {
  if (!ready()) return;
  const t = audio.currentTime + at, b = audio.createBuffer(1, Math.ceil(audio.sampleRate * length), audio.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
  s.buffer = b; f.type = 'lowpass'; f.frequency.setValueAtTime(bright, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, bright / 8), t + length);
  g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  s.connect(f).connect(g).connect(audio.destination); s.start(t);
}
// A paper card over everything. card({ title, bad, art, text, lines: [[icon, text]], yes, no }) gives true for yes, false for no.
function card({ title, bad = false, art, text = '', lines = [], yes = 'OK', no }) {
  const d = document.createElement('dialog');
  d.className = 'card';
  d.innerHTML = '<span class="stamp"></span><img class="photo" alt=""><p></p><ul></ul><div style="display:flex;gap:10px"><button class="btn no" type="button"></button><button class="btn go" type="button"></button></div>';
  const [stamp, img, p, ul, row] = d.children;
  stamp.textContent = title; stamp.classList.toggle('bad', bad); p.textContent = text;
  if (art) img.src = art; else img.remove();
  if (!text) p.remove();
  for (const [icon, line] of lines) { const li = document.createElement('li'), i = new Image(); i.src = icon.includes('/') ? icon : `${ICONS}${icon}.webp`; i.alt = ''; li.append(i, line); ul.append(li); }
  if (!lines.length) ul.remove();
  const [a, b] = row.children; b.textContent = yes; if (no) a.textContent = no; else a.remove();
  document.body.append(d); d.showModal();
  return new Promise((done) => { const end = (v) => { d.close(); d.remove(); done(v); }; b.onclick = () => end(true); a.onclick = () => end(false); d.oncancel = (e) => { e.preventDefault(); end(!no); }; });
}
document.addEventListener('visibilitychange', () => { if (audio) document.hidden ? audio.suspend() : audio.resume(); });
