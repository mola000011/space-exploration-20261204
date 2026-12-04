// VEILWARD — boot, loop and referee. This file owns the run's state and
// the charter's rules (days, fuel, endings); the modules under it own
// the world, the ship, the survey, the sounds and the drawing.

import { CONFIG } from './config.js';
import { generateWorld, nearestSite } from './world.js';
import { createShip, stepShip, speedOf } from './ship.js';
import { createInput } from './input.js';
import { createLogbook } from './logbook.js';
import { scanReport, surveyOutcome, surveyFuelCost } from './survey.js';
import { createRenderer } from './render.js';
import { wakeAudio, playScanPing, playDiscoveryChime, playWarningBuzz } from './sound.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const view = { w: canvas.width, h: canvas.height };
const input = createInput(canvas);
const renderer = createRenderer(canvas);
const logbook = createLogbook(document.getElementById('log'));

const hud = {
  fuelFill: document.getElementById('fuel-fill'),
  fuelNum: document.getElementById('fuel-num'),
  dayNum: document.getElementById('day-num'),
  dataNum: document.getElementById('data-num'),
  objective: document.getElementById('objective'),
  comms: document.getElementById('comms'),
  prompt: document.getElementById('prompt'),
  banner: document.getElementById('banner'),
  overlay: document.getElementById('overlay'),
  ovTitle: document.getElementById('ov-title'),
  ovBody: document.getElementById('ov-body'),
  ovHint: document.getElementById('ov-hint'),
};

const game = {
  mode: 'title',
  world: null,
  ship: null,
  camera: { x: 0, y: 0 },
  log: logbook,
  day: 1,
  elapsed: 0,
  data: 0,
  surveyedCount: 0,
  nav: null,
  scan: null,
  nearby: null,
  particles: [],
  message: '',
  messageUntil: 0,
  bannerText: '',
  bannerUntil: 0,
  frozen: false,
  deadTimer: 0,
  warnBand: 2,
};

function startRun(seed) {
  game.world = generateWorld(seed);
  game.ship = createShip(game.world.start.x, game.world.start.y);
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
  game.day = 1;
  game.elapsed = 0;
  game.data = 0;
  game.surveyedCount = 0;
  game.nav = null;
  game.scan = null;
  game.particles = [];
  game.message = '';
  game.bannerText = '';
  game.deadTimer = 0;
  game.warnBand = 2;
  game.frozen = false;
  logbook.clear();
  logbook.add(1, 'Charter granted. Chart the Marches, and bring back word of the Veil Anomaly.');
}

function setMessage(text, seconds = 7) {
  game.message = text;
  game.messageUntil = performance.now() / 1000 + seconds;
}

function showBanner(text) {
  game.bannerText = text;
  game.bannerUntil = performance.now() / 1000 + 4.2;
}

function rankTitle(data) {
  return CONFIG.dataRanks.find((rank) => data >= rank.min).title;
}

function showOverlay(title, body, hint) {
  hud.ovTitle.textContent = title;
  hud.ovBody.innerHTML = body;
  hud.ovHint.textContent = hint;
  hud.overlay.classList.add('visible');
}

function hideOverlay() {
  hud.overlay.classList.remove('visible');
}

function showTitle() {
  game.mode = 'title';
  showOverlay(
    'VEILWARD',
    `<p>The Charter has hired your cutter <em>Lantern</em> to survey the Veil Marches:
     nine stars, a score of unnamed worlds, and — if the old charts tell true — a folded
     gate of light called the Veil Anomaly.</p>
     <p>Fly with <b>W A S D</b> or the arrow keys. Thrust and brake burn fuel; drifting is free.
     <b>Hold E</b> near a world to scan it, <b>press F</b> to land and survey. Ice worlds refill
     your tanks. Click a world to lay in a course. The charter runs <b>120 days</b>.</p>`,
    'Press ENTER to take the charter',
  );
}

function showEnding(kind) {
  const stats = `<p>Days flown: <b>${game.day}</b> of ${CONFIG.charter.days} &nbsp;·&nbsp;
    Worlds surveyed: <b>${game.surveyedCount}</b> &nbsp;·&nbsp; Data banked: <b>${game.data}</b></p>`;
  if (kind === 'complete') {
    showOverlay('CHARTER COMPLETE',
      `<p>You passed through the Veil and charted the far side. The Marches are a map now,
       and your name is on it.</p>${stats}
       <p>Charter rank: <b>${rankTitle(game.data)}</b></p>`,
      'Press R to fly a new charter');
  } else if (kind === 'stranded') {
    showOverlay('ADRIFT',
      `<p>Tanks dry, drives dead, the Lantern slows to a stop among unsurveyed stars.
       The Marches keep their secrets a while longer.</p>${stats}`,
      'Press R to fly a new charter');
  } else {
    showOverlay('CHARTER LAPSED',
      `<p>Day ${CONFIG.charter.days} closes the charter, with the Anomaly still uncharted.
       The data you banked is the Charter's consolation.</p>${stats}`,
      'Press R to fly a new charter');
  }
}

function doSurvey(site) {
  const outcome = surveyOutcome(site);
  const cost = surveyFuelCost(site, site.scanned) + outcome.extraFuelCost;
  if (game.ship.fuel < cost) {
    setMessage(`Not enough fuel to descend to ${site.name}. Find ice, or a smaller world.`);
    playWarningBuzz();
    return;
  }
  game.ship.fuel -= cost;
  if (outcome.fuelGain > 0) {
    game.ship.fuel = Math.min(CONFIG.ship.tankMax, game.ship.fuel + outcome.fuelGain);
  }
  game.data += outcome.data;
  site.surveyed = true;
  site.scanned = true;
  game.surveyedCount += 1;
  logbook.add(game.day, `${site.name}: ${outcome.logText}`);
  showBanner(outcome.banner);
  playDiscoveryChime();
  if (outcome.revealsAnomaly) {
    game.world.anomaly.revealed = true;
    game.nav = game.world.anomaly;
    setMessage('The Anomaly is on your chart now, far to the north-east. Lay in a course.', 10);
  }
  if (outcome.completesCharter) {
    game.mode = 'complete';
    showEnding('complete');
  }
}

function updateScan(dt) {
  const ship = game.ship;
  if (game.scan) {
    const site = game.scan.site;
    const distance = Math.hypot(site.x - ship.x, site.y - ship.y) - site.radius;
    if (!input.down('KeyE') || distance > CONFIG.survey.scanRange + 70) {
      game.scan = null;
      return;
    }
    game.scan.progress += dt / CONFIG.survey.scanSeconds;
    if (game.scan.progress >= 1) {
      site.scanned = true;
      game.scan = null;
      setMessage(`Scan — ${site.name}: ${scanReport(site)}`, 9);
      playScanPing();
    }
    return;
  }
  if (input.down('KeyE') && game.nearby) {
    const site = game.nearby.site;
    if (!site.scanned && !site.surveyed) game.scan = { site, progress: 0 };
  }
}

function updateFlight(dt, now) {
  const ship = game.ship;
  game.elapsed += dt;
  game.day = Math.min(CONFIG.charter.days + 1, Math.floor(game.elapsed / CONFIG.charter.secondsPerDay) + 1);
  if (game.day > CONFIG.charter.days && game.mode === 'flight') {
    game.mode = 'expired';
    showEnding('expired');
    return;
  }

  stepShip(ship, input, dt);

  const band = ship.fuel <= 10 ? 0 : ship.fuel <= 22 ? 1 : 2;
  if (band < game.warnBand) {
    game.warnBand = band;
    playWarningBuzz();
    setMessage(band === 0 ? 'Fuel critical. Ice or nothing.' : 'Fuel running low — an ice world would save this charter.', 6);
  } else if (band > game.warnBand) {
    game.warnBand = band;
  }

  if (ship.fuel <= 0 && speedOf(ship) < 7) {
    game.deadTimer += dt;
    if (game.deadTimer > 2.5) {
      game.mode = 'stranded';
      showEnding('stranded');
      return;
    }
  } else {
    game.deadTimer = 0;
  }

  game.nearby = nearestSite(game.world, ship.x, ship.y, CONFIG.survey.scanRange);
  updateScan(dt);
  if (input.tapped('KeyF') && game.nearby && !game.nearby.site.surveyed
      && game.nearby.distance <= CONFIG.survey.landRange) {
    doSurvey(game.nearby.site);
  }

  if (ship.thrusting && game.particles.length < 240) {
    for (let i = 0; i < 2; i++) {
      game.particles.push({
        x: ship.x - Math.cos(ship.angle) * 14,
        y: ship.y - Math.sin(ship.angle) * 14,
        vx: -ship.vx * 0.2 - Math.cos(ship.angle) * 60 + (Math.random() - 0.5) * 22,
        vy: -ship.vy * 0.2 - Math.sin(ship.angle) * 60 + (Math.random() - 0.5) * 22,
        life: 0.55, maxLife: 0.55, size: 2.2, colour: '#ffb35e',
      });
    }
  }
  game.particles = game.particles.filter((p) => (p.life -= dt) > 0);
  for (const p of game.particles) { p.x += p.vx * dt; p.y += p.vy * dt; }

  const look = CONFIG.camera.lookAhead;
  const targetX = ship.x + ship.vx * look;
  const targetY = ship.y + ship.vy * look;
  const ease = Math.min(1, dt * 4.5);
  game.camera.x += (targetX - game.camera.x) * ease;
  game.camera.y += (targetY - game.camera.y) * ease;

  if (input.mouse.clicked) {
    const worldX = input.mouse.x + game.camera.x - view.w / 2;
    const worldY = input.mouse.y + game.camera.y - view.h / 2;
    let best = null;
    let bestDistance = 280;
    for (const site of game.world.sites) {
      if (site.kind === 'anomaly' && !site.revealed) continue;
      const distance = Math.hypot(site.x - worldX, site.y - worldY);
      if (distance < bestDistance) { best = site; bestDistance = distance; }
    }
    game.nav = best;
  }
  void now;
}

function promptText() {
  if (game.mode !== 'flight') return '';
  if (game.scan) return `Scanning ${game.scan.site.name}… hold position`;
  const near = game.nearby;
  if (!near) return '';
  const site = near.site;
  if (site.surveyed) return '';
  if (!site.scanned) {
    return near.distance <= CONFIG.survey.landRange
      ? `Hold E — scan ${site.name} · or F to survey blind (double fuel, unknown risk)`
      : `Hold E — scan ${site.name}`;
  }
  if (near.distance <= CONFIG.survey.landRange) {
    return `Press F — survey ${site.name} (${surveyFuelCost(site, true).toFixed(0)} fuel)`;
  }
  return `${site.name} scanned — close to ${CONFIG.survey.landRange} km to survey`;
}

const hudCache = { fuel: '', day: '', data: '', objective: '', prompt: '', comms: '', banner: '' };
function refreshHud(now) {
  const ship = game.ship;
  const fuelPct = Math.max(0, Math.round((ship.fuel / CONFIG.ship.tankMax) * 100));
  hud.fuelFill.style.width = `${fuelPct}%`;
  hud.fuelFill.style.background = ship.fuel <= 10 ? '#ff6a5e' : ship.fuel <= 22 ? '#ffb35e' : '#57e6c9';
  const fuelText = `${Math.ceil(ship.fuel)}`;
  if (hudCache.fuel !== fuelText) { hud.fuelNum.textContent = fuelText; hudCache.fuel = fuelText; }
  const dayText = `DAY ${game.day} / ${CONFIG.charter.days}`;
  if (hudCache.day !== dayText) { hud.dayNum.textContent = dayText; hudCache.day = dayText; }
  const dataText = `DATA ${game.data}`;
  if (hudCache.data !== dataText) { hud.dataNum.textContent = dataText; hudCache.data = dataText; }
  const objective = game.world.anomaly.revealed
    ? 'Objective: reach and survey the Veil Anomaly'
    : 'Objective: survey the Marches — board the Cold Derelict for a lead on the Anomaly';
  if (hudCache.objective !== objective) { hud.objective.textContent = objective; hudCache.objective = objective; }
  const prompt = promptText();
  if (hudCache.prompt !== prompt) { hud.prompt.textContent = prompt; hudCache.prompt = prompt; }
  const comms = now < game.messageUntil ? game.message : '';
  if (hudCache.comms !== comms) { hud.comms.textContent = comms; hudCache.comms = comms; }
  const banner = (game.frozen && game.bannerText) || now < game.bannerUntil ? game.bannerText : '';
  if (hudCache.banner !== banner) {
    hud.banner.textContent = banner;
    hud.banner.classList.toggle('visible', Boolean(banner));
    hudCache.banner = banner;
  }
}

let lastStamp = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.033, (nowMs - lastStamp) / 1000);
  lastStamp = nowMs;

  if (game.mode === 'title') {
    if (input.tapped('Enter')) {
      wakeAudio();
      hideOverlay();
      game.mode = 'flight';
    }
  } else if (game.mode === 'flight') {
    if (!game.frozen) updateFlight(dt, now);
    else game.nearby = nearestSite(game.world, game.ship.x, game.ship.y, CONFIG.survey.scanRange);
  } else if (input.tapped('KeyR')) {
    hideOverlay();
    startRun(Math.floor(Math.random() * 1_000_000) + 1);
    game.mode = 'flight';
  }

  renderer.draw(game, view, now);
  refreshHud(now);
  input.endFrame();
  requestAnimationFrame(frame);
}

// Boot: a staged shot when the page is opened for one, a fresh charter
// behind the title screen otherwise.
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed'));
startRun(Number.isFinite(seedParam) && seedParam > 0 ? seedParam : Math.floor(Math.random() * 1_000_000) + 1);
if (shotName) {
  applyShot(game, shotName);
  hideOverlay();
  if (game.mode === 'complete') showEnding('complete');
} else {
  showTitle();
}
window.__veilward = game;
requestAnimationFrame(frame);
