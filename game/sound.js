// Short sounds made on the spot, so there are no sound files. Each note: pitch in Hz, start and length in seconds, wave, pitch at the end.
// The wave 'shot' is a gun: a crack of noise with a thump under it; its pitch is how bright it is.
const SOUNDS = {
  tap: [[320, 0, 0.04, 'triangle']],
  cash: [[1180, 0, 0.07, 'square'], [1570, 0.07, 0.16, 'square']],
  build: [[150, 0, 0.12, 'triangle', 60], [110, 0.14, 0.14, 'triangle', 50]],
  done: [[2600, 0, 0.3, 'shot'], [2100, 0.17, 0.3, 'shot'], [2900, 0.52, 0.5, 'shot'], [392, 0.7, 0.12, 'triangle'], [523, 0.81, 0.12, 'triangle'], [784, 0.92, 0.3, 'triangle']],
  win: [[2400, 0, 0.25, 'shot'], [2800, 0.1, 0.25, 'shot'], [2300, 0.2, 0.25, 'shot'], [2900, 0.3, 0.25, 'shot'], [2000, 0.62, 0.6, 'shot'], [330, 0.8, 0.1, 'sawtooth'], [440, 0.9, 0.1, 'sawtooth'], [660, 1, 0.28, 'sawtooth']],
  lose: [[220, 0, 0.18, 'triangle', 170], [150, 0.2, 0.35, 'triangle', 90]],
  robbed: [[1500, 0, 0.35, 'shot'], [1300, 0.24, 0.5, 'shot'], [620, 0, 0.22, 'sawtooth', 880], [880, 0.22, 0.22, 'sawtooth', 620], [620, 0.44, 0.22, 'sawtooth', 880], [880, 0.66, 0.26, 'sawtooth', 500]],
};
const LOUD = { square: 0.03, sawtooth: 0.04, triangle: 0.14, shot: 0.3 };   // the sharper the wave, the louder it seems
const KEY = 'crime-syndicate-sound';
export const soundOn = () => localStorage.getItem(KEY) !== 'off';
export const setSound = (on) => localStorage.setItem(KEY, on ? 'on' : 'off');

let audio = null, hiss = null;
function shot(bright, t, length) {
  if (!hiss) { hiss = audio.createBuffer(1, audio.sampleRate * 0.6, audio.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const crack = audio.createBufferSource(), tone = audio.createBiquadFilter(), level = audio.createGain(), thump = audio.createOscillator(), low = audio.createGain();
  crack.buffer = hiss; tone.type = 'lowpass';
  tone.frequency.setValueAtTime(bright * 2.5, t); tone.frequency.exponentialRampToValueAtTime(260, t + length);
  level.gain.setValueAtTime(LOUD.shot, t); level.gain.exponentialRampToValueAtTime(LOUD.shot * 0.18, t + 0.05); level.gain.exponentialRampToValueAtTime(0.0001, t + length);
  thump.frequency.setValueAtTime(150, t); thump.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  low.gain.setValueAtTime(LOUD.shot, t); low.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
  crack.connect(tone).connect(level).connect(audio.destination); thump.connect(low).connect(audio.destination);
  crack.start(t); crack.stop(t + length); thump.start(t); thump.stop(t + 0.15);
}
export function sound(name) {
  if (!soundOn() || document.hidden || !navigator.userActivation?.hasBeenActive) return;   // browsers allow sound only after the first tap
  try { audio ??= new AudioContext(); } catch { return; }
  if (audio.state !== 'running') audio.resume();
  for (const [from, start, length, wave, to = from] of SOUNDS[name]) {
    const t = audio.currentTime + start;
    if (wave === 'shot') { shot(from, t, length); continue; }
    const note = audio.createOscillator(), level = audio.createGain();
    note.type = wave;
    note.frequency.setValueAtTime(from, t);
    note.frequency.linearRampToValueAtTime(to, t + length);
    level.gain.setValueAtTime(LOUD[wave], t);
    level.gain.exponentialRampToValueAtTime(0.0001, t + length);
    note.connect(level).connect(audio.destination);
    note.start(t); note.stop(t + length);
  }
}
