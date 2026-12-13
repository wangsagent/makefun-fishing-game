// Paints the lake at whatever hour the day clock says: dawn mist, noon
// glare, lantern dusk. The underwater half is always visible, so the
// player can read a fish's approach, its run, and the line's tension.

import { W, H, WATER_Y, PIER_END, ANGLER_X } from './state.js';
import { SPOTS, SPECIES, TACKLE, RARITY_NAMES } from './species.js';
import { drawFish, drawLeapingFish } from './fish-art.js';

const INK = '#f6e8c8';
const PANEL = 'rgba(13, 20, 40, 0.92)';
const GOLD = '#ffcf6e';

function lerp(a, b, t) { return a + (b - a) * t; }
function mix(c1, c2, t) {
  return [0, 1, 2].map((i) => Math.round(lerp(c1[i], c2[i], t)));
}
function rgb(c, a = 1) { return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`; }

// Sky palette stops across the fishing day, 06:00 to 20:00.
const SKY_STOPS = [
  { h: 6, top: [58, 74, 128], mid: [232, 150, 120], low: [255, 205, 150], water: [38, 84, 110], deep: [16, 42, 66] },
  { h: 10, top: [84, 150, 205], mid: [168, 214, 232], low: [226, 242, 238], water: [42, 128, 150], deep: [18, 70, 92] },
  { h: 15, top: [92, 148, 198], mid: [190, 216, 222], low: [250, 228, 178], water: [40, 122, 142], deep: [17, 64, 88] },
  { h: 18, top: [62, 62, 118], mid: [226, 120, 92], low: [255, 186, 110], water: [44, 82, 118], deep: [15, 38, 68] },
  { h: 20, top: [24, 28, 66], mid: [96, 64, 110], low: [196, 104, 92], water: [30, 54, 92], deep: [10, 26, 52] },
];

function skyAt(hour) {
  let a = SKY_STOPS[0];
  let b = SKY_STOPS[SKY_STOPS.length - 1];
  for (let i = 0; i < SKY_STOPS.length - 1; i++) {
    if (hour >= SKY_STOPS[i].h && hour <= SKY_STOPS[i + 1].h) {
      a = SKY_STOPS[i];
      b = SKY_STOPS[i + 1];
      break;
    }
  }
  const t = Math.min(1, Math.max(0, (hour - a.h) / Math.max(0.001, b.h - a.h)));
  const out = {};
  for (const k of ['top', 'mid', 'low', 'water', 'deep']) out[k] = mix(a[k], b[k], t);
  return out;
}

export function drawScene(g, game) {
  const sky = skyAt(game.hour);
  drawSky(g, game, sky);
  drawWater(g, game, sky);
  drawUnderwaterLife(g, game);
  drawPierAndAngler(g, game);
  drawLineAndBobber(g, game);
  drawEffects(g, game);
  drawHud(g, game);
  if (game.phase === 'title') drawTitle(g, game);
  if (game.phase === 'caught') drawCatchCard(g, game);
  if (game.phase === 'log') drawLogPanel(g, game);
  if (game.phase === 'shop') drawShopPanel(g, game);
  if (game.phase === 'dayend') drawDayEnd(g, game);
}

function drawSky(g, game, sky) {
  const grad = g.createLinearGradient(0, 0, 0, WATER_Y);
  grad.addColorStop(0, rgb(sky.top));
  grad.addColorStop(0.62, rgb(sky.mid));
  grad.addColorStop(1, rgb(sky.low));
  g.fillStyle = grad;
  g.fillRect(0, 0, W, WATER_Y);

  // Sun rides an arc from the left reeds to the right shore.
  const dayFrac = (game.hour - 6) / 14;
  const sunX = lerp(180, 1120, dayFrac);
  const sunY = WATER_Y - 36 - Math.sin(dayFrac * Math.PI) * 205;
  const glow = g.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255, 226, 160, 0.85)');
  glow.addColorStop(0.25, 'rgba(255, 196, 120, 0.35)');
  glow.addColorStop(1, 'rgba(255, 196, 120, 0)');
  g.fillStyle = glow;
  g.fillRect(sunX - 200, sunY - 200, 400, 400);
  g.fillStyle = '#fff3d0';
  g.beginPath();
  g.arc(sunX, sunY, 30, 0, Math.PI * 2);
  g.fill();

  // Slow clouds, tinted by the hour.
  g.fillStyle = rgb(mix(sky.low, [255, 255, 255], 0.45), 0.34);
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 317 + game.t * (4 + i)) % (W + 260)) - 130;
    const cy = 44 + i * 34;
    cloud(g, cx, cy, 54 + i * 13);
  }

  // Two ridges of hills and a pine shore.
  ridge(g, 238, 46, rgb(mix(sky.top, [40, 60, 90], 0.45), 0.75), 7);
  ridge(g, 272, 34, rgb(mix(sky.top, [26, 44, 62], 0.6), 0.92), 13);
  g.fillStyle = 'rgba(20, 42, 48, 0.95)';
  for (let i = 0; i < 26; i++) {
    const x = 560 + i * 29 + Math.sin(i * 7.3) * 8;
    pine(g, x, WATER_Y - 2, 30 + ((i * 37) % 26));
  }
  // Birds heading home as the light goes.
  g.strokeStyle = 'rgba(24, 30, 52, 0.8)';
  g.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const bx = ((game.t * 22 + i * 190) % (W + 120)) - 60;
    const by = 84 + i * 26 + Math.sin(game.t * 2 + i) * 5;
    const flap = Math.sin(game.t * 7 + i * 2) * 5;
    g.beginPath();
    g.moveTo(bx - 11, by + flap);
    g.quadraticCurveTo(bx - 3, by - 4, bx, by);
    g.quadraticCurveTo(bx + 3, by - 4, bx + 11, by + flap);
    g.stroke();
  }
}

function cloud(g, x, y, r) {
  g.beginPath();
  g.ellipse(x, y, r, r * 0.34, 0, 0, Math.PI * 2);
  g.ellipse(x - r * 0.55, y + r * 0.1, r * 0.62, r * 0.26, 0, 0, Math.PI * 2);
  g.ellipse(x + r * 0.55, y + r * 0.08, r * 0.7, r * 0.28, 0, 0, Math.PI * 2);
  g.fill();
}

function ridge(g, baseY, amp, color, seed) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, WATER_Y);
  for (let x = 0; x <= W; x += 32) {
    const y = baseY - Math.abs(Math.sin(x * 0.004 + seed)) * amp - Math.sin(x * 0.013 + seed * 2) * 9;
    g.lineTo(x, y);
  }
  g.lineTo(W, WATER_Y);
  g.closePath();
  g.fill();
}

function pine(g, x, baseY, h) {
  g.beginPath();
  g.moveTo(x, baseY - h);
  g.lineTo(x - h * 0.24, baseY - h * 0.42);
  g.lineTo(x - h * 0.10, baseY - h * 0.42);
  g.lineTo(x - h * 0.30, baseY);
  g.lineTo(x + h * 0.30, baseY);
  g.lineTo(x + h * 0.10, baseY - h * 0.42);
  g.lineTo(x + h * 0.24, baseY - h * 0.42);
  g.closePath();
  g.fill();
}

function drawWater(g, game, sky) {
  const grad = g.createLinearGradient(0, WATER_Y, 0, H);
  grad.addColorStop(0, rgb(sky.water, 0.96));
  grad.addColorStop(0.4, rgb(mix(sky.water, sky.deep, 0.55)));
  grad.addColorStop(1, rgb(sky.deep));
  g.fillStyle = grad;
  g.fillRect(0, WATER_Y, W, H - WATER_Y);

  // Sun glitter path on the surface.
  const dayFrac = (game.hour - 6) / 14;
  const sunX = lerp(180, 1120, dayFrac);
  g.fillStyle = 'rgba(255, 220, 150, 0.11)';
  for (let i = 0; i < 34; i++) {
    const y = WATER_Y + 6 + i * 9;
    const spread = 26 + i * 7;
    const x = sunX + Math.sin(i * 12.9 + game.t * 1.7) * spread;
    g.fillRect(x - 10 - i * 0.7, y, 20 + i * 1.4, 2.2);
  }

  // Light rays slanting into the deep.
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const x = 470 + i * 175 + Math.sin(game.t * 0.24 + i * 2) * 22;
    const ray = g.createLinearGradient(x, WATER_Y, x + 130, H);
    ray.addColorStop(0, 'rgba(255, 230, 170, 0.10)');
    ray.addColorStop(1, 'rgba(255, 230, 170, 0)');
    g.fillStyle = ray;
    g.beginPath();
    g.moveTo(x, WATER_Y);
    g.lineTo(x + 54, WATER_Y);
    g.lineTo(x + 196, H);
    g.lineTo(x + 96, H);
    g.closePath();
    g.fill();
  }
  g.restore();

  // Surface line with a travelling ripple.
  g.strokeStyle = 'rgba(255, 246, 220, 0.75)';
  g.lineWidth = 2;
  g.beginPath();
  for (let x = 0; x <= W; x += 14) {
    const y = WATER_Y + Math.sin(x * 0.045 + game.t * 2.4) * 1.8;
    if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();

  drawLakeBed(g, game);
  if (game.spot.id === 'arch') drawSunkenArch(g, game);
  drawReeds(g, game);

  // The sweet-zone rings: where this spot's fish are feeding.
  if (game.phase === 'idle' || game.phase === 'charging' || game.phase === 'title') {
    const zones = { reeds: [0.18, 0.42], pier: [0.45, 0.72], arch: [0.72, 0.98] };
    const [lo, hi] = zones[game.spot.id];
    const reach = 470 * game.rod.cast;
    const x0 = PIER_END + 90 + lo * reach;
    const x1 = PIER_END + 90 + hi * reach;
    const pulse = 0.55 + Math.sin(game.t * 3) * 0.25;
    g.strokeStyle = `rgba(255, 207, 110, ${pulse})`;
    g.lineWidth = 2.4;
    for (const cx of [(x0 + x1) / 2]) {
      for (const r of [26, 48, 72]) {
        g.beginPath();
        g.ellipse(cx, WATER_Y + 3, (x1 - x0) / 2 * (r / 72), r * 0.16, 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
    g.fillStyle = `rgba(255, 231, 180, ${pulse + 0.2})`;
    g.font = '600 15px Georgia, serif';
    g.textAlign = 'center';
    g.fillText('feeding rings', (x0 + x1) / 2, WATER_Y - 16);
  }
}

function drawLakeBed(g, game) {
  g.fillStyle = 'rgba(12, 30, 44, 0.9)';
  g.beginPath();
  g.moveTo(0, H);
  for (let x = 0; x <= W; x += 40) {
    g.lineTo(x, H - 34 - Math.sin(x * 0.008 + 2) * 16 - (x > 900 ? 10 : 0));
  }
  g.lineTo(W, H);
  g.closePath();
  g.fill();
  // Stones and swaying weed.
  for (let i = 0; i < 22; i++) {
    const x = 370 + ((i * 173) % 880);
    const y = H - 30 - ((i * 41) % 26);
    g.fillStyle = 'rgba(70, 96, 110, 0.8)';
    g.beginPath();
    g.ellipse(x, y, 15 + (i % 4) * 7, 8 + (i % 3) * 3, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(52, 130, 96, 0.75)';
  g.lineWidth = 3.4;
  for (let i = 0; i < 30; i++) {
    const x = 380 + ((i * 131) % 870);
    const hgt = 44 + ((i * 53) % 84);
    const sway = Math.sin(game.t * 1.3 + i * 1.7) * 9;
    g.beginPath();
    g.moveTo(x, H - 26);
    g.quadraticCurveTo(x + sway * 0.4, H - 26 - hgt * 0.6, x + sway, H - 26 - hgt);
    g.stroke();
  }
  // Lily pads near the reeds.
  for (let i = 0; i < 6; i++) {
    const x = 430 + i * 58 + Math.sin(i * 9) * 12;
    const y = WATER_Y + 5 + (i % 3) * 7;
    g.fillStyle = 'rgba(46, 120, 78, 0.95)';
    g.beginPath();
    g.ellipse(x, y, 27, 7.5, 0, 0.35, Math.PI * 2 - 0.35);
    g.lineTo(x, y);
    g.fill();
    if (i % 2 === 0) {
      g.fillStyle = '#ffb7c9';
      g.beginPath();
      g.ellipse(x + 8, y - 6, 6, 8, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
}

function drawSunkenArch(g, game) {
  g.save();
  g.strokeStyle = 'rgba(96, 116, 128, 0.9)';
  g.lineWidth = 30;
  g.beginPath();
  g.arc(1010, H - 44, 150, Math.PI, 0);
  g.stroke();
  g.strokeStyle = 'rgba(130, 152, 160, 0.55)';
  g.lineWidth = 5;
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + (i / 6) * Math.PI;
    const x = 1010 + Math.cos(a) * 150;
    const y = H - 44 + Math.sin(a) * 150;
    g.beginPath();
    g.moveTo(x - 14, y);
    g.lineTo(x + 14, y);
    g.stroke();
  }
  g.restore();
}

function drawReeds(g, game) {
  g.strokeStyle = 'rgba(38, 96, 66, 0.95)';
  g.lineWidth = 4;
  for (let i = 0; i < 18; i++) {
    const x = 356 + i * 13 + Math.sin(i * 5.1) * 5;
    const hgt = 66 + ((i * 47) % 58);
    const sway = Math.sin(game.t * 1.5 + i) * 5 + game.wind * 7;
    g.beginPath();
    g.moveTo(x, WATER_Y + 26);
    g.quadraticCurveTo(x + sway * 0.3, WATER_Y - hgt * 0.5, x + sway, WATER_Y - hgt);
    g.stroke();
    if (i % 3 === 0) {
      g.fillStyle = '#7a4a2b';
      g.beginPath();
      g.ellipse(x + sway, WATER_Y - hgt - 8, 4.5, 13, sway * 0.02, 0, Math.PI * 2);
      g.fill();
    }
  }
}

function drawUnderwaterLife(g, game) {
  for (const a of game.ambient) {
    drawFish(g, a.sp, a.x, a.y, a.len, a.dir, a.phase, { alpha: 0.36, silhouette: true });
  }
  if (game.candidate) {
    const c = game.candidate;
    drawFish(g, c.sp, c.x, c.y, c.len, c.dir, c.phase, { alpha: 0.92 });
  }
  if (game.fish && (game.phase === 'reeling')) {
    const f = game.fish;
    const shake = f.mood === 'telegraph' ? Math.sin(game.t * 46) * 3 : 0;
    drawFish(g, f.sp, f.x + shake, f.y, f.len, f.dir, f.phase);
    if (f.mood === 'telegraph') {
      bubble(g, f.x, f.y - f.len * 0.42, '!', '#ffdf7e');
    } else if (f.mood === 'run') {
      bubble(g, f.x, f.y - f.len * 0.42, 'RUN!', '#ff9d7e');
    }
  }
  // Rising bubbles.
  g.fillStyle = 'rgba(220, 245, 255, 0.5)';
  for (let i = 0; i < 16; i++) {
    const x = 420 + ((i * 211) % 820);
    const y = H - ((game.t * (14 + i * 2) + i * 97) % 360);
    g.beginPath();
    g.arc(x + Math.sin(game.t * 2 + i) * 4, y, 1.8 + (i % 3), 0, Math.PI * 2);
    g.fill();
  }
}

function bubble(g, x, y, text, color) {
  g.save();
  g.font = '700 21px Georgia, serif';
  const w = g.measureText(text).width + 22;
  g.fillStyle = 'rgba(13, 20, 40, 0.88)';
  roundRect(g, x - w / 2, y - 17, w, 34, 17);
  g.fill();
  g.strokeStyle = color;
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x, y + 1);
  g.restore();
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function drawPierAndAngler(g, game) {
  // Lantern string over the pier, brighter as dusk falls.
  const dusk = Math.min(1, Math.max(0, (game.hour - 15.5) / 3.5));
  g.strokeStyle = 'rgba(30, 26, 40, 0.9)';
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(6, 118);
  g.quadraticCurveTo(180, 168, PIER_END + 6, 116);
  g.stroke();
  for (let i = 0; i < 6; i++) {
    const t = 0.08 + i * 0.17;
    const x = lerp(6, PIER_END + 6, t);
    const y = 118 + Math.sin(t * Math.PI) * 40 + 8;
    lantern(g, x, y, 0.35 + dusk * 0.65, game.t + i * 1.7);
  }
  // Posts and deck planks.
  g.fillStyle = '#4a3220';
  for (const px of [36, 150, 262, 332]) g.fillRect(px, WATER_Y - 6, 15, 150);
  g.fillStyle = '#6d4a2c';
  g.fillRect(0, WATER_Y - 18, PIER_END + 12, 16);
  g.strokeStyle = 'rgba(40, 24, 12, 0.55)';
  g.lineWidth = 2;
  for (let x = 8; x < PIER_END + 8; x += 34) {
    g.beginPath();
    g.moveTo(x, WATER_Y - 18);
    g.lineTo(x, WATER_Y - 2);
    g.stroke();
  }
  g.fillStyle = 'rgba(255, 214, 150, 0.16)';
  g.fillRect(0, WATER_Y - 18, PIER_END + 12, 4);
  // Tackle crate and a bucket that fills with the day's catch.
  g.fillStyle = '#7d5a34';
  g.fillRect(52, WATER_Y - 52, 58, 34);
  g.strokeStyle = '#4a3220';
  g.strokeRect(52, WATER_Y - 52, 58, 34);
  g.fillStyle = '#54626e';
  g.beginPath();
  g.moveTo(196, WATER_Y - 48);
  g.lineTo(240, WATER_Y - 48);
  g.lineTo(234, WATER_Y - 18);
  g.lineTo(202, WATER_Y - 18);
  g.closePath();
  g.fill();
  const inBucket = Math.min(4, game.dayCaught);
  for (let i = 0; i < inBucket; i++) {
    const sp = game.log[i]?.sp ?? SPECIES[1];
    drawFish(g, sp, 212 + i * 7, WATER_Y - 50 - i * 3, 32, i % 2 ? -1 : 1, game.t * 3 + i);
  }
  drawAngler(g, game);
}

function lantern(g, x, y, glowAmt, phase) {
  const flicker = 0.9 + Math.sin(phase * 7) * 0.1;
  const halo = g.createRadialGradient(x, y, 2, x, y, 52);
  halo.addColorStop(0, `rgba(255, 190, 100, ${0.55 * glowAmt * flicker})`);
  halo.addColorStop(1, 'rgba(255, 190, 100, 0)');
  g.fillStyle = halo;
  g.fillRect(x - 54, y - 54, 108, 108);
  g.strokeStyle = 'rgba(30, 26, 40, 0.9)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x, y - 20);
  g.lineTo(x, y - 12);
  g.stroke();
  const body = g.createRadialGradient(x - 4, y - 4, 2, x, y, 17);
  body.addColorStop(0, '#ffe9b0');
  body.addColorStop(1, '#e07b39');
  g.fillStyle = body;
  g.beginPath();
  g.ellipse(x, y, 13, 16, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(146, 64, 28, 0.65)';
  g.lineWidth = 1.4;
  for (const off of [-8, 0, 8]) {
    g.beginPath();
    g.ellipse(x, y, Math.abs(off) + 4, 16, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = '#5a3418';
  g.fillRect(x - 6, y - 19, 12, 4);
  g.fillRect(x - 6, y + 15, 12, 4);
}

function rodTip(game) {
  const bend = game.phase === 'reeling' ? game.fish.tension * 46
    : game.phase === 'charging' ? game.power * 30 : 6;
  const lift = game.phase === 'charging' ? game.power * 26 : 0;
  return { x: ANGLER_X + 118 - bend * 0.4, y: WATER_Y - 196 + bend - lift };
}

function drawAngler(g, game) {
  const x = ANGLER_X;
  const feet = WATER_Y - 18;
  const bob = Math.sin(game.t * 1.8) * 1.6;
  const lean = game.phase === 'reeling' ? -game.fish.tension * 7
    : game.phase === 'charging' ? -game.power * 6 : 0;
  g.save();
  g.translate(x + lean, feet + bob * 0.3);
  // Legs and boots.
  g.strokeStyle = '#33415e';
  g.lineWidth = 13;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-4, -52);
  g.lineTo(-10, -4);
  g.moveTo(8, -52);
  g.lineTo(16, -4);
  g.stroke();
  g.fillStyle = '#2b1d12';
  g.fillRect(-22, -8, 24, 8);
  g.fillRect(8, -8, 26, 8);
  // Coat.
  const coat = g.createLinearGradient(0, -128, 0, -44);
  coat.addColorStop(0, '#c65f3d');
  coat.addColorStop(1, '#9c4326');
  g.fillStyle = coat;
  g.beginPath();
  g.moveTo(-19, -44);
  g.quadraticCurveTo(-24, -104, -12, -124);
  g.lineTo(16, -124);
  g.quadraticCurveTo(26, -100, 22, -44);
  g.quadraticCurveTo(0, -36, -19, -44);
  g.fill();
  g.fillStyle = '#f2d492';
  g.fillRect(-3, -124, 7, 78);
  // Scarf tails fluttering with the wind.
  g.strokeStyle = '#e9b44c';
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(-8, -122);
  g.quadraticCurveTo(-30 - game.wind * 12, -112 + Math.sin(game.t * 5) * 4, -42 - game.wind * 20, -96 + Math.sin(game.t * 5 + 1) * 6);
  g.stroke();
  // Head, hair, hat.
  g.fillStyle = '#f2c39b';
  g.beginPath();
  g.arc(2, -140, 17, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#4a2c1a';
  g.beginPath();
  g.arc(-3, -146, 16, Math.PI * 0.85, Math.PI * 1.95);
  g.quadraticCurveTo(-20, -112, -13, -104);
  g.quadraticCurveTo(-8, -128, 4, -130);
  g.fill();
  g.fillStyle = '#e9b44c';
  g.beginPath();
  g.ellipse(2, -153, 27, 7, -0.06, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(2, -158, 16, 11, 0, Math.PI, 0);
  g.fill();
  g.fillStyle = '#26304a';
  g.beginPath();
  g.arc(11, -140, 2.4, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#b0613c';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(10, -133, 5, 0.3, 2.2);
  g.stroke();
  // Arms to the rod grip; the far arm cranks while reeling.
  const crank = game.phase === 'reeling' && game.reeling ? Math.sin(game.t * 14) * 7 : 0;
  g.strokeStyle = '#b65332';
  g.lineWidth = 11;
  g.beginPath();
  g.moveTo(10, -114);
  g.quadraticCurveTo(34, -104, 46, -92);
  g.moveTo(6, -108);
  g.quadraticCurveTo(26, -88 + crank, 38, -78 + crank);
  g.stroke();
  g.fillStyle = '#f2c39b';
  g.beginPath();
  g.arc(47, -92, 6, 0, Math.PI * 2);
  g.arc(39, -78 + crank, 6, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // The rod itself, bending with charge and tension.
  const grip = { x: x + 46 + lean, y: feet - 92 + bob * 0.3 };
  const tip = rodTip(game);
  g.strokeStyle = game.gear.rod === 2 ? '#2e3444' : '#7a4a2b';
  g.lineWidth = 4.4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(grip.x - 22, grip.y + 16);
  g.quadraticCurveTo(grip.x + 58, grip.y - 72, tip.x, tip.y);
  g.stroke();
  g.fillStyle = '#c8a24a';
  g.beginPath();
  g.arc(grip.x - 4, grip.y + 8, 7, 0, Math.PI * 2);
  g.fill();
}

function drawLineAndBobber(g, game) {
  const tip = rodTip(game);
  const b = game.bobber;
  const showBobber = ['casting', 'waiting', 'reeling'].includes(game.phase);
  if (showBobber) {
    const tension = game.phase === 'reeling' ? game.fish.tension : 0;
    g.strokeStyle = tension > 0.72 ? 'rgba(255, 120, 90, 0.95)' : 'rgba(246, 240, 220, 0.85)';
    g.lineWidth = tension > 0.72 ? 2.2 : 1.5;
    g.beginPath();
    g.moveTo(tip.x, tip.y);
    if (game.phase === 'reeling') {
      const f = game.fish;
      g.lineTo(f.x - f.dir * f.len * 0.44, f.y - 6);
    } else {
      const sag = game.phase === 'casting' ? 6 : 42;
      g.quadraticCurveTo((tip.x + b.x) / 2, Math.max(tip.y, b.y) + sag, b.x, b.y - 4);
    }
    g.stroke();
    // Bobber: red top, white belly, dips with nibbles and plunges on a bite.
    const dipY = b.inWater ? b.dip * 13 + Math.sin(game.t * 3.2) * 2 : 0;
    g.save();
    g.translate(b.x, b.y + dipY);
    g.rotate(Math.sin(game.t * 2.6) * 0.14);
    g.fillStyle = '#f4ead2';
    g.beginPath();
    g.arc(0, 0, 8, 0, Math.PI);
    g.fill();
    g.fillStyle = '#d64541';
    g.beginPath();
    g.arc(0, 0, 8, Math.PI, 0);
    g.fill();
    g.fillRect(-1.6, -17, 3.2, 10);
    g.fillStyle = '#ffcf6e';
    g.beginPath();
    g.arc(0, -18, 3.4, 0, Math.PI * 2);
    g.fill();
    g.restore();
    if (game.phase === 'waiting' && game.dipKind === 'bite') {
      const pulse = 1 + Math.sin(game.t * 16) * 0.16;
      g.save();
      g.translate(b.x, b.y - 58);
      g.scale(pulse, pulse);
      g.font = '700 46px Georgia, serif';
      g.textAlign = 'center';
      g.fillStyle = '#ffdf7e';
      g.strokeStyle = 'rgba(90, 40, 10, 0.9)';
      g.lineWidth = 6;
      g.strokeText('!', 0, 0);
      g.fillText('!', 0, 0);
      g.restore();
    } else if (game.phase === 'waiting' && game.dipKind === 'nibble') {
      g.font = '700 24px Georgia, serif';
      g.textAlign = 'center';
      g.fillStyle = 'rgba(246, 232, 200, 0.9)';
      g.fillText('· · ·', b.x, b.y - 34);
    }
  }
}

function drawEffects(g, game) {
  g.strokeStyle = 'rgba(235, 250, 255, 0.8)';
  for (const r of game.ripples) {
    g.globalAlpha = Math.max(0, r.a);
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(r.x, WATER_Y + 3, r.r, r.r * 0.18, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(230, 248, 255, 0.9)';
  for (const d of game.drops) {
    g.beginPath();
    g.arc(d.x, d.y, 2.4, 0, Math.PI * 2);
    g.fill();
  }
  g.font = '700 20px Georgia, serif';
  g.textAlign = 'center';
  for (const f of game.floaters) {
    g.globalAlpha = Math.min(1, f.life);
    g.fillStyle = f.color;
    g.fillText(f.text, f.x, f.y);
  }
  g.globalAlpha = 1;
  // Fireflies once the lanterns matter.
  if (game.hour > 16.5) {
    for (let i = 0; i < 18; i++) {
      const x = 380 + ((i * 149 + Math.sin(game.t * 0.6 + i * 3) * 40) % 860);
      const y = 190 + ((i * 67) % 130) + Math.sin(game.t * 1.4 + i * 2) * 12;
      const a = 0.35 + 0.65 * Math.abs(Math.sin(game.t * 1.8 + i * 2.4));
      g.fillStyle = `rgba(255, 230, 140, ${a})`;
      g.beginPath();
      g.arc(x, y, 2.4, 0, Math.PI * 2);
      g.fill();
    }
  }
}

function pill(g, x, y, w, h, fill) {
  g.fillStyle = fill;
  roundRect(g, x, y, w, h, Math.min(h / 2, 22));
  g.fill();
}

function drawHud(g, game) {
  if (game.phase === 'title') return;
  g.textBaseline = 'middle';
  // Day clock and purse, top left.
  pill(g, 16, 16, 356, 44, 'rgba(13, 20, 40, 0.72)');
  g.fillStyle = GOLD;
  g.font = '700 21px Georgia, serif';
  g.textAlign = 'left';
  g.fillText(`Day ${game.day} · ${game.clockLabel()}`, 34, 39);
  g.fillStyle = INK;
  g.font = '600 19px Georgia, serif';
  g.fillText(`◉ ${game.coins} coins`, 196, 39);
  // Catch tally under the purse.
  pill(g, 16, 66, 356, 36, 'rgba(13, 20, 40, 0.55)');
  g.fillStyle = INK;
  g.font = '600 16px Georgia, serif';
  g.fillText(`Caught today ${game.dayCaught} · earned ${game.dayEarned} · species ${game.collection.size}/${SPECIES.length}`, 32, 85);

  // Wordmark between the purse and the spot tabs.
  g.fillStyle = 'rgba(255, 243, 208, 0.92)';
  g.font = 'italic 700 24px Georgia, serif';
  g.textAlign = 'center';
  g.fillText('Lantern Tide', 628, 40);

  // Spot tabs, top right (rectangles match state.click).
  SPOTS.forEach((spot, i) => {
    const x = 884 + i * 128;
    const active = i === game.spotIndex;
    pill(g, x, 16, 120, 42, active ? 'rgba(214, 132, 52, 0.92)' : 'rgba(13, 20, 40, 0.68)');
    g.fillStyle = active ? '#fff6e0' : INK;
    g.font = '700 15px Georgia, serif';
    g.textAlign = 'center';
    g.fillText(`${spot.key} ${spot.name.split(' ')[0]}`, x + 60, 31);
    g.font = '600 12px Georgia, serif';
    g.fillText(spot.name.split(' ').slice(1).join(' '), x + 60, 47);
  });
  pill(g, 1096, 66, 84, 36, 'rgba(13, 20, 40, 0.68)');
  pill(g, 1188, 66, 76, 36, 'rgba(13, 20, 40, 0.68)');
  g.fillStyle = INK;
  g.font = '700 15px Georgia, serif';
  g.fillText('L Log', 1138, 85);
  g.fillText('B Shop', 1226, 85);

  // Wind flag readout.
  const arrows = (game.wind > 0 ? '→' : '←').repeat(Math.max(1, Math.round(Math.abs(game.wind) * 3)));
  const windWord = game.wind === 0 ? 'calm air' : `wind ${arrows}`;
  g.textAlign = 'left';
  g.font = 'italic 600 15px Georgia, serif';
  g.fillStyle = 'rgba(246, 232, 200, 0.9)';
  g.fillText(windWord, 884, 124);

  drawPhaseMeter(g, game);

  // Toast message.
  if (game.messageT > 0 && game.message) {
    g.font = '600 19px Georgia, serif';
    const w = Math.min(900, g.measureText(game.message).width + 44);
    pill(g, (W - w) / 2, H - 58, w, 40, 'rgba(13, 20, 40, 0.82)');
    g.fillStyle = INK;
    g.textAlign = 'center';
    g.fillText(game.message, W / 2, H - 37);
  }
  // Controls footer.
  g.font = '600 13.5px Georgia, serif';
  g.fillStyle = 'rgba(246, 232, 200, 0.66)';
  g.textAlign = 'left';
  g.fillText('Hold SPACE / mouse: charge & reel · 1/2/3: spot · L: log · B: shop · M: mute', 18, H - 16);
}

function meterBar(g, x, y, w, h, frac, color, label) {
  g.fillStyle = 'rgba(13, 20, 40, 0.78)';
  roundRect(g, x - 8, y - 24, w + 16, h + 34, 12);
  g.fill();
  g.fillStyle = 'rgba(246, 232, 200, 0.22)';
  roundRect(g, x, y, w, h, h / 2);
  g.fill();
  g.fillStyle = color;
  if (frac > 0.01) {
    roundRect(g, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    g.fill();
  }
  g.fillStyle = INK;
  g.font = '700 14px Georgia, serif';
  g.textAlign = 'left';
  g.fillText(label, x, y - 12);
}

function drawPhaseMeter(g, game) {
  if (game.phase === 'charging') {
    const zones = { reeds: [0.18, 0.42], pier: [0.45, 0.72], arch: [0.72, 0.98] };
    const [lo, hi] = zones[game.spot.id];
    meterBar(g, 440, H - 116, 400, 18, game.power, GOLD, 'CAST POWER — release inside the gold band');
    g.fillStyle = 'rgba(255, 207, 110, 0.4)';
    g.fillRect(440 + lo * 400, H - 116, (hi - lo) * 400, 18);
    g.strokeStyle = GOLD;
    g.strokeRect(440 + lo * 400, H - 116, (hi - lo) * 400, 18);
  } else if (game.phase === 'reeling') {
    const f = game.fish;
    const tensionColor = f.tension > 0.72 ? '#ff7a5c' : f.tension > 0.45 ? '#ffb45c' : '#8fd18a';
    meterBar(g, 340, H - 150, 600, 16, f.tension, tensionColor,
      f.mood === 'run' ? 'LINE TENSION — it is running, ease off!' : 'LINE TENSION');
    meterBar(g, 340, H - 104, 600, 16, 1 - f.distance / 1.12, '#7ec8e3',
      `${f.sp.name} · ${f.kg.toFixed(2)} kg — distance to the pier`);
    // Danger tick at the snap point.
    g.fillStyle = '#ff5c4a';
    g.fillRect(340 + 600 - 3, H - 154, 3, 24);
  } else if (game.phase === 'waiting') {
    g.font = 'italic 600 17px Georgia, serif';
    g.textAlign = 'center';
    g.fillStyle = 'rgba(246, 232, 200, 0.92)';
    const hint = game.dipKind === 'bite' ? 'STRIKE! Press SPACE!'
      : game.dipKind === 'nibble' ? 'A nibble… not yet. Wait for the plunge.'
      : 'Watch the bobber. A dip is a nibble; a plunge is the bite.';
    g.fillText(hint, W / 2, H - 92);
  } else if (game.phase === 'idle') {
    g.font = 'italic 600 17px Georgia, serif';
    g.textAlign = 'center';
    g.fillStyle = 'rgba(246, 232, 200, 0.92)';
    g.fillText(`${game.spot.name}: ${game.spot.blurb}  Hold to cast.`, W / 2, H - 92);
  }
}

function drawTitle(g, game) {
  // A leaping koi over the water, left of the title block.
  const leap = Math.sin(game.t * 0.9);
  drawLeapingFish(g, SPECIES.find((s) => s.id === 'koi'),
    830 + Math.cos(game.t * 0.9) * 60, WATER_Y - 66 - Math.abs(leap) * 56,
    168, -leap * 0.7, game.t * 9);
  g.save();
  g.textAlign = 'left';
  g.shadowColor = 'rgba(10, 14, 30, 0.75)';
  g.shadowBlur = 18;
  g.fillStyle = '#fff3d0';
  g.font = '700 92px Georgia, serif';
  g.fillText('Lantern Tide', 64, 150);
  g.shadowBlur = 10;
  g.fillStyle = GOLD;
  g.font = 'italic 600 27px Georgia, serif';
  g.fillText('a dusk fishing day, from first mist to last light', 70, 196);
  g.restore();

  pill(g, 64, 404, 560, 196, PANEL);
  g.strokeStyle = 'rgba(255, 207, 110, 0.5)';
  g.lineWidth = 2;
  roundRect(g, 64, 404, 560, 196, 24);
  g.stroke();
  g.fillStyle = INK;
  g.textAlign = 'left';
  const lines = [
    ['Cast', 'hold SPACE or mouse, release into the feeding rings'],
    ['Read', 'a dip is a nibble — strike only on the plunge'],
    ['Reel', 'hold to pull, ease off when the fish runs'],
    ['Spend', 'sell the day in the log, upgrade in the shop (B)'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 442 + i * 40;
    g.font = '700 20px Georgia, serif';
    g.fillStyle = GOLD;
    g.fillText(head, 92, y);
    g.font = '600 18.5px Georgia, serif';
    g.fillStyle = INK;
    g.fillText(body, 168, y);
  });
  const pulse = 0.7 + Math.sin(game.t * 3.4) * 0.3;
  g.font = '700 23px Georgia, serif';
  g.fillStyle = `rgba(255, 223, 126, ${pulse})`;
  g.textAlign = 'center';
  g.fillText('Press SPACE or click to start the day', W / 2, H - 34);
}

function drawCatchCard(g, game) {
  const c = game.lastCatch;
  const slide = Math.min(1, game.catchT * 2.6);
  const x = lerp(W + 40, 812, 1 - Math.pow(1 - slide, 3));
  const y = 196;
  pill(g, x, y, 404, 330, PANEL);
  g.strokeStyle = GOLD;
  g.lineWidth = 2.4;
  roundRect(g, x, y, 404, 330, 22);
  g.stroke();
  g.textAlign = 'center';
  g.fillStyle = GOLD;
  g.font = '700 17px Georgia, serif';
  g.fillText(game.isNew ? '★ NEW SPECIES FOR THE LOG ★' : 'CAUGHT!', x + 202, y + 34);
  drawFish(g, c.sp, x + 202, y + 120, 202, 1, game.t * 6);
  g.fillStyle = '#fff3d0';
  g.font = '700 34px Georgia, serif';
  g.fillText(c.sp.name, x + 202, y + 216);
  g.font = '600 19px Georgia, serif';
  g.fillStyle = INK;
  const stars = '★'.repeat(c.sp.rarity) + '☆'.repeat(5 - c.sp.rarity);
  g.fillText(`${stars}  ${RARITY_NAMES[c.sp.rarity]}`, x + 202, y + 246);
  g.fillText(`${c.kg.toFixed(2)} kg · ${c.cm} cm · sells for ${c.value} coins`, x + 202, y + 276);
  g.font = 'italic 600 16px Georgia, serif';
  g.fillStyle = 'rgba(246, 232, 200, 0.8)';
  g.fillText(c.sp.note, x + 202, y + 304);
  // The fish arcs out of the water beside the pier.
  const arc = Math.min(1, game.catchT * 1.5);
  drawLeapingFish(g, c.sp, lerp(560, 452, arc), WATER_Y - Math.sin(arc * Math.PI) * 150 - 20,
    118, lerp(-0.8, 0.7, arc), game.t * 10);
  g.font = '700 18px Georgia, serif';
  g.fillStyle = GOLD;
  g.fillText('Press SPACE to cast again', W / 2, H - 34);
}

function panelFrame(g, title, subtitle) {
  g.fillStyle = 'rgba(8, 12, 26, 0.55)';
  g.fillRect(0, 0, W, H);
  pill(g, 140, 90, 1000, 560, PANEL);
  g.strokeStyle = 'rgba(255, 207, 110, 0.55)';
  g.lineWidth = 2.2;
  roundRect(g, 140, 90, 1000, 560, 24);
  g.stroke();
  g.textAlign = 'left';
  g.fillStyle = '#fff3d0';
  g.font = '700 38px Georgia, serif';
  g.fillText(title, 184, 148);
  g.font = 'italic 600 18px Georgia, serif';
  g.fillStyle = 'rgba(246, 232, 200, 0.85)';
  g.fillText(subtitle, 186, 180);
  pill(g, 1050, 118, 80, 40, 'rgba(214, 132, 52, 0.9)');
  g.fillStyle = '#fff6e0';
  g.font = '700 16px Georgia, serif';
  g.textAlign = 'center';
  g.fillText('Close', 1090, 139);
}

function drawLogPanel(g, game) {
  panelFrame(g, 'The Day Log', `Day ${game.day} · ${game.dayCaught} caught · ${game.dayEarned} coins earned · purse ${game.coins}`);
  // Collection grid: every species, silhouettes for the uncaught.
  SPECIES.forEach((sp, i) => {
    const col = i % 5;
    const row = Math.floor(i / 5);
    const x = 184 + col * 188;
    const y = 208 + row * 168;
    const known = game.collection.get(sp.id);
    g.fillStyle = known ? 'rgba(255, 207, 110, 0.10)' : 'rgba(246, 232, 200, 0.05)';
    roundRect(g, x, y, 172, 150, 16);
    g.fill();
    drawFish(g, sp, x + 86, y + 52, 118, 1, game.t * 4 + i,
      known ? {} : { silhouette: true, alpha: 0.55 });
    g.textAlign = 'center';
    g.fillStyle = known ? '#fff3d0' : 'rgba(246, 232, 200, 0.45)';
    g.font = '700 16.5px Georgia, serif';
    g.fillText(known ? sp.name : '???', x + 86, y + 104);
    g.font = '600 14px Georgia, serif';
    g.fillStyle = 'rgba(246, 232, 200, 0.8)';
    g.fillText(known ? `×${known.count} · best ${known.bestKg.toFixed(2)} kg` : `${'★'.repeat(sp.rarity)} · not yet caught`, x + 86, y + 128);
  });
  // Recent catches, the day's worth in writing.
  g.textAlign = 'left';
  g.fillStyle = GOLD;
  g.font = '700 19px Georgia, serif';
  g.fillText('Latest catches', 184, 574);
  g.font = '600 16.5px Georgia, serif';
  g.fillStyle = INK;
  const recent = game.log.slice(0, 4);
  g.font = '600 16.5px Georgia, serif';
  if (!recent.length) g.fillText('Nothing yet — the first cast is waiting.', 184, 604);
  recent.forEach((e, i) => {
    g.fillText(`· ${e.sp.name} — ${e.kg.toFixed(2)} kg at ${e.spot}, sold for ${e.value} coins`,
      184 + (i % 2) * 470, 604 + Math.floor(i / 2) * 26);
  });
}

function drawShopPanel(g, game) {
  panelFrame(g, 'Tackle Shop', `Purse: ${game.coins} coins · press 1 / 2 / 3 or click Buy · gear is kept between days`);
  TACKLE.forEach((shelf, i) => {
    const y = 232 + i * 104;
    const owned = game.gear[shelf.track];
    g.fillStyle = 'rgba(246, 232, 200, 0.06)';
    roundRect(g, 184, y, 912, 92, 16);
    g.fill();
    g.textAlign = 'left';
    g.fillStyle = GOLD;
    g.font = '700 17px Georgia, serif';
    g.fillText(shelf.name.toUpperCase(), 208, y + 26);
    shelf.tiers.forEach((tier, ti) => {
      const x = 208 + ti * 208;
      const isOwned = ti === owned;
      const isNext = ti === owned + 1;
      g.fillStyle = isOwned ? '#fff3d0' : isNext ? INK : 'rgba(246, 232, 200, 0.45)';
      g.font = `${isOwned ? '700' : '600'} 17.5px Georgia, serif`;
      g.fillText(`${isOwned ? '✓ ' : ''}${tier.name}`, x, y + 54);
      g.font = '600 14.5px Georgia, serif';
      g.fillStyle = 'rgba(246, 232, 200, 0.75)';
      const desc = shelf.track === 'rod' ? `cast ×${tier.cast} · reel ×${tier.reel}`
        : shelf.track === 'line' ? `strength ×${tier.strength}`
        : `luck +${tier.luck} · bites ×${tier.bite}`;
      g.fillText(ti === 0 ? desc : `${desc} · ${tier.price}c`, x, y + 78);
    });
    const next = shelf.tiers[owned + 1];
    const canAfford = next && game.coins >= next.price;
    pill(g, 830, y + 10, 180, 72, next ? (canAfford ? 'rgba(214, 132, 52, 0.95)' : 'rgba(90, 96, 110, 0.8)') : 'rgba(70, 110, 80, 0.85)');
    g.fillStyle = '#fff6e0';
    g.font = '700 17px Georgia, serif';
    g.textAlign = 'center';
    g.fillText(next ? `Buy · ${next.price} coins` : 'Finest owned', 920, y + 47);
  });
  g.textAlign = 'left';
  g.font = 'italic 600 16.5px Georgia, serif';
  g.fillStyle = 'rgba(246, 232, 200, 0.85)';
  g.fillText('Better line forgives a run. A better lure calls rarer fish. The King of the Arch notices both.', 184, 572);
  g.fillText('Fish feed by the clock: trout at dawn, koi at lantern-light, the Moonveil only in the last light.', 184, 600);
}

function drawDayEnd(g, game) {
  g.fillStyle = 'rgba(8, 12, 26, 0.45)';
  g.fillRect(0, 0, W, H);
  pill(g, 340, 128, 600, 440, PANEL);
  g.strokeStyle = GOLD;
  g.lineWidth = 2.4;
  roundRect(g, 340, 128, 600, 440, 24);
  g.stroke();
  g.textAlign = 'center';
  g.fillStyle = GOLD;
  g.font = 'italic 600 20px Georgia, serif';
  g.fillText('the lanterns dim over the water', W / 2, 182);
  g.fillStyle = '#fff3d0';
  g.font = '700 46px Georgia, serif';
  g.fillText(`Day ${game.day} is done`, W / 2, 232);
  g.font = '600 23px Georgia, serif';
  g.fillStyle = INK;
  g.fillText(`${game.dayCaught} fish caught · ${game.dayEarned} coins earned`, W / 2, 284);
  g.fillText(`Purse: ${game.coins} coins · Species in the log: ${game.collection.size}/${SPECIES.length}`, W / 2, 322);
  if (game.dayBest) {
    drawFish(g, game.dayBest.sp, W / 2, 392, 190, 1, game.t * 5);
    g.font = '700 20px Georgia, serif';
    g.fillStyle = GOLD;
    g.fillText(`Best of the day: ${game.dayBest.sp.name}, ${game.dayBest.kg.toFixed(2)} kg (${game.dayBest.value} coins)`, W / 2, 462);
  } else {
    g.font = 'italic 600 20px Georgia, serif';
    g.fillText('An empty bucket today. The fish keep their secrets.', W / 2, 400);
  }
  g.font = '600 18px Georgia, serif';
  g.fillStyle = 'rgba(246, 232, 200, 0.85)';
  g.fillText('Gear and the log carry over. Spend the purse in the shop (B) tomorrow.', W / 2, 500);
  const pulse = 0.7 + Math.sin(game.t * 3.4) * 0.3;
  g.font = '700 22px Georgia, serif';
  g.fillStyle = `rgba(255, 223, 126, ${pulse})`;
  g.fillText(`Press SPACE for day ${game.day + 1}`, W / 2, 540);
}
