import { ARENA, ENEMIES, PLAYER, SCORING, STEP, TAU } from './config.js';
import { advanceEffects, createWorld, stepWorld } from './world.js';

const directions = [{ x: 0, y: 0 }, ...Array.from({ length: 16 }, (_, i) => {
  const angle = i * TAU / 16;
  return { x: Math.cos(angle), y: Math.sin(angle) };
})];

function chooseTarget(world) {
  let target = null;
  let bestRange = Infinity;
  for (const enemy of world.enemies) {
    if (enemy.arrival > 0.08) continue;
    const range = Math.hypot(enemy.x - world.player.x, enemy.y - world.player.y);
    if (range < bestRange) {
      target = enemy;
      bestRange = range;
    }
  }
  return target;
}

function routeValue(world, direction, horizon, reckless) {
  const p = world.player;
  const x = p.x + direction.x * PLAYER.speed * horizon;
  const y = p.y + direction.y * PLAYER.speed * horizon;
  const wall = Math.min(x - ARENA.left, ARENA.right - x, y - ARENA.top, ARENA.bottom - y);
  let value = Math.min(wall, 58) * 0.32 - Math.max(0, 16 - wall) * 2.25;
  const targetX = 480 + Math.sin(world.time * 0.73) * 230;
  const targetY = 302 + Math.cos(world.time * 0.91) * 110;
  value -= Math.hypot(x - targetX, y - targetY) * 0.075;
  let bestEmber = 0;
  for (const ember of world.embers) {
    if (ember.life <= horizon) continue;
    const range = Math.hypot(x - ember.x, y - ember.y);
    bestEmber = Math.max(bestEmber, (reckless ? 2.4 : 1) * Math.max(0, 120 - range) * 0.88);
  }
  value += bestEmber;
  for (const enemy of world.enemies) {
    if (enemy.arrival > horizon) continue;
    const vx = enemy.type === 'darter' && enemy.phase === 'charge' ? enemy.dashX * ENEMIES.darter.burst : (p.x - enemy.x) * 0.32;
    const vy = enemy.type === 'darter' && enemy.phase === 'charge' ? enemy.dashY * ENEMIES.darter.burst : (p.y - enemy.y) * 0.32;
    const range = Math.hypot(x - enemy.x - vx * horizon, y - enemy.y - vy * horizon);
    value -= Math.max(0, (reckless ? 51 : 106) + enemy.radius - range) * (reckless ? 0.43 : 1.65);
  }
  for (const orb of world.orbs) {
    const range = Math.hypot(x - orb.x - orb.vx * horizon, y - orb.y - orb.vy * horizon);
    value -= Math.max(0, (reckless ? 26 : 64) - range) * (reckless ? 0.7 : 2.5);
  }
  return value;
}

export function pilot(world, mode) {
  const reckless = mode === 'end' && world.wave >= 3;
  let direction = directions[0];
  let bestValue = -Infinity;
  for (const candidate of directions) {
    const value = routeValue(world, candidate, reckless ? 0.056 : 0.25, reckless);
    if (value > bestValue) {
      direction = candidate;
      bestValue = value;
    }
  }
  const p = world.player;
  const enemy = chooseTarget(world);
  const nearby = world.enemies.filter(target => Math.hypot(target.x - p.x, target.y - p.y) < 360).length;
  const novaWindow = world.wave >= 4 && (nearby >= 8 || (world.tick > 2420 && nearby >= 4));
  return {
    ...direction,
    aimX: enemy?.x ?? p.x + 80,
    aimY: enemy?.y ?? p.y,
    fire: Boolean(enemy) && (!reckless || world.tick % 38 < 14),
    nova: world.nova >= SCORING.fullNova && (mode === 'nova' ? novaWindow : mode === 'play' && world.wave >= 4 && nearby >= 11),
  };
}

const sceneSteps = { play: 2113, nova: 5400, end: 5400 };
const novaAfterglowSteps = 13;

function replayBest(seed) {
  const run = createWorld(seed);
  for (let step = 0; step < sceneSteps.end * 2 && !run.gameOver; step++) {
    stepWorld(run, pilot(run, step < sceneSteps.end ? 'play' : 'end'));
  }
  return run.gameOver ? run.score : 0;
}

export function stageShot(name, seed) {
  const world = createWorld(seed);
  if (name === 'start') return { world, screen: 'title', best: replayBest(seed) };
  let novaAfterglow = 0;
  let input;
  for (let step = 0; step < sceneSteps[name]; step++) {
    input = pilot(world, name);
    stepWorld(world, input);
    if (world.gameOver) break;
    if (name === 'nova' && world.novaBlast && novaAfterglow++ === novaAfterglowSteps) break;
  }
  if (name === 'end' && world.gameOver) {
    for (let i = 0; i < 10; i++) advanceEffects(world, STEP);
  }
  const aim = name === 'play' ? { x: input.aimX, y: input.aimY, hasPointer: true } : undefined;
  return { world, screen: world.gameOver ? 'end' : 'play', aim };
}

export function isShot(name) {
  return name === 'start' || Object.hasOwn(sceneSteps, name);
}
