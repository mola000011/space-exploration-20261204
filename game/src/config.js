// VEILWARD tuning table. Every number that shapes a run lives here so the
// rest of the game reads as rules rather than magic numbers.

export const CONFIG = {
  world: { width: 6400, height: 4400 },
  charter: { days: 120, secondsPerDay: 5 },
  ship: {
    thrust: 168, // units per second^2 while the drive burns
    turnRate: 2.8, // radians per second
    brakeRate: 2.1, // share of velocity shed per second while braking
    driftDrag: 0.004, // faint gyro drag: a dead ship eventually stops
    radius: 13,
    startFuel: 100,
    tankMax: 120,
  },
  fuel: {
    thrustPerSecond: 1.5,
    brakePerSecond: 0.85,
    surveyBase: 3.5,
    surveyPerRadius: 0.05,
    blindSurveyMultiplier: 2, // landing on an unscanned world costs double
  },
  survey: {
    scanRange: 200, // a scan may start inside this distance of the centre
    scanSeconds: 2.4,
    landRange: 128, // a survey may start inside this distance
  },
  camera: { lookAhead: 0.3 },
  dataRanks: [
    { min: 220, title: 'Legendary Charter' },
    { min: 165, title: 'Master Surveyor' },
    { min: 115, title: 'Charter Surveyor' },
    { min: 0, title: 'Licensed Pilot' },
  ],
};
