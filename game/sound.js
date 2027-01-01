// Short sounds made on the spot, so there are no sound files. Each note: pitch in Hz, start and length in seconds, wave, pitch at the end.
const SOUNDS = {
  tap: [[320, 0, 0.04, 'triangle']],
  cash: [[1180, 0, 0.07, 'square'], [1570, 0.07, 0.16, 'square']],
  build: [[150, 0, 0.12, 'triangle', 60], [110, 0.14, 0.14, 'triangle', 50]],
  done: [[392, 0, 0.12, 'triangle'], [523, 0.11, 0.12, 'triangle'], [784, 0.22, 0.3, 'triangle']],
  win: [[330, 0, 0.1, 'sawtooth'], [440, 0.1, 0.1, 'sawtooth'], [660, 0.2, 0.28, 'sawtooth']],
  lose: [[220, 0, 0.18, 'triangle', 170], [150, 0.2, 0.35, 'triangle', 90]],
  robbed: [[620, 0, 0.22, 'sawtooth', 880], [880, 0.22, 0.22, 'sawtooth', 620], [620, 0.44, 0.22, 'sawtooth', 880], [880, 0.66, 0.26, 'sawtooth', 500]],
};
const LOUD = { square: 0.03, sawtooth: 0.04, triangle: 0.14 };   // the sharper the wave, the louder it seems
const KEY = 'crime-syndicate-sound';
export const soundOn = () => localStorage.getItem(KEY) !== 'off';
export const setSound = (on) => localStorage.setItem(KEY, on ? 'on' : 'off');

let audio = null;
export function sound(name) {
  if (!soundOn() || document.hidden || !navigator.userActivation?.hasBeenActive) return;   // browsers allow sound only after the first tap
  try { audio ??= new AudioContext(); } catch { return; }
  if (audio.state !== 'running') audio.resume();
  for (const [from, start, length, wave, to = from] of SOUNDS[name]) {
    const t = audio.currentTime + start, note = audio.createOscillator(), level = audio.createGain();
    note.type = wave;
    note.frequency.setValueAtTime(from, t);
    note.frequency.linearRampToValueAtTime(to, t + length);
    level.gain.setValueAtTime(LOUD[wave], t);
    level.gain.exponentialRampToValueAtTime(0.0001, t + length);
    note.connect(level).connect(audio.destination);
    note.start(t); note.stop(t + length);
  }
}
