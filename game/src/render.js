// Everything the canvas shows: the chart of the Marches and all that
// sails it. The page's panels (fuel, days, log) are DOM; this file owns
// only the space itself — stars, worlds, the cutter, and the light of
// what has been found.

import { makeRng } from './random.js';
import { speedOf } from './ship.js';

const TRAIT_TAGS = {
  ice: 'ICE MANTLE',
  ruins: 'RUINS',
  garden: 'GARDEN WORLD',
  crystal: 'CRYSTAL FORESTS',
  ocean: 'WORLD-OCEAN',
  storm: 'SUPERSTORM',
  barren: 'BARREN',
  derelict: 'DERELICT',
  anomaly: 'THE VEIL ANOMALY',
};

const FACE_BASE = {
  frozen: ['#dceef7', '#7fb2cc'],
  verdant: ['#9fd98a', '#2e7d5b'],
  ocean: ['#7fc4e8', '#144a7a'],
  cracked: ['#d8c49a', '#7a6248'],
  banded: ['#e8cfa0', '#9a6a8a'],
  ember: ['#c96a4a', '#571f16'],
  ringed: ['#e6d7b8', '#8a7a5c'],
};

function buildNebula() {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 460;
  const ctx = canvas.getContext('2d');
  const rng = makeRng(90210);
  const hues = ['58, 48, 120', '30, 90, 110', '96, 44, 96', '20, 60, 90', '110, 62, 30'];
  for (let i = 0; i < 30; i++) {
    const x = rng.range(0, canvas.width);
    const y = rng.range(0, canvas.height);
    const r = rng.range(60, 190);
    const colour = hues[i % hues.length];
    // Each cloud is painted at all nine wrap offsets, so the canvas tiles
    // seamlessly when the backdrop repeats it across the chart.
    for (const ox of [-canvas.width, 0, canvas.width]) {
      for (const oy of [-canvas.height, 0, canvas.height]) {
        const grad = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        grad.addColorStop(0, `rgba(${colour}, 0.16)`);
        grad.addColorStop(1, `rgba(${colour}, 0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
    }
  }
  return canvas;
}

function buildStarLayers() {
  const rng = makeRng(4242);
  return [0.35, 0.55, 0.8].map((parallax, layer) => {
    const points = [];
    const count = 150 - layer * 30;
    for (let i = 0; i < count; i++) {
      points.push({
        x: rng.range(0, 1320),
        y: rng.range(0, 840),
        r: rng.range(0.6, 1.9 - layer * 0.3),
        tw: rng.range(0, Math.PI * 2),
      });
    }
    return { parallax, points };
  });
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const nebula = buildNebula();
  const starLayers = buildStarLayers();

  const mod = (value, size) => ((value % size) + size) % size;

  function drawBackdrop(cam, view, time) {
    ctx.fillStyle = '#04060f';
    ctx.fillRect(0, 0, view.w, view.h);
    // The nebula canvas wraps seamlessly, and it is tiled at exactly the
    // size it is drawn — a tile step smaller than the drawn size would
    // double-paint the overlap and band the sky.
    const tileW = view.w + 40;
    const tileH = view.h + 40;
    const nx = mod(-cam.x * 0.18, tileW);
    const ny = mod(-cam.y * 0.18, tileH);
    ctx.globalAlpha = 0.9;
    for (const ox of [-tileW, 0, tileW]) {
      for (const oy of [-tileH, 0, tileH]) {
        ctx.drawImage(nebula, nx + ox - 20, ny + oy - 20, tileW, tileH);
      }
    }
    ctx.globalAlpha = 1;
    for (const layer of starLayers) {
      for (const star of layer.points) {
        const x = mod(star.x - cam.x * layer.parallax, view.w + 40) - 20;
        const y = mod(star.y - cam.y * layer.parallax, view.h + 40) - 20;
        const flicker = 0.65 + 0.35 * Math.sin(time * 1.7 + star.tw);
        ctx.globalAlpha = flicker;
        ctx.fillStyle = '#dfe9ff';
        ctx.beginPath();
        ctx.arc(x, y, star.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawStar(star, toScreen) {
    const { x, y } = toScreen(star.x, star.y);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 90);
    glow.addColorStop(0, 'rgba(255, 226, 160, 0.5)');
    glow.addColorStop(0.25, 'rgba(255, 200, 110, 0.16)');
    glow.addColorStop(1, 'rgba(255, 200, 110, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 90, y - 90, 180, 180);
    ctx.fillStyle = '#ffe9b8';
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 240, 205, 0.85)';
    ctx.font = '600 12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(star.name.toUpperCase(), x, y - 18);
  }

  function drawPlanet(planet, toScreen, time) {
    const { x, y } = toScreen(planet.x, planet.y);
    const r = planet.radius;
    const rng = makeRng(planet.detailSeed);
    const [light, dark] = FACE_BASE[planet.face] ?? FACE_BASE.banded;

    if (planet.ring) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.32);
      ctx.strokeStyle = 'rgba(230, 220, 190, 0.4)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.75, r * 0.5, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const body = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.15, x, y, r * 1.05);
    body.addColorStop(0, light);
    body.addColorStop(1, dark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    if (planet.face === 'banded' || planet.face === 'ringed') {
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = `rgba(60, 30, 60, ${0.05 + rng.next() * 0.07})`;
        const bandY = y - r + (i + rng.next() * 0.5) * (r / 2.4);
        ctx.fillRect(x - r, bandY, r * 2, r * rng.range(0.14, 0.3));
      }
    } else if (planet.face === 'cracked' || planet.face === 'ember') {
      for (let i = 0; i < 7; i++) {
        const cx = x + rng.range(-r * 0.7, r * 0.7);
        const cy = y + rng.range(-r * 0.7, r * 0.7);
        const cr = rng.range(2.5, r * 0.24);
        ctx.fillStyle = planet.face === 'ember' ? 'rgba(255, 120, 50, 0.5)' : 'rgba(40, 26, 18, 0.28)';
        ctx.beginPath();
        ctx.arc(cx, cy, cr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      for (let i = 0; i < 9; i++) {
        const cx = x + rng.range(-r * 0.75, r * 0.75);
        const cy = y + rng.range(-r * 0.75, r * 0.75);
        const cr = rng.range(3, r * 0.34);
        ctx.fillStyle = `rgba(255, 255, 255, ${rng.range(0.04, 0.13)})`;
        ctx.beginPath();
        ctx.arc(cx, cy, cr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const shade = ctx.createRadialGradient(x + r * 0.55, y + r * 0.4, r * 0.3, x, y, r * 1.25);
    shade.addColorStop(0, 'rgba(2, 4, 12, 0)');
    shade.addColorStop(1, 'rgba(2, 4, 12, 0.5)');
    ctx.fillStyle = shade;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();

    ctx.strokeStyle = 'rgba(170, 220, 255, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, y, r, Math.PI * 0.7, Math.PI * 1.55);
    ctx.stroke();

    if (planet.ring) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.32);
      ctx.strokeStyle = 'rgba(230, 220, 190, 0.55)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.75, r * 0.5, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    drawSiteLabel(planet, x, y + r + 16);
    if (planet.surveyed) drawSurveyedMark(x + r * 0.72, y - r * 0.72);
  }

  function drawSurveyedMark(x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#57e6c9';
    ctx.fillRect(-4.5, -4.5, 9, 9);
    ctx.restore();
  }

  function drawSiteLabel(site, x, y) {
    ctx.textAlign = 'center';
    ctx.font = '600 13px ui-monospace, monospace';
    ctx.fillStyle = site.surveyed ? '#57e6c9' : '#e8eefc';
    ctx.fillText(site.name, x, y);
    ctx.font = '10px ui-monospace, monospace';
    if (site.surveyed) {
      ctx.fillStyle = 'rgba(87, 230, 201, 0.8)';
      ctx.fillText('SURVEYED', x, y + 13);
    } else if (site.scanned) {
      ctx.fillStyle = 'rgba(255, 205, 110, 0.9)';
      ctx.fillText(TRAIT_TAGS[site.trait] ?? 'SCANNED', x, y + 13);
    } else {
      ctx.fillStyle = 'rgba(200, 212, 240, 0.55)';
      ctx.fillText('UNSCANNED', x, y + 13);
    }
  }

  function drawDerelict(site, toScreen, time) {
    const { x, y } = toScreen(site.x, site.y);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.7 + Math.sin(time * 0.11) * 0.05);
    ctx.fillStyle = '#5a6474';
    ctx.beginPath();
    ctx.moveTo(-34, -7);
    ctx.lineTo(16, -11);
    ctx.lineTo(30, -2);
    ctx.lineTo(12, 6);
    ctx.lineTo(-22, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#454e5e';
    ctx.fillRect(-6, -20, 9, 12);
    ctx.fillRect(-30, 8, 26, 5);
    ctx.strokeStyle = 'rgba(200, 210, 230, 0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-6, -20, 9, 12);
    if (Math.sin(time * 2.2) > 0.55) {
      ctx.fillStyle = '#ff6a5e';
      ctx.beginPath();
      ctx.arc(24, -4, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    drawSiteLabel(site, x, y + 34);
    if (site.surveyed) drawSurveyedMark(x + 26, y - 22);
  }

  function drawAnomaly(site, toScreen, time) {
    const { x, y } = toScreen(site.x, site.y);
    const pulse = 1 + Math.sin(time * 1.4) * 0.06;
    for (let ring = 0; ring < 3; ring++) {
      ctx.strokeStyle = `rgba(${150 + ring * 30}, 120, 255, ${0.5 - ring * 0.13})`;
      ctx.lineWidth = 3 - ring * 0.7;
      ctx.beginPath();
      ctx.arc(x, y, (site.radius + ring * 13) * pulse, time * (0.25 + ring * 0.12), time * (0.25 + ring * 0.12) + Math.PI * 1.45);
      ctx.stroke();
    }
    const core = ctx.createRadialGradient(x, y, 0, x, y, site.radius);
    core.addColorStop(0, 'rgba(240, 235, 255, 0.95)');
    core.addColorStop(0.4, 'rgba(170, 130, 255, 0.55)');
    core.addColorStop(1, 'rgba(120, 80, 220, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(x, y, site.radius, 0, Math.PI * 2);
    ctx.fill();
    drawSiteLabel(site, x, y + site.radius + 26);
    if (site.surveyed) drawSurveyedMark(x + 40, y - 40);
  }

  function drawShip(ship, toScreen, time) {
    const { x, y } = toScreen(ship.x, ship.y);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flicker = 15 + Math.sin(time * 41) * 4 + Math.random() * 3;
      const flame = ctx.createLinearGradient(-10, 0, -10 - flicker, 0);
      flame.addColorStop(0, 'rgba(255, 220, 150, 0.95)');
      flame.addColorStop(0.5, 'rgba(255, 140, 60, 0.75)');
      flame.addColorStop(1, 'rgba(255, 80, 40, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-10, -4.5);
      ctx.lineTo(-10 - flicker, 0);
      ctx.lineTo(-10, 4.5);
      ctx.closePath();
      ctx.fill();
    }
    const hull = ctx.createLinearGradient(0, -10, 0, 10);
    hull.addColorStop(0, '#dfe9f5');
    hull.addColorStop(0.5, '#8fa8c4');
    hull.addColorStop(1, '#54687f');
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(17, 0);
    ctx.lineTo(-4, -4.5);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-9, -2.5);
    ctx.lineTo(-9, 2.5);
    ctx.lineTo(-12, 11);
    ctx.lineTo(-4, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 242, 255, 0.8)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#7fe7ff';
    ctx.beginPath();
    ctx.arc(5, 0, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Velocity whisker: where the drift is carrying her.
    const speed = speedOf(ship);
    if (speed > 24) {
      const vx = (ship.vx / speed) * 34;
      const vy = (ship.vy / speed) * 34;
      ctx.strokeStyle = 'rgba(127, 231, 255, 0.4)';
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + vx, y + vy);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawNavLine(game, toScreen, view, time) {
    if (!game.nav) return;
    const from = toScreen(game.ship.x, game.ship.y);
    const to = toScreen(game.nav.x, game.nav.y);
    const distance = Math.round(Math.hypot(game.nav.x - game.ship.x, game.nav.y - game.ship.y));
    const onScreen = to.x > -60 && to.x < view.w + 60 && to.y > -60 && to.y < view.h + 60;
    ctx.strokeStyle = 'rgba(255, 190, 92, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -time * 22;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    if (onScreen) {
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255, 205, 110, 0.95)';
      ctx.font = '600 12px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${distance} km`, (from.x + to.x) / 2, (from.y + to.y) / 2 - 8);
    } else {
      const angle = Math.atan2(to.y - from.y, to.x - from.x);
      const edgeX = Math.min(view.w - 34, Math.max(34, from.x + Math.cos(angle) * 9999));
      const edgeY = Math.min(view.h - 34, Math.max(34, from.y + Math.sin(angle) * 9999));
      // Walk the ray to the nearer screen edge for the arrow's post.
      let t = Infinity;
      if (Math.cos(angle) > 0) t = Math.min(t, (view.w - 40 - from.x) / Math.cos(angle));
      if (Math.cos(angle) < 0) t = Math.min(t, (40 - from.x) / Math.cos(angle));
      if (Math.sin(angle) > 0) t = Math.min(t, (view.h - 40 - from.y) / Math.sin(angle));
      if (Math.sin(angle) < 0) t = Math.min(t, (40 - from.y) / Math.sin(angle));
      const ax = from.x + Math.cos(angle) * Math.max(0, t);
      const ay = from.y + Math.sin(angle) * Math.max(0, t);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(angle);
      ctx.fillStyle = '#ffbe5c';
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(-7, -8);
      ctx.lineTo(-7, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(255, 205, 110, 0.95)';
      ctx.font = '600 12px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${distance} km`, ax, ay - 16);
      void edgeX; void edgeY;
    }
  }

  function drawScan(game, toScreen, time) {
    if (game.scan) {
      const { x, y } = toScreen(game.scan.site.x, game.scan.site.y);
      const r = game.scan.site.radius;
      ctx.strokeStyle = 'rgba(87, 230, 201, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(x, y, r + 8, -Math.PI / 2, -Math.PI / 2 + game.scan.progress * Math.PI * 2);
      ctx.stroke();
      const wave = ((time * 46) % 60);
      ctx.strokeStyle = `rgba(87, 230, 201, ${0.5 * (1 - wave / 60)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, r + wave, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (game.nearby && !game.scan) {
      const { x, y } = toScreen(game.nearby.site.x, game.nearby.site.y);
      ctx.strokeStyle = `rgba(232, 238, 252, ${0.22 + 0.1 * Math.sin(time * 3)})`;
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x, y, game.nearby.site.radius + 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawParticles(game, toScreen) {
    for (const p of game.particles) {
      const { x, y } = toScreen(p.x, p.y);
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.75;
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  return {
    draw(game, view, time) {
      const cam = game.camera;
      const toScreen = (wx, wy) => ({ x: wx - cam.x + view.w / 2, y: wy - cam.y + view.h / 2 });
      drawBackdrop(cam, view, time);
      // The chart's edge: the edge of the chartered Marches.
      const corner = toScreen(0, 0);
      const far = toScreen(6400, 4400);
      ctx.strokeStyle = 'rgba(120, 150, 210, 0.16)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(corner.x, corner.y, far.x - corner.x, far.y - corner.y);
      for (const star of game.world.stars) drawStar(star, toScreen);
      for (const planet of game.world.planets) drawPlanet(planet, toScreen, time);
      drawDerelict(game.world.derelict, toScreen, time);
      if (game.world.anomaly.revealed) drawAnomaly(game.world.anomaly, toScreen, time);
      drawNavLine(game, toScreen, view, time);
      drawScan(game, toScreen, time);
      drawParticles(game, toScreen);
      drawShip(game.ship, toScreen, time);
    },
  };
}
