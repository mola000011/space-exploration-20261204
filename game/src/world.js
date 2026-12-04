// Builds the Veil Marches for one seed: nine named stars, the worlds that
// circle them, one cold derelict and — far out, unmarked — the Veil
// Anomaly. A world's trait is hidden until a scan names it; its look only
// hints. The derelict's nav core is the reliable road to the Anomaly.

import { CONFIG } from './config.js';
import { makeRng } from './random.js';

const STAR_NAMES = [
  'Kethra', 'Voss', 'Ilundi', 'Marrek', 'Thessa',
  'Ondine', 'Caldera', 'Ruven', 'Pell', 'Miren',
];

const ROMAN = ['I', 'II', 'III', 'IV'];

// How a trait tends to look from orbit. The look is a hint, never a proof:
// two traits can share a face, which is why the scan exists.
const TRAIT_FACES = {
  ice: ['frozen'],
  garden: ['verdant'],
  ocean: ['ocean'],
  ruins: ['cracked', 'banded'],
  crystal: ['banded', 'ringed'],
  storm: ['ember', 'banded'],
  barren: ['cracked', 'banded'],
};

function traitBag(rng, count) {
  const bag = ['ice', 'ice', 'ice', 'ruins', 'ruins', 'garden', 'garden',
    'crystal', 'crystal', 'ocean', 'ocean', 'storm', 'storm'];
  while (bag.length < count) bag.push('barren');
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag.slice(0, count);
}

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const { width, height } = CONFIG.world;
  const stars = [];
  const planets = [];

  // Nine stars on a jittered 3x3 lattice, so the chart always spreads.
  const cells = [];
  for (let gx = 0; gx < 3; gx++) for (let gy = 0; gy < 3; gy++) cells.push([gx, gy]);
  cells.forEach(([gx, gy], i) => {
    stars.push({
      name: STAR_NAMES[i],
      x: ((gx + 0.5) / 3) * width + rng.range(-260, 260),
      y: ((gy + 0.5) / 3) * height + rng.range(-200, 200),
      hue: rng.int(28, 52),
    });
  });

  const traits = traitBag(rng, 19);
  let traitIndex = 0;
  let planetId = 0;
  for (const star of stars) {
    const worldCount = rng.int(1, 3);
    for (let k = 0; k < worldCount && traitIndex < traits.length; k++) {
      let placed = null;
      for (let attempt = 0; attempt < 24 && !placed; attempt++) {
        const angle = rng.range(0, Math.PI * 2);
        const distance = rng.range(280, 640);
        const x = star.x + Math.cos(angle) * distance;
        const y = star.y + Math.sin(angle) * distance;
        if (x < 200 || x > width - 200 || y < 200 || y > height - 200) continue;
        if (planets.some((p) => Math.hypot(p.x - x, p.y - y) < 300)) continue;
        placed = { x, y };
      }
      if (!placed) continue;
      const trait = traits[traitIndex++];
      planets.push({
        id: planetId++,
        kind: 'planet',
        name: `${star.name} ${ROMAN[k]}`,
        starName: star.name,
        x: placed.x,
        y: placed.y,
        radius: rng.range(20, 40),
        trait,
        face: rng.pick(TRAIT_FACES[trait]),
        ring: rng.chance(0.3),
        detailSeed: rng.int(1, 1_000_000),
        scanned: false,
        surveyed: false,
      });
    }
  }

  // The derelict drifts off a mid-chart star; the Anomaly waits far out.
  const midStar = stars[4];
  const derelict = {
    id: planetId++,
    kind: 'derelict',
    name: 'The Cold Derelict',
    starName: midStar.name,
    x: midStar.x + rng.range(500, 720),
    y: midStar.y + rng.range(-420, 420),
    radius: 26,
    trait: 'derelict',
    face: 'derelict',
    detailSeed: rng.int(1, 1_000_000),
    scanned: false,
    surveyed: false,
  };
  const anomaly = {
    id: planetId++,
    kind: 'anomaly',
    name: 'The Veil Anomaly',
    starName: 'Uncharted',
    x: width - rng.range(420, 620),
    y: rng.range(380, 620),
    radius: 46,
    trait: 'anomaly',
    face: 'anomaly',
    detailSeed: rng.int(1, 1_000_000),
    scanned: false,
    surveyed: false,
    revealed: false,
  };

  return {
    seed,
    stars,
    planets,
    derelict,
    anomaly,
    sites: [...planets, derelict, anomaly],
    start: { x: stars[0].x - 300, y: stars[0].y + 240 },
  };
}

// The site a ship could work on, nearest first, within `reach` of the ship.
export function nearestSite(world, x, y, reach) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of world.sites) {
    if (site.kind === 'anomaly' && !site.revealed) continue;
    const distance = Math.hypot(site.x - x, site.y - y) - site.radius;
    if (distance < bestDistance) {
      best = site;
      bestDistance = distance;
    }
  }
  return bestDistance <= reach ? { site: best, distance: bestDistance } : null;
}
