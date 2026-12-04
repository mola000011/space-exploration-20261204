// Screenshot staging. The maker's screenshots are real renders of the
// game in a browser; this module arranges honest mid-run states — real
// worlds from the seed, real survey outcomes, the real log — at a fixed
// seed, so each shot can be retaken until it reads well. Nothing here
// draws or fakes a frame; it only places the ship and turns the pages
// of the log the way play would have.

import { surveyOutcome } from './survey.js';

function surveyForShot(game, site, day) {
  const outcome = surveyOutcome(site);
  site.surveyed = true;
  site.scanned = true;
  game.surveyedCount += 1;
  game.data += outcome.data;
  game.log.add(day, `${site.name}: ${outcome.logText}`);
  return outcome;
}

function planetsByReach(game) {
  const { x, y } = game.world.start;
  return [...game.world.planets].sort(
    (a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y),
  );
}

function placeShip(game, x, y, angle, vx = 0, vy = 0) {
  game.ship.x = x;
  game.ship.y = y;
  game.ship.angle = angle;
  game.ship.vx = vx;
  game.ship.vy = vy;
  game.camera.x = x;
  game.camera.y = y;
}

export function applyShot(game, name) {
  const world = game.world;
  const planets = planetsByReach(game);
  game.mode = 'flight';
  game.frozen = true;

  if (name === 'cover') {
    surveyForShot(game, planets[0], 9);
    surveyForShot(game, planets[1], 17);
    const target = planets[3];
    const bearing = Math.atan2(target.y - planets[1].y, target.x - planets[1].x);
    placeShip(game,
      target.x - Math.cos(bearing) * (target.radius + 330),
      target.y - Math.sin(bearing) * (target.radius + 330),
      bearing, Math.cos(bearing) * 130, Math.sin(bearing) * 130);
    game.nav = target;
    game.ship.fuel = 64;
    game.day = 24;
    game.elapsed = 24 * 5;
    return;
  }

  if (name === 'survey') {
    surveyForShot(game, planets[0], 8);
    surveyForShot(game, planets[1], 19);
    surveyForShot(game, planets[2], 33);
    const ice = planets.find((p) => p.trait === 'ice' && !p.surveyed) ?? planets[4];
    ice.scanned = true;
    placeShip(game, ice.x - ice.radius - 120, ice.y + 40, 0.2);
    game.scan = { site: ice, progress: 0.62 };
    game.message = 'Scan: ice mantle over a brine sea. Fuel ice can be cracked and refined here.';
    game.messageUntil = Number.POSITIVE_INFINITY;
    game.nav = world.derelict;
    game.ship.fuel = 57;
    game.day = 41;
    game.elapsed = 41 * 5;
    return;
  }

  if (name === 'discovery') {
    surveyForShot(game, planets[0], 8);
    surveyForShot(game, planets[1], 19);
    surveyForShot(game, planets[2], 33);
    surveyForShot(game, planets[3], 52);
    surveyForShot(game, world.derelict, 71);
    world.anomaly.revealed = true;
    placeShip(game, world.derelict.x - 150, world.derelict.y + 90, -0.5, 30, -12);
    game.nav = world.anomaly;
    game.bannerText = 'Derelict boarded — its nav core holds the Anomaly’s bearing';
    game.ship.fuel = 41;
    game.day = 73;
    game.elapsed = 73 * 5;
    return;
  }

  if (name === 'end') {
    surveyForShot(game, planets[0], 8);
    surveyForShot(game, planets[1], 19);
    surveyForShot(game, planets[2], 33);
    surveyForShot(game, planets[3], 52);
    surveyForShot(game, world.derelict, 71);
    world.anomaly.revealed = true;
    surveyForShot(game, world.anomaly, 96);
    placeShip(game, world.anomaly.x + 430, world.anomaly.y + 40, -2.6);
    game.ship.fuel = 23;
    game.day = 97;
    game.elapsed = 97 * 5;
    game.mode = 'complete';
  }
}
