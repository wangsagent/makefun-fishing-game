// The lake's residents, the three fishing spots, and the tackle shop shelf.
// Every species has a home depth, hours when it feeds, and a temper:
// `run` is how hard it bolts, `stamina` how long the fight lasts.

export const SPOTS = [
  {
    id: 'reeds', name: 'Reed Shallows', key: '1',
    blurb: 'Warm shallows. Small fish, quick bites, dawn and dusk.',
    depth: 0.45, biteSpeed: 1.25, rarityBias: 0.0,
  },
  {
    id: 'pier', name: 'Lantern Pier', key: '2',
    blurb: 'The deep drop under the lanterns. Balanced, all day.',
    depth: 0.72, biteSpeed: 1.0, rarityBias: 0.35,
  },
  {
    id: 'arch', name: 'Sunken Arch', key: '3',
    blurb: 'Cold ruins below. Slow bites, old and valuable fish.',
    depth: 1.0, biteSpeed: 0.72, rarityBias: 0.8,
  },
];

// hours: [first, last] feeding window on the 6..20 day clock.
// shape: which silhouette fish-art.js paints. hue drives its palette.
export const SPECIES = [
  { id: 'minnow', name: 'Ember Minnow', shape: 'minnow', hue: 28, rarity: 1,
    spots: ['reeds', 'pier'], hours: [6, 20], depth: 0.25,
    kg: [0.05, 0.3], coins: 4, run: 0.5, stamina: 0.35, weight: 30,
    note: 'Copper flashes in the shallows.' },
  { id: 'perch', name: 'Striped Perch', shape: 'perch', hue: 95, rarity: 1,
    spots: ['reeds', 'pier'], hours: [6, 18], depth: 0.45,
    kg: [0.2, 0.9], coins: 9, run: 0.8, stamina: 0.55, weight: 26,
    note: 'Bold stripes, bolder appetite.' },
  { id: 'sunfish', name: 'Paper Sunfish', shape: 'disc', hue: 42, rarity: 2,
    spots: ['reeds'], hours: [8, 17], depth: 0.35,
    kg: [0.15, 0.6], coins: 16, run: 0.7, stamina: 0.5, weight: 16,
    note: 'A round coin of a fish, fond of noon.' },
  { id: 'trout', name: 'Mist Trout', shape: 'trout', hue: 200, rarity: 2,
    spots: ['pier', 'arch'], hours: [6, 11], depth: 0.6,
    kg: [0.4, 1.8], coins: 24, run: 1.25, stamina: 0.8, weight: 15,
    note: 'Only feeds while the mist is on the water.' },
  { id: 'catfish', name: 'Mudwhisker', shape: 'catfish', hue: 265, rarity: 2,
    spots: ['pier', 'arch'], hours: [15, 20], depth: 0.9,
    kg: [0.8, 3.4], coins: 30, run: 1.0, stamina: 1.15, weight: 13,
    note: 'Whiskers first, questions later. Evening feeder.' },
  { id: 'koi', name: 'Lantern Koi', shape: 'koi', hue: 14, rarity: 3,
    spots: ['pier'], hours: [16, 20], depth: 0.5,
    kg: [0.6, 2.2], coins: 55, run: 1.15, stamina: 0.95, weight: 7,
    note: 'Glows faintly when the lanterns come on.' },
  { id: 'pike', name: 'Reed Pike', shape: 'pike', hue: 130, rarity: 3,
    spots: ['reeds', 'arch'], hours: [7, 19], depth: 0.55,
    kg: [0.9, 3.8], coins: 48, run: 1.7, stamina: 0.9, weight: 8,
    note: 'An ambush with fins. Runs hard, tires fast.' },
  { id: 'sturgeon', name: 'Arch Sturgeon', shape: 'sturgeon', hue: 220, rarity: 4,
    spots: ['arch'], hours: [6, 20], depth: 0.95,
    kg: [2.5, 8.0], coins: 110, run: 1.35, stamina: 1.7, weight: 4,
    note: 'Older than the arch it sleeps under.' },
  { id: 'moonfish', name: 'Moonveil', shape: 'disc', hue: 285, rarity: 4,
    spots: ['pier', 'arch'], hours: [18, 20], depth: 0.65,
    kg: [0.5, 1.6], coins: 95, run: 1.45, stamina: 1.0, weight: 3.5,
    note: 'Surfaces only in the last light of the day.' },
  { id: 'king', name: 'Old King of the Arch', shape: 'koi', hue: 48, rarity: 5,
    spots: ['arch'], hours: [17, 20], depth: 0.85,
    kg: [3.0, 6.5], coins: 260, run: 1.9, stamina: 2.1, weight: 1.2,
    note: 'One golden shadow. Every angler here has a story.' },
];

export const RARITY_NAMES = ['', 'Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];

// Tackle: three tracks, three tiers each. Effects are read in state.js.
export const TACKLE = [
  { track: 'rod', name: 'Rod', tiers: [
    { name: 'Bamboo Rod', price: 0, cast: 1.0, reel: 1.0 },
    { name: 'Willow Rod', price: 70, cast: 1.18, reel: 1.22 },
    { name: 'Carbon Lantern Rod', price: 190, cast: 1.38, reel: 1.45 },
  ] },
  { track: 'line', name: 'Line', tiers: [
    { name: 'Cotton Line', price: 0, strength: 1.0 },
    { name: 'Braided Line', price: 55, strength: 1.35 },
    { name: 'Moonthread Line', price: 150, strength: 1.8 },
  ] },
  { track: 'lure', name: 'Lure', tiers: [
    { name: 'Bread Crumb', price: 0, luck: 0.0, bite: 1.0 },
    { name: 'Firefly Lure', price: 60, luck: 0.55, bite: 1.18 },
    { name: 'Gilded Minnow', price: 170, luck: 1.15, bite: 1.32 },
  ] },
];

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id);
}

// Weighted pick of what is feeding here, now. Returns null when the
// spot is asleep (nothing in its window) so the caller can say so.
export function pickSpecies(spot, hour, luck, rand) {
  const pool = [];
  for (const s of SPECIES) {
    if (!s.spots.includes(spot.id)) continue;
    if (hour < s.hours[0] || hour > s.hours[1]) continue;
    const rarityLift = 1 + (spot.rarityBias + luck) * (s.rarity - 1) * 0.9;
    pool.push({ s, w: s.weight * rarityLift });
  }
  if (!pool.length) return null;
  let total = 0;
  for (const p of pool) total += p.w;
  let roll = rand() * total;
  for (const p of pool) {
    roll -= p.w;
    if (roll <= 0) return p.s;
  }
  return pool[pool.length - 1].s;
}
