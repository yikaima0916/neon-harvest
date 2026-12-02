import { STEP } from './config.js';
import { createAudio } from './audio.js';
import { bindInput } from './input.js';
import { createRenderer } from './render.js';
import { isShot, stageShot } from './shots.js';
import { advanceEffects, createWorld, stepWorld } from './world.js';

const canvas = document.getElementById('arena');
const render = createRenderer(canvas);
const query = new URLSearchParams(location.search);
const seedValue = query.get('seed');
const seed = seedValue?.trim() && Number.isFinite(Number(seedValue)) ? Number(seedValue) >>> 0 : null;
const shot = query.get('shot');
const storageKey = 'neon-harvest.best.v1';

function readBest() {
  try {
    const score = Number(localStorage.getItem(storageKey));
    return Number.isSafeInteger(score) && score >= 0 ? score : 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    localStorage.setItem(storageKey, String(score));
  } catch {
    // Storage can be disabled in a private or embedded browser.
  }
}

function paintShot() {
  const { world, screen, aim, best = 0 } = stageShot(shot, seed ?? 1);
  canvas.dataset.screen = screen;
  const draw = () => render(world, screen, { best, aim, audioMuted: false, record: screen === 'end' });
  draw();
  requestAnimationFrame(() => {
    draw();
    window.__shotReady = true;
  });
  window.addEventListener('resize', draw);
}

function runArcade() {
  const audio = createAudio();
  let world = createWorld(seed ?? 1);
  let screen = 'title';
  let best = readBest();
  let record = false;
  let accumulator = 0;
  let last = performance.now();

  function setScreen(next) {
    screen = next;
    canvas.dataset.screen = next;
    last = performance.now();
    accumulator = 0;
  }

  function restart() {
    input.clear();
    world = createWorld(seed ?? crypto.getRandomValues(new Uint32Array(1))[0]);
    record = false;
    audio.reset();
    for (const event of world.events) audio.play(event);
    setScreen('play');
    draw();
  }

  function command(action) {
    if (action === 'mute') {
      audio.toggle();
      draw();
    } else if (action === 'restart' || (action === 'confirm' && (screen === 'title' || screen === 'end'))) {
      restart();
    } else if (action === 'pause' && (screen === 'play' || screen === 'paused')) {
      input.clear();
      setScreen(screen === 'play' ? 'paused' : 'play');
      audio.music(world.playTime, screen === 'play');
      draw();
    }
  }

  const input = bindInput(canvas, command, audio.start);

  function draw() {
    render(world, screen, { best, audioMuted: audio.muted, aim: input.aim(), record });
  }

  function finishRun() {
    record = world.score > best;
    if (record) {
      best = world.score;
      saveBest(best);
    }
    setScreen('end');
  }

  function frame(now) {
    const elapsed = Math.max(0, Math.min(0.09, (now - last) / 1000));
    last = now;
    if (screen === 'play') {
      accumulator += elapsed;
      while (accumulator + 1e-7 >= STEP) {
        accumulator -= STEP;
        stepWorld(world, input.sample());
        for (const event of world.events) audio.play(event);
        if (world.gameOver) {
          finishRun();
          break;
        }
      }
    } else if (screen === 'title') world.time += elapsed;
    else if (screen === 'end') advanceEffects(world, elapsed);
    audio.music(world.playTime, screen === 'play');
    draw();
    requestAnimationFrame(frame);
  }

  canvas.dataset.screen = screen;
  draw();
  requestAnimationFrame(frame);

  function pauseIfPlaying() {
    if (screen === 'play') command('pause');
  }

  window.addEventListener('blur', pauseIfPlaying);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseIfPlaying();
  });
}

if (isShot(shot)) paintShot();
else runArcade();
