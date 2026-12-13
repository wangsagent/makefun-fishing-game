// Boots Lantern Tide: wires keyboard and mouse into the state machine,
// runs the frame loop, and honours ?shot= / ?seed= for screenshots.

import { Game, W, H } from './state.js';
import { drawScene } from './render.js';
import { ensureAudio, toggleMute } from './audio.js';

// Small deterministic PRNG so screenshot scenes are reproducible.
function mulberry(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7);
const game = new Game(params.has('seed') ? mulberry(seed) : Math.random);
const shot = params.get('shot');
if (shot) game.setupShot(shot);

const canvas = document.getElementById('lake');
const g = canvas.getContext('2d');
const hint = document.getElementById('hint');
if (shot) hint.style.display = 'none';

function toGameCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * W,
    y: ((event.clientY - rect.top) / rect.height) * H,
  };
}

let mouseHeld = false;
canvas.addEventListener('pointerdown', (event) => {
  ensureAudio();
  hint.classList.add('gone');
  const { x, y } = toGameCoords(event);
  if (game.click(x, y)) return;
  mouseHeld = true;
  game.pressDown();
});
window.addEventListener('pointerup', () => {
  if (mouseHeld) {
    mouseHeld = false;
    game.pressUp();
  }
});

let spaceHeld = false;
window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  const k = event.key;
  if (k === ' ' || k === 'Enter') {
    event.preventDefault();
    ensureAudio();
    hint.classList.add('gone');
    if (!spaceHeld) {
      spaceHeld = true;
      game.pressDown();
    }
  } else if (k === 'm' || k === 'M') {
    ensureAudio();
    game.say(toggleMute() ? 'Sound off.' : 'Sound on.', 1.4);
  } else {
    game.key(k);
  }
});
window.addEventListener('keyup', (event) => {
  if (event.key === ' ') {
    spaceHeld = false;
    game.pressUp();
  }
});

// Fixed-step updates keep the fight physics steady at any refresh rate.
let last = performance.now();
let acc = 0;
function frame(now) {
  acc += Math.min(0.1, (now - last) / 1000);
  last = now;
  const step = 1 / 120;
  while (acc >= step) {
    game.update(step);
    acc -= step;
  }
  drawScene(g, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for local play-testing in the console; harmless in play.
window.lanternTide = game;
