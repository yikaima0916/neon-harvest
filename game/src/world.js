import { ARENA, COLORS, ENEMIES, GOLDEN_ORBIT, HEIGHT, ORBITS, PLAYER, SCORING, STEP, TAU, WAVES, WIDTH, waveBudget } from './config.js';
import { mulberry32 } from './random.js';

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const enemyOrder = ['splitter', 'spinner', 'darter'];
const introductions = { 2: 'darter', 3: 'spinner', 4: 'splitter' };

const emberCalloutLife = 0.57;
const orbitCos = Math.cos(ORBITS.angle);
const orbitSin = Math.sin(ORBITS.angle);
const [orbitRx, orbitRy] = ORBITS.radii[GOLDEN_ORBIT.ring];
const sovereignVolley = [-0.25, 0, 0.25];
const spinnerVolley = [0];

export function createWorld(seed) {
  const world = {
    seed, random: mulberry32(seed), effectsRandom: mulberry32(seed ^ 0xa761cb91),
    time: 0, tick: 0, playTime: 0, orbitTime: 0, score: 0, kills: 0, collected: 0, grazes: 0,
    wave: 0, waveTotal: 0, remaining: 0, spawnClock: 0, banner: 0, bonus: false,
    combo: 1, maxCombo: 1, streak: 0, comboClock: 0, nova: 0, novaBlast: null,
    hitStop: 0, shake: 0, flash: 0, impact: null, orbit: null, gameOver: false, cause: '',
    enemies: [], shots: [], orbs: [], embers: [], particles: [], callouts: [], trail: [], grazeArcs: [], events: [],
    player: { x: WIDTH / 2, y: HEIGHT * 0.57, angle: 0, lives: PLAYER.lives, invulnerable: 0, cooldown: 0, muzzle: 0 },
  };
  beginWave(world, WAVES.firstBanner);
  return world;
}

function emit(world, type, detail = 0) {
  world.events.push({ type, detail });
}

function beginWave(world, banner, bonus = false) {
  world.wave++;
  world.waveTotal = world.remaining = waveBudget(world.wave);
  world.spawnClock = 0;
  world.banner = banner;
  world.bonus = bonus;
  emit(world, 'wave', world.wave);
}

function enemyType(world) {
  if (world.wave === WAVES.sovereignWave && world.remaining === 1) return 'sovereign';
  const index = world.waveTotal - world.remaining;
  if (index === 0 && introductions[world.wave]) return introductions[world.wave];
  const roll = world.random();
  const weights = [world.wave >= 4 ? 0.2 : 0, world.wave >= 3 ? 0.24 : 0, world.wave >= 2 ? 0.3 : 0];
  let threshold = 0;
  for (let i = 0; i < weights.length; i++) {
    threshold += weights[i];
    if (roll < threshold) return enemyOrder[i];
  }
  return 'drifter';
}

function createEnemy(world, type, x, y, arrival = WAVES.arrival) {
  const { hp, radius, color, shield = 0 } = ENEMIES[type];
  return {
    type, x, y, hp, shield, radius, color, arrival, age: 0, angle: 0, hit: 0,
    phase: 'seek', clock: 0.34 + world.random() * 0.65, spin: world.random() < 0.5 ? -1 : 1,
    wobble: world.random() * TAU, dashX: 0, dashY: 0,
  };
}

function spawnEnemy(world) {
  const minDistance = world.wave === 1 ? WAVES.firstSpawnDistance : 205;
  let x, y;
  for (let attempt = 0; attempt < 8; attempt++) {
    const side = Math.floor(world.random() * 4);
    const place = world.random() * 0.84 + 0.08;
    x = side < 2 ? (side === 0 ? ARENA.left + 22 : ARENA.right - 22) : ARENA.left + (ARENA.right - ARENA.left) * place;
    y = side >= 2 ? (side === 2 ? ARENA.top + 21 : ARENA.bottom - 21) : ARENA.top + (ARENA.bottom - ARENA.top) * place;
    if (distance({ x, y }, world.player) > minDistance && world.enemies.every(enemy => distance({ x, y }, enemy) > 34)) break;
  }
  const type = enemyType(world);
  world.enemies.push(createEnemy(world, type, x, y));
  world.remaining--;
  if (type === 'sovereign') emit(world, 'sovereign');
}

function advanceWave(world, dt) {
  if (world.banner > 0) {
    world.banner = Math.max(0, world.banner - dt);
    if (world.banner > 0) return;
  }
  if (world.remaining > 0) {
    const sovereignWave = world.wave === WAVES.sovereignWave;
    const eliteNext = sovereignWave && world.remaining === 1;
    if (eliteNext && world.enemies.length > 0) return;
    world.spawnClock -= dt;
    if (world.spawnClock <= 0) {
      const firstGroup = world.remaining === world.waveTotal;
      const openingGroup = world.wave === 1 ? WAVES.firstGroup : 3 + Math.min(4, world.wave);
      const group = firstGroup ? openingGroup : world.wave >= 3 ? 2 : 1;
      const reserved = sovereignWave && !eliteNext ? 1 : 0;
      for (let i = 0; i < group && world.remaining > reserved; i++) spawnEnemy(world);
      world.spawnClock = world.wave === 1 ? WAVES.firstSpawnInterval :
        Math.max(0.28, (world.wave >= 3 ? 0.77 : 0.55) - world.wave * 0.025);
    }
  } else if (world.enemies.length === 0) {
    const bonus = world.wave % WAVES.bonusInterval === 0 && world.player.lives < PLAYER.maxLives;
    if (bonus) world.player.lives++;
    world.orbs.length = 0;
    beginWave(world, WAVES.breather, bonus);
  }
}

function advanceGoldenOrbit(world) {
  const { first, period, duration, warning } = GOLDEN_ORBIT;
  const elapsed = world.orbitTime - first;
  const phase = elapsed < 0 ? elapsed : elapsed % period;
  const until = phase < 0 ? -phase : period - phase;
  if (phase >= 0 && phase < duration) {
    if (!world.orbit?.active) emit(world, 'surge');
    world.orbit = { active: true, remaining: duration - phase };
  } else if (until <= warning) world.orbit = { active: false, remaining: until };
  else world.orbit = null;
}

function inGoldenOrbit(world, point) {
  if (!world.orbit?.active) return false;
  const dx = point.x - ORBITS.x;
  const dy = point.y - ORBITS.y;
  const x = (dx * orbitCos + dy * orbitSin) / orbitRx;
  const y = (dy * orbitCos - dx * orbitSin) / orbitRy;
  return x * x + y * y <= 1;
}

function updateEnemy(world, enemy, dt) {
  enemy.hit = Math.max(0, enemy.hit - dt);
  if (enemy.arrival > 0) {
    enemy.arrival = Math.max(0, enemy.arrival - dt);
    return;
  }
  const player = world.player;
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const range = Math.hypot(dx, dy) || 1;
  const towardX = dx / range;
  const towardY = dy / range;
  const spec = ENEMIES[enemy.type];
  const scale = Math.min(WAVES.maxSpeedScale, 1 + (world.wave - 1) * WAVES.speedGrowth);
  let vx = towardX * spec.speed;
  let vy = towardY * spec.speed;
  enemy.age += dt;
  enemy.clock -= dt;
  enemy.angle = Math.atan2(dy, dx);

  if (enemy.type === 'darter') {
    if (enemy.clock <= 0) {
      if (enemy.phase === 'seek') {
        enemy.phase = 'warn';
        enemy.clock = 0.56;
      } else if (enemy.phase === 'warn') {
        enemy.phase = 'charge';
        enemy.clock = 0.4;
        enemy.dashX = towardX;
        enemy.dashY = towardY;
      } else {
        enemy.phase = 'seek';
        enemy.clock = 0.72;
      }
    }
    if (enemy.phase === 'warn') vx = vy = 0;
    if (enemy.phase === 'charge') {
      vx = enemy.dashX * spec.burst;
      vy = enemy.dashY * spec.burst;
      enemy.angle = Math.atan2(vy, vx);
    }
  } else if (enemy.type === 'spinner' || enemy.type === 'sovereign') {
    const radial = clamp((range - 178) / 62, -0.9, 1);
    vx = (towardX * radial - towardY * enemy.spin * 0.72) * spec.speed;
    vy = (towardY * radial + towardX * enemy.spin * 0.72) * spec.speed;
    if (enemy.clock <= 0 && range < 420) {
      const speed = spec.orbSpeed * Math.min(1.52, scale);
      const volley = enemy.type === 'sovereign' ? sovereignVolley : spinnerVolley;
      for (const offset of volley) {
        const x = offset ? Math.cos(enemy.angle + offset) : towardX;
        const y = offset ? Math.sin(enemy.angle + offset) : towardY;
        world.orbs.push({ x: enemy.x + x * (enemy.radius + 1), y: enemy.y + y * (enemy.radius + 1),
          vx: x * speed, vy: y * speed, radius: 8, age: 0, near: false });
      }
      enemy.clock = Math.max(0.68, 1.36 - world.wave * 0.035) + world.random() * 0.24;
      emit(world, 'orb');
    }
  } else if (enemy.type === 'drifter') {
    const drift = Math.sin(enemy.age * 3.5 + enemy.wobble) * 29;
    vx -= towardY * drift;
    vy += towardX * drift;
  }
  enemy.x = clamp(enemy.x + vx * scale * dt, ARENA.left, ARENA.right);
  enemy.y = clamp(enemy.y + vy * scale * dt, ARENA.top, ARENA.bottom);
}

function separateEnemies(enemies) {
  for (let i = 0; i < enemies.length; i++) {
    const a = enemies[i];
    if (a.arrival > 0) continue;
    for (let j = i + 1; j < enemies.length; j++) {
      const b = enemies[j];
      if (b.arrival > 0) continue;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const overlap = (a.radius + b.radius) * 0.88;
      const squared = dx * dx + dy * dy;
      if (squared >= overlap * overlap) continue;
      const range = Math.sqrt(squared);
      const push = Math.min(2.6, (overlap - range) * 0.33);
      const offsetX = range ? dx / range * push : push;
      const offsetY = range ? dy / range * push : 0;
      a.x = clamp(a.x + offsetX, ARENA.left, ARENA.right);
      a.y = clamp(a.y + offsetY, ARENA.top, ARENA.bottom);
      b.x = clamp(b.x - offsetX, ARENA.left, ARENA.right);
      b.y = clamp(b.y - offsetY, ARENA.top, ARENA.bottom);
    }
  }
}

function updatePlayer(world, input, dt) {
  const p = world.player;
  p.x = clamp(p.x + input.x * PLAYER.speed * dt, ARENA.left, ARENA.right);
  p.y = clamp(p.y + input.y * PLAYER.speed * dt, ARENA.top, ARENA.bottom);
  p.invulnerable = Math.max(0, p.invulnerable - dt);
  p.cooldown = Math.max(0, p.cooldown - dt);
  const dx = input.aimX - p.x;
  const dy = input.aimY - p.y;
  if (dx || dy) p.angle = Math.atan2(dy, dx);
  const forwardX = Math.cos(p.angle);
  const forwardY = Math.sin(p.angle);
  const exhaust = { x: p.x - forwardX * 12, y: p.y - forwardY * 12, life: 0.39 };
  if (input.x || input.y || world.tick % 3 === 0) world.trail.push(exhaust);

  if (input.fire && p.cooldown === 0) {
    const { shotSpeed, shotRadius, fireInterval } = PLAYER;
    world.shots.push({
      x: p.x + forwardX * 19, y: p.y + forwardY * 19,
      vx: forwardX * shotSpeed, vy: forwardY * shotSpeed, radius: shotRadius,
    });
    p.cooldown = fireInterval;
    p.muzzle = 0.087;
    emit(world, 'laser');
  }
}

function sparkBurst(world, x, y, color, count, minSpeed, maxSpeed) {
  const rng = world.effectsRandom;
  for (let i = 0; i < count; i++) {
    const angle = (i + rng()) / count * TAU;
    const speed = minSpeed + rng() * (maxSpeed - minSpeed);
    const life = 0.22 + rng() * 0.51;
    world.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life, total: life, color, size: 1 + rng() * 2.5 });
  }
}

function callout(world, text, x, y, color, life = 0.77) {
  const glyph = { text, x: clamp(x, 63, WIDTH - 65), y: Math.max(112, y), color, life };
  world.callouts.push(glyph);
  return glyph;
}

function showEmberPoints(world, points) {
  const x = clamp(world.player.x + 22, 63, WIDTH - 65);
  const y = world.player.y + 25;
  const nearby = world.callouts.findLast(glyph => glyph.emberPoints &&
    Math.abs(glyph.x - x) < 100 && Math.abs(Math.max(112, glyph.y) - y) < 26);
  if (nearby) {
    nearby.emberPoints += points;
    nearby.text = '+' + nearby.emberPoints.toLocaleString('en-US');
    nearby.life = emberCalloutLife;
  } else {
    const glyph = callout(world, '+' + points.toLocaleString('en-US'), x, y, COLORS.gold, emberCalloutLife);
    glyph.emberPoints = points;
  }
}

function extendCombo(world, bump) {
  world.streak = Math.min((SCORING.maxCombo - 1) * SCORING.comboPerLevel, world.streak + bump);
  world.combo = 1 + Math.floor(world.streak / SCORING.comboPerLevel);
  world.maxCombo = Math.max(world.maxCombo, world.combo);
  world.comboClock = SCORING.comboSeconds;
}

function destroyEnemy(world, enemy, byNova = false) {
  const spec = ENEMIES[enemy.type];
  const boosted = inGoldenOrbit(world, enemy);
  const points = spec.score * world.combo + (boosted ? GOLDEN_ORBIT.killScore : 0);
  world.score += points;
  if (boosted && !byNova) world.nova = Math.min(SCORING.fullNova, world.nova + GOLDEN_ORBIT.killCharge);
  world.kills++;
  extendCombo(world, 0);
  if (!byNova) callout(world, '+' + points.toLocaleString('en-US'), enemy.x, enemy.y - enemy.radius, boosted ? COLORS.gold : COLORS.paper);
  sparkBurst(world, enemy.x, enemy.y, enemy.color, byNova ? 19 : 24, 50, byNova ? 245 : 210);
  if (enemy.type === 'sovereign') {
    sparkBurst(world, enemy.x, enemy.y, COLORS.gold, 46, 75, 310);
    world.shake = Math.max(world.shake, 7);
    emit(world, 'sovereignDown');
  }

  const firstAngle = world.random() * TAU;
  for (let i = 0; i < spec.drops; i++) {
    const angle = firstAngle + i * TAU / spec.drops;
    const speed = enemy.type === 'sovereign' ? 65 + world.random() * 85 : 33 + world.random() * 45;
    world.embers.push({ x: enemy.x, y: enemy.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: SCORING.emberLife, phase: angle, byNova });
  }
  if (enemy.type === 'splitter' && !byNova) {
    for (const sign of [-1, 1]) {
      const x = clamp(enemy.x + Math.cos(firstAngle) * sign * 12, ARENA.left, ARENA.right);
      const y = clamp(enemy.y + Math.sin(firstAngle) * sign * 12, ARENA.top, ARENA.bottom);
      world.enemies.push(createEnemy(world, 'shard', x, y, 0.27));
    }
  }
}

function segmentHits(x, y, endX, endY, enemy, radius) {
  const dx = endX - x;
  const dy = endY - y;
  const t = clamp(((enemy.x - x) * dx + (enemy.y - y) * dy) / (dx * dx + dy * dy), 0, 1);
  const offsetX = x + dx * t - enemy.x;
  const offsetY = y + dy * t - enemy.y;
  return offsetX * offsetX + offsetY * offsetY <= radius * radius ? t : Infinity;
}

function updateShots(world, dt) {
  const remaining = [];
  for (const shot of world.shots) {
    const x = shot.x + shot.vx * dt;
    const y = shot.y + shot.vy * dt;
    let hitIndex = -1;
    let bestTime = Infinity;
    for (let i = 0; i < world.enemies.length; i++) {
      const enemy = world.enemies[i];
      if (enemy.arrival > 0) continue;
      const t = segmentHits(shot.x, shot.y, x, y, enemy, shot.radius + enemy.radius);
      if (t < bestTime) {
        hitIndex = i;
        bestTime = t;
      }
    }
    if (hitIndex !== -1) {
      const enemy = world.enemies[hitIndex];
      if (enemy.shield > 0) enemy.shield--;
      else enemy.hp--;
      if (enemy.hp === 0) {
        world.enemies.splice(hitIndex, 1);
        destroyEnemy(world, enemy);
        world.hitStop = SCORING.hitStop;
        emit(world, 'kill');
      } else {
        enemy.hit = 0.1;
        const impactX = shot.x + (x - shot.x) * bestTime;
        const impactY = shot.y + (y - shot.y) * bestTime;
        sparkBurst(world, impactX, impactY, enemy.color, 8, 45, 130);
        emit(world, 'armor');
      }
    } else if (x > 7 && x < WIDTH - 7 && y > ARENA.top - 13 && y < ARENA.bottom + 13) {
      shot.x = x;
      shot.y = y;
      remaining.push(shot);
    }
  }
  world.shots = remaining;
}

function harvestEmbers(world, dt) {
  const p = world.player;
  const alive = [];
  let points = 0;
  for (const ember of world.embers) {
    ember.life -= dt;
    if (ember.life <= 0) continue;
    const range = distance(p, ember);
    if (range < SCORING.emberCollect && ember.life < SCORING.emberLife - 0.09) {
      world.collected++;
      const boosted = inGoldenOrbit(world, ember);
      const value = SCORING.emberScore + (boosted ? GOLDEN_ORBIT.emberScore : 0);
      points += value;
      world.score += value;
      extendCombo(world, 1);
      if (!ember.byNova) {
        const charge = SCORING.novaPerEmber + (boosted ? GOLDEN_ORBIT.emberCharge : 0);
        world.nova = Math.min(SCORING.fullNova, world.nova + charge);
      }
      sparkBurst(world, ember.x, ember.y, COLORS.gold, 8, 30, 110);
      continue;
    }
    const attraction = range < SCORING.emberAttract ? 22 : 0;
    ember.vx = ember.vx * (1 - 2.3 * dt) + (p.x - ember.x) * attraction * dt;
    ember.vy = ember.vy * (1 - 2.3 * dt) + (p.y - ember.y) * attraction * dt;
    ember.x = clamp(ember.x + ember.vx * dt, ARENA.left, ARENA.right);
    ember.y = clamp(ember.y + ember.vy * dt, ARENA.top, ARENA.bottom);
    alive.push(ember);
  }
  if (points) {
    showEmberPoints(world, points);
    emit(world, 'pickup', world.combo);
  }
  world.embers = alive;
}

function releaseNova(world) {
  if (world.nova < SCORING.fullNova) {
    emit(world, 'dry');
    return;
  }
  const p = world.player;
  world.nova = 0;
  world.hitStop = 0;
  world.shake = Math.max(world.shake, 12);
  const victims = [];
  const survivors = [];
  for (const enemy of world.enemies) {
    if (enemy.arrival > 0) survivors.push(enemy);
    else if (enemy.type === 'sovereign') {
      enemy.shield = 0;
      enemy.hp = Math.max(1, enemy.hp - 1);
      enemy.hit = 0.1;
      survivors.push(enemy);
    } else victims.push(enemy);
  }
  world.enemies = survivors;
  world.orbs.length = 0;
  world.novaBlast = { x: p.x, y: p.y, life: 0.86, total: 0.86, victims };
  const initialScore = world.score;
  for (const enemy of victims) destroyEnemy(world, enemy, true);
  sparkBurst(world, p.x, p.y, COLORS.cyan, 72, 120, 435);
  sparkBurst(world, p.x, p.y, COLORS.gold, 36, 95, 255);
  callout(world, 'NOVA  +' + (world.score - initialScore).toLocaleString('en-US'),
    clamp(p.x, 132, WIDTH - 132), Math.min(479, p.y + 66), COLORS.cyan, 1.08);
  emit(world, 'nova');
}

function damagePlayer(world, source, cause) {
  const p = world.player;
  if (p.invulnerable > 0 || world.gameOver) return;
  p.lives--;
  p.invulnerable = PLAYER.invulnerable;
  world.flash = 0.68;
  world.shake = 13;
  world.impact = { x: p.x, y: p.y, sourceX: source.x, sourceY: source.y, life: 0.59 };
  world.streak = 0;
  world.combo = 1;
  world.comboClock = 0;
  sparkBurst(world, p.x, p.y, COLORS.red, p.lives === 0 ? 50 : 28, 75, 235);
  callout(world, '−1 LIFE', p.x, p.y - 22, COLORS.red);
  emit(world, 'hit');
  if (p.lives === 0) {
    world.gameOver = true;
    world.cause = cause;
    emit(world, 'over');
  }
}

function resolveHazards(world, dt) {
  const p = world.player;
  const remaining = [];
  for (const orb of world.orbs) {
    orb.age += dt;
    orb.x += orb.vx * dt;
    orb.y += orb.vy * dt;
    const range = distance(p, orb);
    const contact = PLAYER.radius + orb.radius;
    if (range < contact) {
      orb.near = false;
      if (p.invulnerable === 0) {
        damagePlayer(world, orb, 'SPINNER ORB');
        continue;
      }
      orb.spent = true;
    }
    const inArena = orb.age < 7 && orb.x > 8 && orb.x < WIDTH - 8 && orb.y > ARENA.top - 12 && orb.y < ARENA.bottom + 12;
    const inGrazeRange = !orb.spent && range >= contact && range < contact + SCORING.grazeMargin && p.invulnerable === 0;
    if (inGrazeRange) orb.near = true;
    if (orb.near && (!inGrazeRange || !inArena)) {
      orb.near = false;
      orb.spent = true;
      if (p.invulnerable === 0) {
        world.grazes++;
        world.score += SCORING.graze;
        extendCombo(world, 0.65);
        const life = 0.24;
        world.grazeArcs.push({ source: orb, life, total: life });
        callout(world, 'GRAZE +' + SCORING.graze, p.x, p.y - 30, COLORS.cyan);
        emit(world, 'graze');
      }
    }
    if (inArena) remaining.push(orb);
  }
  world.orbs = remaining;
  for (const enemy of world.enemies) {
    if (!enemy.arrival && distance(p, enemy) < PLAYER.radius + enemy.radius) {
      damagePlayer(world, enemy, enemy.type === 'sovereign' ? 'SOVEREIGN SPINNER' : enemy.type.toUpperCase());
    }
  }
}

export function advanceEffects(world, dt = STEP) {
  world.time += dt;
  world.shake = Math.max(0, world.shake - dt * 32);
  world.flash = Math.max(0, world.flash - dt * 2.25);
  world.player.muzzle = Math.max(0, world.player.muzzle - dt);
  if (world.impact) {
    world.impact.life -= dt;
    if (world.impact.life <= 0) world.impact = null;
  }
  if (world.novaBlast) {
    world.novaBlast.life -= dt;
    if (world.novaBlast.life <= 0) world.novaBlast = null;
  }
  for (const part of world.particles) {
    part.life -= dt;
    part.x += part.vx * dt;
    part.y += part.vy * dt;
    part.vx *= 1 - 3 * dt;
    part.vy *= 1 - 3 * dt;
  }
  for (const glyph of world.callouts) {
    glyph.life -= dt;
    glyph.y -= 34 * dt;
  }
  for (const mark of world.trail) mark.life -= dt;
  for (const arc of world.grazeArcs) arc.life -= dt;
  world.particles = world.particles.filter(part => part.life > 0);
  world.callouts = world.callouts.filter(glyph => glyph.life > 0);
  world.trail = world.trail.filter(mark => mark.life > 0);
  world.grazeArcs = world.grazeArcs.filter(arc => arc.life > 0);
}

export function stepWorld(world, input, dt = STEP) {
  world.events.length = 0;
  if (world.gameOver) return;
  advanceEffects(world, dt);
  world.tick++;
  if (input.nova) releaseNova(world);
  if (world.hitStop > 0) {
    world.hitStop = Math.max(0, world.hitStop - dt);
    return;
  }
  world.playTime += dt;
  if (world.banner === 0) {
    world.orbitTime += dt;
    advanceGoldenOrbit(world);
    world.comboClock = Math.max(0, world.comboClock - dt);
    if (world.comboClock === 0) {
      world.combo = 1;
      world.streak = 0;
    }
  }
  advanceWave(world, dt);
  updatePlayer(world, input, dt);
  for (const enemy of world.enemies) updateEnemy(world, enemy, dt);
  separateEnemies(world.enemies);
  updateShots(world, dt);
  harvestEmbers(world, dt);
  resolveHazards(world, dt);
}
