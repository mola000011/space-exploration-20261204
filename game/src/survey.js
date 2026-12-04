// What a scan reports and what a survey brings home, per hidden trait.
// The scan is cheap and answers honestly; the survey is where fuel is
// spent — so the scan always comes first for a careful pilot.

const TRAITS = {
  ice: {
    scan: 'Ice mantle over a brine sea. Fuel ice can be cracked and refined here.',
    data: 4,
    fuelGain: 22,
    banner: 'Fuel ice refined — tanks topped from the mantle',
    log: 'cracked the ice mantle and refined fuel ice for the tanks.',
  },
  ruins: {
    scan: 'Ruined arcology grids under the dust — the bones of a dead city.',
    data: 24,
    banner: 'Arcology ruins recovered — memory cores intact',
    log: 'walked the arcology ruins; recovered star-charts and memory cores.',
  },
  garden: {
    scan: 'Chlorophyll bloom and breathable lows. A living garden world.',
    data: 16,
    banner: 'Garden world catalogued — a living ecology',
    log: 'catalogued a living ecology; sampled spores, seeds and green song.',
  },
  crystal: {
    scan: 'Crystal forests, resonating in the star wind.',
    data: 18,
    banner: 'Resonant crystals harvested from the singing forests',
    log: 'harvested resonant crystals from the singing forests.',
  },
  ocean: {
    scan: 'One world-ocean, deep and storm-combed, sounding with life.',
    data: 12,
    banner: 'World-ocean sounded — currents charted',
    log: 'sounded the world-ocean; charted its currents and leviathan songs.',
  },
  storm: {
    scan: 'A perpetual superstorm. Landing here will be rough and costly.',
    data: 10,
    stormSurcharge: 6,
    banner: 'Superstorm ridden out — storm-cell data secured',
    log: 'rode out the superstorm in a descent cradle; brought back storm-cell data.',
  },
  barren: {
    scan: 'Barren rock. Little here but honest stone.',
    data: 6,
    banner: 'Barren world surveyed — honest stone, honestly logged',
    log: 'surveyed barren rock; logged basalt, dust and one very patient crater.',
  },
  derelict: {
    scan: 'A wreck, cold since before the Charter. Its transponder is dark.',
    data: 30,
    revealsAnomaly: true,
    banner: 'Derelict boarded — its nav core holds the Anomaly’s bearing',
    log: 'boarded the cold derelict; its nav core still held the Veil Anomaly’s bearing.',
  },
  anomaly: {
    scan: 'The Veil Anomaly: a folded gate of light, breathing slowly.',
    data: 50,
    completesCharter: true,
    banner: 'Through the Veil — the far side is charted',
    log: 'passed through the Anomaly’s veil and charted what lies beyond.',
  },
};

export function scanReport(site) {
  return TRAITS[site.trait].scan;
}

// Resolve a survey of a site. Variance is baked from the site's own seed,
// so the same world always pays the same way.
export function surveyOutcome(site) {
  const trait = TRAITS[site.trait];
  const wobble = (site.detailSeed % 5) - 2; // -2..+2 data, fixed per world
  return {
    data: Math.max(1, trait.data + wobble),
    fuelGain: trait.fuelGain ?? 0,
    extraFuelCost: trait.stormSurcharge ?? 0,
    revealsAnomaly: Boolean(trait.revealsAnomaly),
    completesCharter: Boolean(trait.completesCharter),
    banner: trait.banner,
    logText: trait.log,
  };
}

// Fuel a descent costs: bigger worlds pull harder, blind landings double.
export function surveyFuelCost(site, scanned) {
  const base = 3.5 + site.radius * 0.05;
  return scanned ? base : base * 2;
}
