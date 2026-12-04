// The survey cutter Lantern: a nose, a drive, and a tank. Flight is
// Newtonian — thrust adds velocity, nothing takes it away but the brake —
// so a route is a fuel decision, not a steering one.

import { CONFIG } from './config.js';

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    fuel: CONFIG.ship.startFuel,
    thrusting: false,
    braking: false,
  };
}

export function speedOf(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

export function stepShip(ship, input, dt) {
  const tuning = CONFIG.ship;
  if (input.down('KeyA') || input.down('ArrowLeft')) ship.angle -= tuning.turnRate * dt;
  if (input.down('KeyD') || input.down('ArrowRight')) ship.angle += tuning.turnRate * dt;

  ship.thrusting = false;
  ship.braking = false;

  if ((input.down('KeyW') || input.down('ArrowUp')) && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * tuning.thrust * dt;
    ship.vy += Math.sin(ship.angle) * tuning.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - CONFIG.fuel.thrustPerSecond * dt);
    ship.thrusting = true;
  }
  if (input.down('KeyS') || input.down('ArrowDown')) {
    if (ship.fuel > 0) {
      const shed = Math.max(0, 1 - tuning.brakeRate * dt);
      ship.vx *= shed;
      ship.vy *= shed;
      ship.fuel = Math.max(0, ship.fuel - CONFIG.fuel.brakePerSecond * dt);
      ship.braking = true;
    }
  }

  const drag = Math.max(0, 1 - tuning.driftDrag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  const { width, height } = CONFIG.world;
  if (ship.x < 30) { ship.x = 30; ship.vx = Math.max(0, ship.vx); }
  if (ship.y < 30) { ship.y = 30; ship.vy = Math.max(0, ship.vy); }
  if (ship.x > width - 30) { ship.x = width - 30; ship.vx = Math.min(0, ship.vx); }
  if (ship.y > height - 30) { ship.y = height - 30; ship.vy = Math.min(0, ship.vy); }
}
