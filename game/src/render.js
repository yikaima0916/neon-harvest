import { COLORS, ENEMIES, GOLDEN_ORBIT, HEIGHT, ORBITS, PLAYER, SCORING, TAU, WIDTH } from './config.js';
import { mulberry32 } from './random.js';

const { cyan, gold, paper, muted, red, violet } = COLORS;
const sans = 'system-ui, sans-serif';
const mono = 'ui-monospace, "Courier New", monospace';
const fireKeys = 'LMB / SPACE';
const hexagon = Array.from({ length: 6 }, (_, i) => [Math.cos(i * TAU / 6), Math.sin(i * TAU / 6)]);
const enemyShapes = {
  drifter: [[1, 0], [0, 0.83], [-1, 0], [0, -0.83]],
  darter: [[1.17, 0], [-0.82, 0.87], [-0.61, 0], [-0.82, -0.87]],
  spinner: hexagon,
  sovereign: hexagon,
  splitter: [[0.82, -0.82], [0.82, 0.82], [-0.82, 0.82], [-0.82, -0.82]],
  shard: [[1.1, 0], [-0.8, 0.72], [-0.36, 0], [-0.8, -0.72]],
};

function polygon(ctx, points, scale = 1) {
  ctx.beginPath();
  ctx.moveTo(points[0][0] * scale, points[0][1] * scale);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0] * scale, points[i][1] * scale);
  ctx.closePath();
}

function line(ctx, x, y, toX, toY) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(toX, toY);
  ctx.stroke();
}

function ring(ctx, x, y, radius, start = 0, end = TAU) {
  ctx.beginPath();
  ctx.arc(x, y, radius, start, end);
  ctx.stroke();
}

function disc(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
}

function label(ctx, text, x, y, size, color, options = {}) {
  const { weight = 700, align = 'left', face = mono, tracking = 0 } = options;
  ctx.fillStyle = color;
  ctx.font = weight + ' ' + size + 'px ' + face;
  ctx.textAlign = align;
  ctx.letterSpacing = tracking + 'px';
  ctx.fillText(text, x, y);
  ctx.letterSpacing = '0px';
}

function number(value) {
  return value.toLocaleString('en-US');
}

function bevel(ctx, x, y, width, height, notch, fill, stroke) {
  polygon(ctx, [[x, y], [x + width - notch, y], [x + width, y + notch], [x + width, y + height],
    [x + notch, y + height], [x, y + height - notch]]);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function bloom(ctx, x, y, size, inner, middle) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, size);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(0.49, middle);
  gradient.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - size, y - size, size * 2, size * 2);
}

function createNebula() {
  const layer = document.createElement('canvas');
  layer.width = WIDTH;
  layer.height = HEIGHT;
  const ctx = layer.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  gradient.addColorStop(0, '#100d29');
  gradient.addColorStop(0.53, '#0b1028');
  gradient.addColorStop(1, '#16102e');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const haze = [
    [688, 285, 385, '#1c315c', '#1b20428c'],
    [903, 365, 348, '#422651', '#3520457a'],
    [286, 450, 348, '#291f49', '#31214f80'],
    [140, 210, 280, '#162244', '#16224472'],
    [429, 255, 270, '#1c2952a0', '#20284b50'],
  ];
  for (const mist of haze) bloom(ctx, ...mist);

  // Thin orbital contours suggest an arena suspended inside a much larger structure.
  ctx.save();
  ctx.translate(ORBITS.x, ORBITS.y);
  ctx.rotate(ORBITS.angle);
  for (const [i, [rx, ry]] of ORBITS.radii.entries()) {
    ctx.strokeStyle = i % 4 === 0 ? '#9aabed25' : '#a1b3ea12';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = '#9daee111';
  for (let x = 52; x < WIDTH; x += 52) line(ctx, x, 92, x, 509);
  for (let y = 106; y <= 496; y += 39) line(ctx, 25, y, 935, y);
  return layer;
}

function createStars() {
  const rng = mulberry32(0xd619);
  return Array.from({ length: 147 }, (_, i) => {
    const layer = i % 3;
    return { x: rng() * WIDTH, y: rng() * HEIGHT, light: 0.16 + rng() * 0.51, layer, phase: rng() * TAU };
  });
}

function paintBackdrop(ctx, nebula, stars, world, title) {
  ctx.drawImage(nebula, 0, 0);
  const { player: p, time } = world;
  for (const star of stars) {
    const depth = (star.layer + 1) * 0.047;
    const x = (star.x - (p.x - WIDTH / 2) * depth + WIDTH + time * (star.layer + 1) * 2.3) % WIDTH;
    const y = (star.y - (p.y - HEIGHT / 2) * depth + HEIGHT) % HEIGHT;
    const alpha = star.light * (0.74 + 0.26 * Math.cos(time * 2 + star.phase));
    const size = 0.65 + star.layer * 0.36;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = star.layer === 2 ? '#c7dffc' : '#7c9cd2';
    ctx.fillRect(x, y, size, size);
    if (star.light > 0.57 && star.layer === 2) {
      ctx.fillRect(x - 2, y + 0.45, 5, 0.5);
      ctx.fillRect(x + 0.45, y - 2, 0.5, 5);
    }
  }
  ctx.globalAlpha = 1;
  if (!title) {
    bevel(ctx, 21, 91, 918, 418, 14, '#08132113', '#b4c7ff48');
    ctx.strokeStyle = '#79f2e7b0';
    ctx.lineWidth = 2;
    line(ctx, 21, 114, 21, 91);
    line(ctx, 21, 91, 56, 91);
    line(ctx, 906, 509, 939, 509);
    line(ctx, 939, 509, 939, 486);
    ctx.strokeStyle = '#9db8eb4b';
    ctx.lineWidth = 1;
    for (let x = 94; x < 900; x += 48) {
      line(ctx, x, 91, x, 96);
      line(ctx, x, 504, x, 509);
    }
  }
}

function heart(ctx, x, y, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, 7);
  ctx.bezierCurveTo(-4.6, 3.8, -9, 0.4, -9, -4.2);
  ctx.bezierCurveTo(-9, -8.4, -3.5, -10.2, 0, -5.9);
  ctx.bezierCurveTo(3.5, -10.2, 9, -8.4, 9, -4.2);
  ctx.bezierCurveTo(9, 0.4, 4.6, 3.8, 0, 7);
  ctx.closePath();
  ctx.lineWidth = 1.35;
  ctx.fillStyle = filled ? '#ff607f' : '#202039';
  ctx.strokeStyle = filled ? '#ffb3c6' : '#667298';
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawHud(ctx, world, audioMuted) {
  const { lives } = world.player;
  bevel(ctx, 21, 14, 149, 59, 11, '#101931e8', '#7183a764');
  label(ctx, 'LIVES', 34, 35, 13, muted, { tracking: 2 });
  for (let i = 0; i < PLAYER.maxLives; i++) heart(ctx, 43 + i * 24, 55, i < lives);

  bevel(ctx, 790, 14, 149, 59, 11, '#101931e8', '#7183a764');
  label(ctx, 'WAVE ' + world.wave, 864, 39, 23, paper, { align: 'center', face: sans, weight: 850 });
  const spawned = 1 - world.remaining / world.waveTotal;
  ctx.fillStyle = '#24344f';
  ctx.fillRect(807, 53, 116, 4);
  ctx.fillStyle = '#b09bff';
  ctx.fillRect(807, 53, 116 * spawned, 4);

  label(ctx, 'SCORE', 480, 19, 12, muted, { align: 'center', tracking: 3 });
  label(ctx, number(world.score), 480, 53, 39, paper, { align: 'center', weight: 800, tracking: -1.1 });
  label(ctx, '×' + world.combo, 316, 75, 22, gold, { weight: 900, align: 'right' });
  ctx.fillStyle = '#57412b';
  ctx.fillRect(328, 63, 44, 8);
  ctx.fillStyle = gold;
  ctx.fillRect(328, 63, 44 * world.comboClock / SCORING.comboSeconds, 8);
  const armed = world.nova >= SCORING.fullNova;
  const fired = world.novaBlast?.life > 0.46;
  label(ctx, 'NOVA', 396, 73, 13, cyan, { tracking: 1.2 });
  for (let i = 0; i < 10; i++) {
    const start = 442 + i * 12;
    const fill = Math.max(0, Math.min(1, world.nova / 10 - i));
    ctx.fillStyle = '#273953';
    ctx.fillRect(start, 63, 9, 8);
    ctx.fillStyle = cyan;
    ctx.fillRect(start, 63, fill * 9, 8);
  }
  label(ctx, fired ? 'FIRED' : armed ? 'READY' : Math.floor(world.nova) + '%', 574, 73, 13, fired || armed ? cyan : muted, { tracking: 1 });
  if (armed) label(ctx, 'SHIFT', 641, 73, 11, paper, { tracking: 1 });
  if (world.orbit && lives > 0) {
    const { active, remaining } = world.orbit;
    bevel(ctx, 180, 17, 100, 47, 8, active ? '#392b23ed' : '#161c30f2', active ? '#ffcf6eac' : '#dca96365');
    label(ctx, 'GOLDEN ORBIT', 230, 31, 11, gold, { align: 'center', tracking: 0.55 });
    label(ctx, active ? Math.ceil(remaining) + 's LEFT' : 'IN ' + Math.ceil(remaining) + 's', 230, 46, 12, paper, { align: 'center' });
    label(ctx, '+SCORE · +NOVA', 230, 59, 9, gold, { align: 'center', tracking: 0.35 });
  }

  label(ctx, 'WASD / ARROWS  MOVE', 23, 529, 12, muted);
  label(ctx, fireKeys + '  FIRE', 212, 529, 12, muted);
  label(ctx, 'SHIFT / RMB  NOVA', 399, 529, 12, armed ? cyan : muted);
  label(ctx, 'P  PAUSE     R  RESTART     M  ' + (audioMuted ? 'UNMUTE' : 'MUTE'), 937, 529, 12, muted, { align: 'right' });
}

function drawGoldenOrbit(ctx, world) {
  if (!world.orbit) return;
  const [rx, ry] = ORBITS.radii[GOLDEN_ORBIT.ring];
  const { active } = world.orbit;
  ctx.save();
  ctx.translate(ORBITS.x, ORBITS.y);
  ctx.rotate(ORBITS.angle);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  if (active) {
    ctx.fillStyle = '#ffc45116';
    ctx.fill();
    ctx.strokeStyle = '#ffb85f29';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.strokeStyle = '#ffd179c9';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.lineCap = 'round';
    ctx.shadowColor = gold;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = '#ffe8a8';
    ctx.lineWidth = 2;
    for (const offset of [0, Math.PI]) {
      const angle = world.time * 0.95 + offset;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, angle, angle + 0.65);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = '#ffc773';
    ctx.globalAlpha = 0.36 + 0.18 * Math.sin(world.time * 9);
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 7]);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTrail(ctx, trail) {
  if (trail.length < 2) return;
  ctx.lineCap = 'round';
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    const strength = b.life / 0.39;
    if (Math.hypot(a.x - b.x, a.y - b.y) > 21) continue;
    ctx.strokeStyle = '#40c9ff';
    ctx.globalAlpha = strength * 0.21;
    ctx.lineWidth = 5 + 8 * strength;
    line(ctx, a.x, a.y, b.x, b.y);
    ctx.strokeStyle = '#7bf7ee';
    ctx.globalAlpha = strength * 0.62;
    ctx.lineWidth = 1 + 3.5 * strength;
    line(ctx, a.x, a.y, b.x, b.y);
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
}

function drawShip(ctx, x, y, angle, size, muzzle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ctx.shadowBlur = 15;
  ctx.shadowColor = '#27edff';
  polygon(ctx, [[20, 0], [-13, 12.5], [-8, 4.7], [-16, 0], [-8, -4.7], [-13, -12.5]]);
  ctx.fillStyle = '#153b62';
  ctx.fill();
  ctx.strokeStyle = cyan;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.shadowBlur = 0;
  polygon(ctx, [[16, 0], [-9, 8.5], [-4.6, 2], [-11, 0], [-4.6, -2], [-9, -8.5]]);
  ctx.fillStyle = '#d9fcff';
  ctx.fill();
  polygon(ctx, [[8.7, 0], [-3.4, 3], [-8, 0], [-3.4, -3]]);
  ctx.fillStyle = '#4796bc';
  ctx.fill();
  if (muzzle > 0) {
    ctx.globalAlpha *= Math.min(1, muzzle * 18);
    ctx.shadowBlur = 16;
    ctx.shadowColor = cyan;
    polygon(ctx, [[38, 0], [23, 4], [15, 0], [23, -4]]);
    ctx.fillStyle = '#e8fffb';
    ctx.fill();
  }
  ctx.restore();
}

function drawDarterTelegraph(ctx, enemy, time) {
  const charging = enemy.phase === 'charge';
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  ctx.rotate(enemy.angle);
  ctx.lineCap = 'round';
  if (charging) {
    ctx.strokeStyle = '#ff9e5970';
    ctx.lineWidth = 3.3;
    line(ctx, -14, 0, -47, 0);
  }
  const end = charging ? 78 + 104 * enemy.clock : 102;
  const glow = ctx.createLinearGradient(19, 0, end, 0);
  glow.addColorStop(0, '#ffd0a0ed');
  glow.addColorStop(0.65, '#ffa05fe0');
  glow.addColorStop(1, '#ff994f25');
  ctx.strokeStyle = glow;
  ctx.shadowColor = COLORS.orange;
  ctx.shadowBlur = 8;
  ctx.lineWidth = charging ? 2.3 : 1.75;
  ctx.setLineDash([2, 6]);
  ctx.lineDashOffset = -time * (charging ? 42 : 19);
  line(ctx, 19, 0, end, 0);
  ctx.restore();
}

function drawEnemy(ctx, enemy, time, ghost = 0) {
  const { x, y, radius, type, color } = enemy;
  const shape = enemyShapes[type];
  if (!ghost && enemy.arrival > 0) {
    const amount = Math.max(0, 1 - enemy.arrival / 0.44);
    ctx.save();
    ctx.globalAlpha = 0.33 + 0.54 * amount;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.3;
    ring(ctx, x, y, (type === 'sovereign' ? 36 : 25) - 6 * amount, time * 4, time * 4 + 4.8);
    ctx.translate(x, y);
    ctx.rotate(time * 2);
    polygon(ctx, shape, radius * (0.36 + 0.55 * amount));
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (!ghost && type === 'darter' && enemy.phase !== 'seek') drawDarterTelegraph(ctx, enemy, time);
  if (!ghost && type === 'sovereign') drawSovereignShield(ctx, enemy, time);
  ctx.save();
  ctx.translate(x, y);
  if (type === 'spinner' || type === 'sovereign') ctx.rotate(time * 1.9 * enemy.spin);
  else if (type === 'splitter') ctx.rotate(-0.20 + Math.sin(enemy.age * 2.4) * 0.25);
  else ctx.rotate(enemy.angle);
  ctx.strokeStyle = enemy.hit > 0 ? paper : color;
  ctx.fillStyle = type === 'spinner' || type === 'sovereign' ? '#3b236e' : type === 'darter' ? '#733a23' : type === 'drifter' ? '#672049' : '#66253c';
  ctx.lineWidth = ghost ? 2.7 : 2.05;
  ctx.shadowBlur = ghost ? 5 : 10;
  ctx.shadowColor = color;
  polygon(ctx, shape, radius * (1 + ghost * 0.65));
  if (!ghost) ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = color;
  polygon(ctx, shape, radius * 0.43);
  if (!ghost) ctx.fill();
  if (ENEMIES[type].hp > 1) {
    ctx.fillStyle = '#f7eaff';
    disc(ctx, 0, 0, enemy.hp === 2 ? 2.65 : 1.4);
  }
  ctx.restore();
}

function drawSovereignShield(ctx, enemy, time) {
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#decaff57';
  ring(ctx, enemy.x, enemy.y, 34);
  ctx.lineWidth = 2.7;
  ctx.lineCap = 'round';
  ctx.shadowColor = gold;
  ctx.shadowBlur = 8;
  ctx.strokeStyle = '#ffe198';
  for (let i = 0; i < enemy.shield; i++) {
    const angle = -time * 1.3 + i * TAU / ENEMIES.sovereign.shield;
    ring(ctx, enemy.x, enemy.y, 34, angle, angle + 1.65);
  }
  ctx.shadowBlur = 0;
  const y = enemy.y > 450 ? enemy.y - 43 : enemy.y + 49;
  label(ctx, 'SOVEREIGN SPINNER', Math.max(100, Math.min(WIDTH - 100, enemy.x)), y, 12, enemy.color, { align: 'center', weight: 900 });
  ctx.restore();
}

function drawProjectiles(ctx, world) {
  ctx.lineCap = 'round';
  for (const shot of world.shots) {
    const tailX = shot.x - shot.vx * 0.026;
    const tailY = shot.y - shot.vy * 0.026;
    ctx.strokeStyle = '#40eceb58';
    ctx.lineWidth = 8;
    line(ctx, shot.x, shot.y, tailX, tailY);
    ctx.strokeStyle = '#9dfff2';
    ctx.lineWidth = 3;
    line(ctx, shot.x, shot.y, tailX, tailY);
    ctx.fillStyle = '#f6ffff';
    disc(ctx, shot.x, shot.y, 2.2);
  }
  for (const orb of world.orbs) {
    ctx.strokeStyle = '#8d4cff42';
    ctx.lineWidth = 7;
    line(ctx, orb.x, orb.y, orb.x - orb.vx * 0.124, orb.y - orb.vy * 0.124);
    ctx.fillStyle = '#51328b';
    disc(ctx, orb.x, orb.y, orb.radius + 0.3);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#c3a5ff';
    ring(ctx, orb.x, orb.y, orb.radius - 1);
    ctx.fillStyle = '#efe5ff';
    disc(ctx, orb.x, orb.y, 2.8);
  }
  ctx.lineCap = 'butt';
}

function drawEmbers(ctx, world) {
  for (const ember of world.embers) {
    ctx.save();
    ctx.translate(ember.x, ember.y);
    ctx.globalAlpha = Math.min(1, ember.life / 0.9);
    const glint = 0.76 + 0.24 * Math.sin(world.time * 8 + ember.phase);
    ctx.rotate(ember.phase + world.time * 1.5);
    ctx.fillStyle = '#fdbe474d';
    polygon(ctx, enemyShapes.drifter, 9.8);
    ctx.fill();
    ctx.fillStyle = gold;
    polygon(ctx, enemyShapes.drifter, 5.5 + glint);
    ctx.fill();
    ctx.fillStyle = '#fff3b2';
    polygon(ctx, enemyShapes.drifter, 2.8);
    ctx.fill();
    ctx.restore();
  }
}

function drawHarvestTethers(ctx, world) {
  const { player, time } = world;
  if (player.lives === 0) return;
  ctx.save();
  ctx.lineWidth = 1.15;
  ctx.strokeStyle = gold;
  ctx.fillStyle = '#fff0a6';
  ctx.shadowColor = gold;
  ctx.shadowBlur = 7;
  for (const ember of world.embers) {
    const dx = player.x - ember.x;
    const dy = player.y - ember.y;
    const range = Math.hypot(dx, dy);
    if (range >= SCORING.emberAttract) continue;
    const fade = Math.min(1, ember.life / 0.9);
    const bend = Math.sin(ember.phase + time * 8) * 0.24;
    const cx = ember.x + dx * 0.48 - dy * bend;
    const cy = ember.y + dy * 0.48 + dx * bend;
    ctx.globalAlpha = fade * (0.36 + 0.40 * (1 - range / SCORING.emberAttract));
    ctx.beginPath();
    ctx.moveTo(ember.x, ember.y);
    ctx.quadraticCurveTo(cx, cy, player.x, player.y);
    ctx.stroke();

    const t = (time * 3.4 + ember.phase / TAU) % 1;
    const start = (1 - t) ** 2;
    const middle = 2 * (1 - t) * t;
    ctx.globalAlpha = fade * Math.sin(t * Math.PI);
    disc(ctx, ember.x * start + cx * middle + player.x * t ** 2,
      ember.y * start + cy * middle + player.y * t ** 2, 1.9);
  }
  ctx.restore();
}

function drawParticles(ctx, particles) {
  ctx.lineCap = 'round';
  for (const part of particles) {
    const alpha = part.life / part.total;
    ctx.globalAlpha = Math.min(1, alpha * 1.55);
    ctx.strokeStyle = part.color;
    ctx.lineWidth = Math.max(0.6, part.size * alpha);
    line(ctx, part.x, part.y, part.x - part.vx * 0.035, part.y - part.vy * 0.035);
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
}

function drawNova(ctx, world) {
  const blast = world.novaBlast;
  if (!blast) return;
  const { x, y, life, total, victims } = blast;
  const age = 1 - life / total;
  const radius = 16 + 670 * age;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - age * 1.23);
  bloom(ctx, x, y, Math.max(65, radius * 0.9), '#38dbee60', '#545df52b');
  ctx.strokeStyle = '#5dcbff';
  ctx.lineWidth = 17 * (1 - age) + 2;
  ctx.globalAlpha *= 0.48;
  ring(ctx, x, y, radius);
  ctx.globalAlpha = life / total;
  ctx.strokeStyle = '#bbfff7';
  ctx.shadowBlur = 18;
  ctx.shadowColor = '#39f4ff';
  ctx.lineWidth = 3.4;
  ring(ctx, x, y, radius);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#8d9dff';
  ctx.lineWidth = 1.8;
  ring(ctx, x, y, radius + 13);
  ctx.strokeStyle = cyan;
  ctx.setLineDash([25, 12, 4, 11]);
  ring(ctx, x, y, Math.max(8, radius - 26), age * 2, TAU + age * 2);
  ctx.setLineDash([]);
  if (age < 0.58) {
    ctx.globalAlpha = (1 - age / 0.58) * 0.92;
    for (const victim of victims) {
      drawEnemy(ctx, victim, world.time, age + 0.07);
      ctx.strokeStyle = victim.color;
      ctx.lineWidth = 1;
      const distance = Math.hypot(victim.x - x, victim.y - y) || 1;
      line(ctx, victim.x, victim.y, victim.x + (victim.x - x) * 33 / distance, victim.y + (victim.y - y) * 33 / distance);
    }
  }
  ctx.globalAlpha = Math.max(0, 0.48 - age * 1.2);
  ctx.fillStyle = '#94f8ff';
  ctx.fillRect(0, 83, WIDTH, HEIGHT - 112);
  ctx.restore();
}

function drawImpact(ctx, world) {
  const impact = world.impact;
  if (!impact) return;
  ctx.save();
  const age = 1 - impact.life / 0.59;
  ctx.globalAlpha = 1 - age;
  ctx.strokeStyle = red;
  ctx.lineWidth = 2;
  ring(ctx, impact.x, impact.y, 19 + age * 64);
  ctx.strokeStyle = '#fff0e8';
  ctx.lineWidth = 1;
  ring(ctx, impact.sourceX, impact.sourceY, 18 + age * 18);
  line(ctx, impact.x, impact.y, impact.sourceX, impact.sourceY);
  ctx.restore();
}

function drawGrazeArcs(ctx, world) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const { source, life, total } of world.grazeArcs) {
    const { x, y } = world.player;
    const dx = source.x - x;
    const dy = source.y - y;
    const range = Math.hypot(dx, dy) || 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 1; i <= 5; i++) {
      const t = i / 6;
      const zig = Math.sin(i * 7 + Math.floor(world.time * 48) * 2.7) * 9;
      ctx.lineTo(x + dx * t - dy * zig / range, y + dy * t + dx * zig / range);
    }
    ctx.lineTo(source.x, source.y);
    ctx.globalAlpha = (life / total) ** 0.75;
    ctx.strokeStyle = '#38d6ff8c';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#d1ffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

function drawCallouts(ctx, world) {
  for (const callout of world.callouts) {
    ctx.globalAlpha = Math.min(1, callout.life * 3.5);
    const loud = callout.text.startsWith('NOVA');
    const graze = callout.text.startsWith('GRAZE');
    ctx.shadowColor = '#080b1d';
    ctx.shadowBlur = 5;
    const y = loud ? Math.max(144, callout.y) : Math.max(112, callout.y);
    label(ctx, callout.text, callout.x, y, loud ? 25 : graze ? 18 : 15, callout.color, { align: 'center', weight: 900 });
    ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;
}

function drawCursor(ctx, aim) {
  if (!aim?.hasPointer || aim.x < 0 || aim.x > WIDTH || aim.y < 0 || aim.y > HEIGHT) return;
  ctx.save();
  ctx.translate(aim.x, aim.y);
  ctx.strokeStyle = '#70ffecbf';
  ctx.lineWidth = 1.15;
  ring(ctx, 0, 0, 7.5);
  line(ctx, -12, 0, -5, 0);
  line(ctx, 5, 0, 12, 0);
  line(ctx, 0, -12, 0, -5);
  line(ctx, 0, 5, 0, 12);
  ctx.restore();
}

function drawCombat(ctx, world, aim) {
  const { player: p, time, shake } = world;
  ctx.save();
  ctx.beginPath();
  ctx.rect(22, 92, 916, 416);
  ctx.clip();
  drawGoldenOrbit(ctx, world);
  if (shake > 0) ctx.translate(Math.sin(time * 157) * shake, Math.cos(time * 191) * shake * 0.61);
  drawTrail(ctx, world.trail);
  drawNova(ctx, world);
  drawHarvestTethers(ctx, world);
  drawEmbers(ctx, world);
  for (const enemy of world.enemies) drawEnemy(ctx, enemy, time);
  drawProjectiles(ctx, world);
  drawParticles(ctx, world.particles);
  drawGrazeArcs(ctx, world);
  if (p.lives > 0) {
    ctx.globalAlpha = p.invulnerable > 0 && Math.ceil(p.invulnerable * 8) % 2 === 0 ? 0.2 : 1;
    const angle = aim?.hasPointer && (aim.x !== p.x || aim.y !== p.y) ? Math.atan2(aim.y - p.y, aim.x - p.x) : p.angle;
    drawShip(ctx, p.x, p.y, angle, 1, p.muzzle);
    ctx.globalAlpha = 1;
  }
  drawImpact(ctx, world);
  drawCallouts(ctx, world);
  ctx.restore();
  if (world.flash > 0) {
    ctx.fillStyle = 'rgba(255, 43, 84, ' + world.flash * 0.27 + ')';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.strokeStyle = 'rgba(255, 81, 111, ' + world.flash * 0.91 + ')';
    ctx.lineWidth = 9;
    ctx.strokeRect(4.5, 4.5, WIDTH - 9, HEIGHT - 9);
  }
}

function drawBanner(ctx, world) {
  const opacity = world.banner < 0.25 ? world.banner / 0.25 : 1;
  const hints = {
    1: 'SHOOT · COLLECT EMBERS · CHARGE NOVA',
    2: 'DARTERS LOCK ON BEFORE CHARGING',
    3: 'GRAZE SPINNER ORBS FOR +25',
    4: 'SPLITTERS BREAK INTO FAST SHARDS',
    5: 'SOVEREIGN SPINNER GUARDS THE BONUS',
  };
  ctx.save();
  ctx.globalAlpha = opacity;
  bevel(ctx, 273, 172, 414, 95, 19, '#0b1329ec', '#7cfbee7b');
  ctx.strokeStyle = cyan;
  ctx.lineWidth = 2;
  line(ctx, 274, 173, 319, 173);
  line(ctx, 641, 266, 686, 266);
  label(ctx, 'WAVE ' + world.wave, 480, 219, 37, paper, { align: 'center', face: sans, tracking: 2, weight: 850 });
  label(ctx, world.bonus ? '+1 LIFE RESTORED' : hints[world.wave] ?? 'KEEP THE HARVEST ALIVE', 480, 246, 14,
    world.bonus ? red : cyan, { align: 'center', tracking: 1.1 });
  ctx.restore();
}

function drawHarvestMark(ctx, time) {
  ctx.save();
  ctx.translate(719, 240);
  bloom(ctx, 15, -16, 203, '#295b78', '#1d41617b');
  bloom(ctx, 44, 80, 174, '#533a47', '#492d486a');

  ctx.strokeStyle = '#b6def84e';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) ring(ctx, 0, 0, 93 + i * 24);
  for (let i = 0; i < 60; i++) {
    const angle = i * TAU / 60;
    const radius = 147;
    const size = i % 5 === 0 ? 9 : 4;
    line(ctx, Math.cos(angle) * radius, Math.sin(angle) * radius,
      Math.cos(angle) * (radius + size), Math.sin(angle) * (radius + size));
  }

  ctx.save();
  ctx.rotate(-0.49);
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = ['#7df5d18a', '#63c7dc58', '#c9fbee9c', '#f6c36c93'][i];
    ctx.lineWidth = i === 2 ? 1.6 : 0.85;
    ctx.beginPath();
    ctx.ellipse(0, 0, 185 - i * 17, 57 + i * 11, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();

  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#70f6df';
  ring(ctx, 0, 0, 119, 3.68, 4.58);
  ring(ctx, 0, 0, 119, 0.56, 1.37);
  ctx.strokeStyle = gold;
  ring(ctx, 0, 0, 139, -0.88, -0.16);
  ring(ctx, 0, 0, 139, 1.95, 2.77);

  const rng = mulberry32(741);
  for (let i = 0; i < 43; i++) {
    const angle = rng() * TAU;
    const radius = 62 + rng() * 108;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius * 0.86;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha = 0.36 + rng() * 0.62;
    ctx.fillStyle = i % 4 === 0 ? cyan : gold;
    polygon(ctx, enemyShapes.drifter, 1.8 + rng() * 4.8);
    ctx.fill();
    ctx.restore();
  }

  const route = ctx.createLinearGradient(-158, 86, 38, -23);
  route.addColorStop(0, 'transparent');
  route.addColorStop(0.46, '#29aedd9e');
  route.addColorStop(1, '#b6ffdf');
  ctx.strokeStyle = route;
  ctx.lineCap = 'round';
  for (const shift of [-6, 0, 7]) {
    ctx.lineWidth = shift === 0 ? 3.9 : 1.25;
    ctx.beginPath();
    ctx.moveTo(-153, 84 + shift);
    ctx.bezierCurveTo(-132, 65 + shift, -49, 68 + shift, 22, -26 + shift);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  drawShip(ctx, 30, -34, -0.75 + Math.sin(time * 1.45) * 0.035, 3.35);
  ctx.restore();
}

function drawControlShelf(ctx, audioMuted) {
  bevel(ctx, 35, 449, 890, 66, 13, '#0a1427f0', '#91b2d85a');
  const controls = [
    ['WASD / ARROWS', 'Move'], ['MOUSE', 'Aim'], [fireKeys, 'Fire'],
    ['SHIFT / RMB', 'Nova'], ['P / ESC', 'Pause'], ['R', 'Restart'], ['M', audioMuted ? 'Unmute' : 'Mute'],
  ];
  const columns = [49, 193, 318, 451, 574, 700, 818, 919];
  for (let i = 0; i < controls.length; i++) {
    const x = (columns[i] + columns[i + 1]) / 2;
    if (i) {
      ctx.strokeStyle = '#8fa9d034';
      ctx.lineWidth = 1;
      line(ctx, columns[i], 463, columns[i], 501);
    }
    label(ctx, controls[i][0], x, 476, 13, cyan, { align: 'center', weight: 800 });
    label(ctx, controls[i][1], x, 497, 15, paper, { align: 'center', face: sans });
  }
}

function drawTitle(ctx, world, best, audioMuted) {
  drawHarvestMark(ctx, world.time);
  ctx.strokeStyle = '#80ffe1a0';
  ctx.lineWidth = 2;
  line(ctx, 39, 42, 39, 70);
  label(ctx, 'ARENA SURVIVAL', 56, 62, 17, cyan, { tracking: 3, weight: 750 });
  bevel(ctx, 769, 34, 156, 50, 10, '#0b1528e6', '#859fd473');
  label(ctx, 'BEST SCORE', 847, 54, 11, muted, { align: 'center', tracking: 1.2 });
  label(ctx, number(best), 847, 75, 21, gold, { align: 'center', weight: 850 });

  const titleFill = ctx.createLinearGradient(0, 108, 0, 295);
  titleFill.addColorStop(0, '#f9ffff');
  titleFill.addColorStop(0.43, '#b7eefb');
  titleFill.addColorStop(0.6, '#ffecaa');
  titleFill.addColorStop(1, '#ffb74f');
  ctx.shadowColor = '#47c8d45a';
  ctx.shadowBlur = 20;
  label(ctx, 'NEON', 42, 175, 108, '#e9ffff', { face: sans, weight: 950, tracking: -5.2 });
  ctx.shadowColor = '#ffb84d4d';
  label(ctx, 'HARVEST', 44, 270, 102, titleFill, { face: sans, weight: 950, tracking: -6.2 });
  ctx.shadowBlur = 0;
  label(ctx, 'Shoot for space. Dive for embers.', 53, 311, 23, paper, { face: sans, weight: 650 });
  label(ctx, 'Harvest to build your combo and charge Nova.', 54, 342, 16, '#bccee6', { face: sans, weight: 500 });

  bevel(ctx, 52, 371, 318, 49, 12, '#70f4dc', '#d8fff5');
  ctx.save();
  ctx.translate(79, 396);
  polygon(ctx, [[-5, -7], [7, 0], [-5, 7]]);
  ctx.fillStyle = '#10263c';
  ctx.fill();
  ctx.restore();
  label(ctx, 'PRESS SPACE OR CLICK TO START', 98, 401, 14, '#0b2134', { weight: 900 });
  drawControlShelf(ctx, audioMuted);
}

function drawPause(ctx) {
  ctx.fillStyle = '#070a1ce0';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  bevel(ctx, 287, 192, 386, 154, 19, '#111d34', '#79e9d698');
  label(ctx, 'PAUSED', 480, 253, 43, paper, { align: 'center', face: sans, weight: 900, tracking: 2 });
  label(ctx, 'PRESS P OR ESC TO RESUME', 480, 303, 17, cyan, { align: 'center', tracking: 1.3 });
}

function drawGameOver(ctx, world, record) {
  ctx.fillStyle = '#080a1c65';
  ctx.fillRect(0, 83, WIDTH, 426);
  bevel(ctx, 232, 108, 496, 352, 23, '#0b1229f7', '#c6aaff89');
  ctx.strokeStyle = red;
  ctx.lineWidth = 2.5;
  line(ctx, 233, 109, 298, 109);
  line(ctx, 663, 459, 727, 459);
  label(ctx, 'GAME OVER', 480, 161, 47, paper, { align: 'center', face: sans, weight: 950, tracking: 1.5 });
  label(ctx, 'FINAL HIT · ' + world.cause, 480, 185, 14, '#ff90ac', { align: 'center', tracking: 1.9 });
  label(ctx, 'FINAL SCORE', 480, 229, 13, muted, { align: 'center', tracking: 3 });
  const score = number(world.score);
  const badgeSpace = record ? 108 : 0;
  const scoreSize = Math.min(75, Math.floor((426 - badgeSpace) / score.length / 0.62));
  const scoreX = 480 - badgeSpace / 2;
  label(ctx, score, scoreX, 293, scoreSize, gold, { align: 'center', weight: 850, tracking: -2 });
  if (record) {
    const badgeX = scoreX + ctx.measureText(score).width / 2 + 14;
    bevel(ctx, badgeX, 260, 94, 25, 6, '#382b1d', '#ffce62bb');
    label(ctx, 'NEW BEST!', badgeX + 47, 277, 12, gold, { align: 'center', weight: 900 });
  }
  ctx.strokeStyle = '#ad9ed144';
  ctx.lineWidth = 1;
  line(ctx, 267, 315, 693, 315);
  line(ctx, 409, 328, 409, 378);
  line(ctx, 551, 328, 551, 378);
  const stats = [
    ['WAVE REACHED', number(world.wave)],
    ['MAX COMBO', '×' + world.maxCombo],
    ['EMBERS HARVESTED', number(world.collected)],
  ];
  for (const [i, [name, value]] of stats.entries()) {
    const x = 338 + i * 142;
    label(ctx, name, x, 346, 12, muted, { align: 'center', tracking: 0.55 });
    label(ctx, value, x, 374, 23, paper, { align: 'center', weight: 850 });
  }
  bevel(ctx, 321, 398, 318, 41, 10, '#70f4dc', '#d8fff5');
  label(ctx, 'PRESS R OR CLICK TO RESTART', 480, 424, 15, '#0b2134', { align: 'center', weight: 900 });
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const nebula = createNebula();
  const stars = createStars();

  function resize() {
    const box = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(box.width * dpr));
    const height = Math.max(1, Math.round(box.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
  }

  return function render(world, screen, { best, audioMuted, aim, record = false }) {
    resize();
    ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
    paintBackdrop(ctx, nebula, stars, world, screen === 'title');
    if (screen === 'title') {
      drawTitle(ctx, world, best, audioMuted);
      return;
    }
    drawCombat(ctx, world, screen === 'play' ? aim : null);
    drawHud(ctx, world, audioMuted);
    if (screen === 'paused') drawPause(ctx);
    else if (screen === 'end') drawGameOver(ctx, world, record);
    else if (world.banner > 0) drawBanner(ctx, world);
    if (screen === 'play') drawCursor(ctx, aim);
  };
}
