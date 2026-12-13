// The whole game as a state machine: cast, wait, read the bite, reel
// against the run, land the fish, sell it, spend the day. Rendering
// reads this state; input arrives through press/key/click methods.

import { SPOTS, SPECIES, TACKLE, pickSpecies, speciesById } from './species.js';
import { sfx } from './audio.js';

export const W = 1280;
export const H = 720;
export const WATER_Y = 302;
export const PIER_END = 348;
export const ANGLER_X = 296;

// Where each spot wants the bobber to land, as a slice of the cast range.
const SWEET_ZONE = { reeds: [0.18, 0.42], pier: [0.45, 0.72], arch: [0.72, 0.98] };

export class Game {
  constructor(rand = Math.random) {
    this.rand = rand;
    this.phase = 'title';
    this.t = 0;
    this.day = 1;
    this.hour = 6.2;
    this.coins = 25;
    this.spotIndex = 1;
    this.gear = { rod: 0, line: 0, lure: 0 };
    this.collection = new Map();
    this.log = [];
    this.dayEarned = 0;
    this.dayCaught = 0;
    this.dayBest = null;
    this.message = '';
    this.messageT = 0;
    this.ripples = [];
    this.drops = [];
    this.floaters = [];
    this.ambient = [];
    for (let i = 0; i < 8; i++) this.ambient.push(this.spawnAmbient(true));
    this.resetCast();
    this.wind = 0;
    this.rollWind();
  }

  get spot() { return SPOTS[this.spotIndex]; }
  gearTier(track) {
    const shelf = TACKLE.find((s) => s.track === track);
    return shelf.tiers[this.gear[track]];
  }
  get rod() { return this.gearTier('rod'); }
  get line() { return this.gearTier('line'); }
  get lure() { return this.gearTier('lure'); }

  resetCast() {
    this.power = 0;
    this.aim = 0.5;
    this.bobber = { x: ANGLER_X + 34, y: WATER_Y - 118, vx: 0, vy: 0, inWater: false, dip: 0 };
    this.candidate = null;      // species coming to inspect the bait
    this.fish = null;           // the hooked fish, once hooked
    this.waitT = 0;
    this.nibblesLeft = 0;
    this.biteAt = 0;
    this.biteWindow = 0;
    this.dipKind = null;        // 'nibble' | 'bite' while the bobber is down
    this.dipT = 0;
    this.inSweet = false;
    this.chargeDir = 1;
  }

  rollWind() {
    this.wind = Math.round((this.rand() * 2 - 1) * 3) / 3;
  }

  say(text, seconds = 2.6) {
    this.message = text;
    this.messageT = seconds;
  }

  spawnAmbient(anywhere = false) {
    const sp = SPECIES[Math.floor(this.rand() * 7)];
    return {
      sp, x: anywhere ? 380 + this.rand() * 850 : (this.rand() < 0.5 ? 360 : 1260),
      y: WATER_Y + 60 + this.rand() * 330,
      dir: this.rand() < 0.5 ? 1 : -1,
      speed: 14 + this.rand() * 26,
      len: 40 + this.rand() * 54,
      phase: this.rand() * 9,
    };
  }

  // ---- input -------------------------------------------------------

  pressDown() {
    if (this.phase === 'title') { this.phase = 'idle'; this.say('Hold SPACE or mouse to charge a cast. Land in the glowing rings!', 4); return; }
    if (this.phase === 'idle') { this.phase = 'charging'; this.power = 0; this.chargeDir = 1; return; }
    if (this.phase === 'waiting') { this.tryHook(); return; }
    if (this.phase === 'reeling') { this.reeling = true; return; }
    if (this.phase === 'caught' || this.phase === 'dayend') this.advanceAfterCard();
  }

  pressUp() {
    if (this.phase === 'charging') this.releaseCast();
    if (this.phase === 'reeling') this.reeling = false;
  }

  key(k) {
    if (k === 'l' || k === 'L') {
      if (this.phase === 'idle') this.phase = 'log';
      else if (this.phase === 'log') this.phase = 'idle';
    } else if (k === 'b' || k === 'B') {
      if (this.phase === 'idle') this.phase = 'shop';
      else if (this.phase === 'shop') this.phase = 'idle';
    } else if (k === 'Escape') {
      if (this.phase === 'log' || this.phase === 'shop') this.phase = 'idle';
    } else if (['1', '2', '3'].includes(k)) {
      const idx = Number(k) - 1;
      if (this.phase === 'idle' && idx !== this.spotIndex) {
        this.spotIndex = idx;
        this.hour = Math.min(19.9, this.hour + 0.15);
        this.say(`${this.spot.name} — ${this.spot.blurb}`, 3.4);
      } else if (this.phase === 'shop') {
        this.buy(TACKLE[idx].track);
      }
    } else if (k === 'ArrowLeft' || k === 'a') {
      if (this.phase === 'idle') this.spotIndex = (this.spotIndex + 2) % 3;
    } else if (k === 'ArrowRight' || k === 'd') {
      if (this.phase === 'idle') this.spotIndex = (this.spotIndex + 1) % 3;
    }
  }

  click(x, y) {
    // Spot tabs and panel buttons are laid out in render.js; the same
    // rectangles are consulted here so clicks land where they look.
    if (this.phase === 'idle') {
      for (let i = 0; i < 3; i++) {
        if (x > 884 + i * 128 && x < 1004 + i * 128 && y > 16 && y < 58) {
          if (i !== this.spotIndex) { this.spotIndex = i; this.hour = Math.min(19.9, this.hour + 0.15); }
          return true;
        }
      }
      if (x > 1096 && x < 1180 && y > 66 && y < 102) { this.phase = 'log'; return true; }
      if (x > 1188 && x < 1264 && y > 66 && y < 102) { this.phase = 'shop'; return true; }
    }
    if (this.phase === 'shop') {
      for (let i = 0; i < 3; i++) {
        const ry = 242 + i * 104;
        if (x > 830 && x < 1010 && y > ry && y < ry + 72) { this.buy(TACKLE[i].track); return true; }
      }
      if (x > 1050 && x < 1130 && y > 118 && y < 158) { this.phase = 'idle'; return true; }
    }
    if (this.phase === 'log' && x > 1050 && x < 1130 && y > 118 && y < 158) {
      this.phase = 'idle';
      return true;
    }
    return false;
  }

  buy(track) {
    const shelf = TACKLE.find((s) => s.track === track);
    const next = shelf.tiers[this.gear[track] + 1];
    if (!next) { sfx.deny(); this.say('Already the finest on the shelf.'); return; }
    if (this.coins < next.price) {
      sfx.deny();
      this.say(`The ${next.name} costs ${next.price} coins — you have ${this.coins}.`);
      return;
    }
    this.coins -= next.price;
    this.gear[track] += 1;
    sfx.buy();
    this.say(`Bought the ${next.name}!`, 3);
  }

  // ---- the cast ----------------------------------------------------

  releaseCast() {
    const reach = 470 * this.rod.cast;
    const landX = PIER_END + 90 + this.power * reach + this.wind * 46;
    const fromX = ANGLER_X + 40;
    const fromY = WATER_Y - 150;
    const flight = 0.85 + this.power * 0.35;
    this.bobber = {
      x: fromX, y: fromY,
      vx: (landX - fromX) / flight,
      vy: -(260 + this.power * 240),
      inWater: false, dip: 0, flight,
    };
    this.castPower = this.power;
    this.phase = 'casting';
    sfx.castWhoosh();
  }

  landBobber() {
    const b = this.bobber;
    b.inWater = true;
    b.y = WATER_Y;
    sfx.plop();
    this.splash(b.x, WATER_Y, 14);
    this.ripple(b.x, 26);
    const frac = (b.x - (PIER_END + 90)) / (470 * this.rod.cast);
    const [lo, hi] = SWEET_ZONE[this.spot.id];
    this.inSweet = frac >= lo && frac <= hi;
    const luck = this.lure.luck + (this.inSweet ? 0.45 : 0);
    const sp = pickSpecies(this.spot, this.hour, luck, this.rand);
    this.phase = 'waiting';
    this.waitT = 0;
    this.dipKind = null;
    if (!sp) {
      this.candidate = null;
      this.say('Nothing is feeding here at this hour. Try another spot or wait for dusk.', 3.6);
      this.biteAt = 2.2; // reel back in empty-handed after a moment
      this.nibblesLeft = 0;
      return;
    }
    this.candidate = {
      sp,
      x: b.x + (this.rand() < 0.5 ? -260 : 260),
      y: WATER_Y + 70 + sp.depth * 300,
      dir: 1, phase: this.rand() * 9,
      len: 70 + sp.rarity * 16 + this.rand() * 30,
    };
    const speed = this.spot.biteSpeed * this.lure.bite * (this.inSweet ? 1.35 : 0.8);
    this.biteAt = (2.4 + this.rand() * 3.4) / speed;
    this.nibblesLeft = Math.floor(this.rand() * 3);
    if (this.inSweet) this.say('Right in the feeding rings…', 1.8);
  }

  tryHook() {
    if (this.dipKind === 'bite') {
      const sp = this.candidate.sp;
      const sizeRoll = Math.pow(this.rand(), 1.6); // big ones are rare
      const kg = sp.kg[0] + (sp.kg[1] - sp.kg[0]) * sizeRoll;
      this.fish = {
        sp, kg,
        cm: Math.round(14 + Math.cbrt(kg) * 26),
        x: this.bobber.x, y: WATER_Y + 60 + sp.depth * 260,
        dir: this.bobber.x > 800 ? -1 : 1,
        phase: 0,
        len: 84 + Math.cbrt(kg) * 62,
        distance: 0.55 + this.castPower * 0.4,
        tension: 0.25,
        stamina: sp.stamina * (0.75 + sizeRoll * 0.7),
        maxStamina: sp.stamina * (0.75 + sizeRoll * 0.7),
        mood: 'calm', moodT: 1 + this.rand() * 1.4,
        sizeRoll,
      };
      this.candidate = null;
      this.dipKind = null;
      this.reeling = false;
      this.phase = 'reeling';
      sfx.hook();
      this.splash(this.bobber.x, WATER_Y, 20);
      this.say('Hooked! Hold to reel — ease off when it runs!', 2.4);
    } else if (this.dipKind === 'nibble') {
      sfx.escape();
      this.splash(this.bobber.x, WATER_Y, 16);
      this.say('Too soon — that was only a nibble. It spooked.', 2.8);
      this.endCast(0.18);
    } else {
      this.say('Nothing there yet. Watch the bobber…', 1.6);
    }
  }

  endCast(hours) {
    this.hour += hours;
    this.resetCast();
    this.rollWind();
    if (this.hour >= 20) {
      this.phase = 'dayend';
    } else {
      this.phase = 'idle';
    }
  }

  landFish() {
    const f = this.fish;
    const value = Math.max(1, Math.round(f.sp.coins * (0.65 + f.sizeRoll * 0.9)));
    const known = this.collection.get(f.sp.id);
    this.isNew = !known;
    this.collection.set(f.sp.id, {
      count: (known?.count ?? 0) + 1,
      bestKg: Math.max(known?.bestKg ?? 0, f.kg),
    });
    this.coins += value;
    this.dayEarned += value;
    this.dayCaught += 1;
    const entry = { sp: f.sp, kg: f.kg, cm: f.cm, value, hour: this.hour, spot: this.spot.name };
    this.log.unshift(entry);
    if (!this.dayBest || value > this.dayBest.value) this.dayBest = entry;
    this.lastCatch = entry;
    this.phase = 'caught';
    this.catchT = 0;
    sfx.catchFanfare(f.sp.rarity);
    sfx.coin();
    this.splash(ANGLER_X + 70, WATER_Y, 30);
    for (let i = 0; i < 3; i++) this.ripple(ANGLER_X + 70, 30 + i * 26);
  }

  advanceAfterCard() {
    if (this.phase === 'caught') {
      this.fish = null;
      this.endCast(0.55);
    } else if (this.phase === 'dayend') {
      this.day += 1;
      this.hour = 6.2;
      this.dayEarned = 0;
      this.dayCaught = 0;
      this.dayBest = null;
      this.phase = 'idle';
      this.say(`Day ${this.day}. The lake is glassy and the lanterns are lit.`, 3.4);
    }
  }

  // ---- effects -----------------------------------------------------

  ripple(x, r) { this.ripples.push({ x, r: 6, max: r, a: 0.55 }); }
  splash(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.drops.push({
        x, y, vx: (this.rand() - 0.5) * 190, vy: -60 - this.rand() * 190,
        life: 0.55 + this.rand() * 0.4,
      });
    }
  }
  floater(x, y, text, color = '#ffe9a8') {
    this.floaters.push({ x, y, text, color, life: 1.6 });
  }

  // ---- per-frame update --------------------------------------------

  update(dt) {
    this.t += dt;
    if (this.shotMode) {
      // Screenshot scenes hold their pose; only ambient life drifts.
      for (const a of this.ambient) a.phase += dt * 3;
      return;
    }
    if (this.messageT > 0) this.messageT -= dt;
    for (const r of this.ripples) { r.r += dt * 46; r.a -= dt * 0.5; }
    this.ripples = this.ripples.filter((r) => r.a > 0);
    for (const d of this.drops) { d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 640 * dt; d.life -= dt; }
    this.drops = this.drops.filter((d) => d.life > 0 && d.y < WATER_Y + 6);
    for (const f of this.floaters) { f.y -= dt * 34; f.life -= dt; }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    for (const a of this.ambient) {
      a.phase += dt * (2.2 + a.speed / 18);
      a.x += a.dir * a.speed * dt;
      a.y += Math.sin(this.t * 0.7 + a.phase) * 7 * dt;
      if (a.x < 350 || a.x > 1290) Object.assign(a, this.spawnAmbient());
    }
    if (this.rand() < dt * 0.5) this.ripple(420 + this.rand() * 800, 18 + this.rand() * 22);

    if (this.phase === 'charging') {
      this.power += this.chargeDir * dt / 1.05;
      if (this.power >= 1) { this.power = 1; this.chargeDir = -1; }
      if (this.power <= 0) { this.power = 0; this.chargeDir = 1; }
    } else if (this.phase === 'casting') {
      const b = this.bobber;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 720 * dt;
      if (b.y >= WATER_Y && b.vy > 0) this.landBobber();
    } else if (this.phase === 'waiting') {
      this.updateWaiting(dt);
    } else if (this.phase === 'reeling') {
      this.updateReeling(dt);
    } else if (this.phase === 'caught') {
      this.catchT += dt;
    }
  }

  updateWaiting(dt) {
    this.waitT += dt;
    const b = this.bobber;
    b.dip = Math.max(0, b.dip - dt * 3.2);
    if (this.dipKind && this.waitT > this.dipUntil) {
      if (this.dipKind === 'bite') {
        sfx.escape();
        this.say('It took the bait and left. Strike on the plunge!', 2.8);
        this.endCast(0.3);
        return;
      }
      this.dipKind = null;
    }
    if (!this.candidate) {
      if (this.waitT > this.biteAt) { this.say('Reeled in. The water stays quiet.', 2); this.endCast(0.3); }
      return;
    }
    const c = this.candidate;
    c.phase += dt * 5;
    // The fish circles in toward the bobber, closer as the bite nears.
    const closeness = Math.min(1, this.waitT / this.biteAt);
    const orbit = 150 * (1 - closeness) + 26;
    const targetX = b.x + Math.sin(this.t * 0.9 + c.phase * 0.2) * orbit;
    const targetY = WATER_Y + 46 + c.sp.depth * 240 * (1 - closeness * 0.55);
    c.dir = targetX >= c.x ? 1 : -1;
    c.x += (targetX - c.x) * Math.min(1, dt * 1.6);
    c.y += (targetY - c.y) * Math.min(1, dt * 1.6);

    if (this.dipKind) return;
    const nibbleGap = this.biteAt / (this.nibblesLeft + 1);
    if (this.nibblesLeft > 0 && this.waitT > nibbleGap) {
      this.nibblesLeft -= 1;
      this.biteAt += 0; // bite time already accounts for the teasing
      this.dipKind = 'nibble';
      this.dipUntil = this.waitT + 0.42;
      b.dip = 0.45;
      sfx.nibble();
      this.ripple(b.x, 20);
      // Push the real bite a little later so nibbles spread out.
      this.biteAt = Math.max(this.biteAt, this.waitT + 0.9 + this.rand() * 1.2);
    } else if (this.waitT >= this.biteAt) {
      this.dipKind = 'bite';
      this.biteWindow = Math.max(0.55, 1.0 - this.candidate.sp.rarity * 0.09);
      this.dipUntil = this.waitT + this.biteWindow;
      b.dip = 1;
      sfx.bite();
      this.splash(b.x, WATER_Y, 12);
      this.ripple(b.x, 44);
    }
  }

  updateReeling(dt) {
    const f = this.fish;
    f.phase += dt * (f.mood === 'run' ? 13 : 7);
    f.moodT -= dt;
    const tired = 1 - f.stamina / f.maxStamina;

    if (f.mood === 'calm' && f.moodT <= 0) {
      f.mood = 'telegraph';
      f.moodT = 0.55;
      sfx.runAlarm();
    } else if (f.mood === 'telegraph' && f.moodT <= 0) {
      f.mood = 'run';
      f.moodT = (0.9 + this.rand() * 0.8) * (1 - tired * 0.45);
      this.splash(f.x, WATER_Y, 10);
    } else if (f.mood === 'run' && f.moodT <= 0) {
      f.mood = 'calm';
      f.moodT = 1.1 + this.rand() * 1.5 + tired * 1.2;
    }

    const running = f.mood === 'run';
    if (this.reeling) {
      const pull = 0.145 * this.rod.reel * (running ? 0.25 : 1) * (0.75 + tired * 0.6);
      f.distance -= pull * dt;
      f.stamina = Math.max(0, f.stamina - dt * (running ? 0.05 : 0.16));
      const strain = (running ? 1.12 : f.mood === 'telegraph' ? 0.64 : 0.38)
        * f.sp.run * (0.8 + f.sizeRoll * 0.55) / this.line.strength;
      f.tension += strain * dt;
      if (this.rand() < dt * 9) sfx.reelClick();
    } else {
      f.tension -= dt * 0.85;
      f.distance += dt * (running ? 0.20 * f.sp.run * (1 - tired * 0.5) : 0.022);
      f.stamina = Math.min(f.maxStamina, f.stamina + dt * 0.03);
    }
    if (running && this.reeling) f.distance += dt * 0.05 * f.sp.run;
    f.tension = Math.max(0, f.tension);

    // The fish fights across the water toward the pier.
    const targetX = ANGLER_X + 90 + f.distance * 760;
    f.dir = targetX < f.x ? -1 : 1;
    if (running) f.dir = 1;
    f.x += (targetX - f.x) * Math.min(1, dt * 2.2) + (running ? dt * 130 * f.sp.run : 0);
    f.y = WATER_Y + 44 + f.sp.depth * 230 + Math.sin(this.t * 3.1) * 12 - (f.distance < 0.18 ? 26 : 0);
    this.bobber.x = f.x - f.dir * f.len * 0.42;
    this.bobber.y = WATER_Y + Math.sin(this.t * 9) * 3;
    if (this.rand() < dt * (running ? 7 : 2)) this.splash(f.x, WATER_Y, running ? 8 : 3);

    if (f.tension >= 1) {
      sfx.snap();
      this.say('The line sang… and snapped. Ease off during a run, or buy stronger line.', 3.6);
      this.fish = null;
      this.endCast(0.45);
    } else if (f.distance >= 1.12) {
      sfx.escape();
      this.say('It reached the deep water and shook the hook.', 3);
      this.fish = null;
      this.endCast(0.45);
    } else if (f.distance <= 0.02) {
      this.landFish();
    }
  }

  clockLabel() {
    const h = Math.floor(this.hour);
    const m = Math.floor((this.hour - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  // Deterministic scene setup for screenshots (?shot=...). These only
  // arrange real game state; every pixel is drawn by the game itself.
  setupShot(kind) {
    this.shotMode = true;
    this.coins = 148;
    this.hour = 18.35;
    this.spotIndex = 1;
    const seedLog = [
      ['trout', 1.42, 24], ['perch', 0.71, 9], ['koi', 1.86, 71],
      ['catfish', 2.63, 38], ['sunfish', 0.44, 16], ['minnow', 0.21, 4],
    ];
    for (const [id, kg, value] of seedLog) {
      const sp = speciesById(id);
      this.collection.set(id, { count: 1 + (id === 'perch' ? 2 : 0), bestKg: kg });
      this.log.push({ sp, kg, cm: Math.round(14 + Math.cbrt(kg) * 26), value, hour: 17.4, spot: 'Lantern Pier' });
      this.dayEarned += value;
      this.dayCaught += 1;
    }
    this.dayBest = this.log[2];
    this.gear = { rod: 1, line: 1, lure: 0 };
    if (kind === 'start') {
      this.phase = 'title';
    } else if (kind === 'play') {
      this.phase = 'reeling';
      const sp = speciesById('koi');
      this.castPower = 0.66;
      this.fish = {
        sp, kg: 1.86, cm: 46, x: 820, y: WATER_Y + 150, dir: 1, phase: 2.2,
        len: 158, distance: 0.62, tension: 0.68, stamina: 0.55, maxStamina: 1.1,
        mood: 'run', moodT: 0.8, sizeRoll: 0.72,
      };
      this.bobber = { x: 754, y: WATER_Y, vx: 0, vy: 0, inWater: true, dip: 0 };
      this.reeling = true;
      this.say('It is running — ease off the reel!', 9);
    } else if (kind === 'catch') {
      const sp = speciesById('moonfish');
      this.collection.set('moonfish', { count: 1, bestKg: 1.31 });
      this.lastCatch = { sp, kg: 1.31, cm: 42, value: 104, hour: 18.35, spot: 'Lantern Pier' };
      this.log.unshift(this.lastCatch);
      this.dayEarned += 104;
      this.dayCaught += 1;
      this.isNew = true;
      this.fish = {
        sp, kg: 1.31, cm: 42, x: 430, y: WATER_Y - 40, dir: 1, phase: 1.4,
        len: 150, distance: 0, tension: 0, stamina: 0, maxStamina: 1,
        mood: 'calm', moodT: 1, sizeRoll: 0.8,
      };
      this.phase = 'caught';
      this.catchT = 0.7;
    } else if (kind === 'end') {
      this.hour = 20;
      this.phase = 'dayend';
    } else if (kind === 'log') {
      this.phase = 'log';
    } else if (kind === 'shop') {
      this.phase = 'shop';
    }
  }
}
