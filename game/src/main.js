// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps, and the renderer paints what is there. The game moves between four screens:
// title, play, paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { MATCH_SECONDS, STEP, VIEW_H, VIEW_W } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_WHISTLE } from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, ACTION_SPRINT, createInput } from './input.js';
import { createSound } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const BEST_KEY = 'tanduran-cup-best-goals';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

// The canvas fills the window; game coordinates are 1280x720, letterboxed.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

function toGameCoords(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * VIEW_W,
    y: ((clientY - rect.top) / rect.height) * VIEW_H,
  };
}

// Surface the first page error in the title so a headless check can see it.
window.addEventListener('error', (e) => {
  document.title = `ERR: ${e.message}`;
  window.__gameError = String(e.message);
});

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

/** Run the world forward for up to `seconds`, with scripted human input. Used by ?shot=. */
function drive(seconds, humanFn, stopFn) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    const human = humanFn ? humanFn(world) : null;
    const events = world.step(STEP, human);
    if (stopFn && stopFn(events)) break;
    if (world.state.phase === 'fulltime') break;
  }
}

function runShot(name) {
  const scene = stageShot(name, world, drive);
  world.state.controlled = world.controlledPlayer();
  const controlled = world.state.controlled;
  world.state.controlledStamina = controlled ? controlled.stamina / 100 : 1;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, toGameCoords);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    sound.unlock();
    sound.whistle(1);
    announce(`Kick-off! Tanduran FC lawan Komodo United, ${MATCH_SECONDS / 60} menit.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    sound.whistle(3);
    sound.stopCrowd();
    if (world.state.score.home > best) {
      best = world.state.score.home;
      saveBest(best);
    }
    const s = world.state.score;
    announce(`Full time. Tanduran FC ${s.home}, Komodo United ${s.away}.`);
  }

  function handleActions(actions) {
    if (actions & (ACTION_CONFIRM | ACTION_SHOOT) && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Lanjut main.');
    }
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) return;
    const move = input.direction();
    const mouse = input.mouse();
    const controlled = world.controlledPlayer();
    const ball = world.state.ball;
    const human = {
      move,
      sprint: Boolean(actions & ACTION_SPRINT) || input.sprinting(),
      kick: Boolean(actions & ACTION_SHOOT),
      wantPass: Boolean(actions & ACTION_PASS),
      // Aim at the mouse when it has moved, else straight ahead of the controlled player.
      aim: mouse.active ? { x: mouse.x, y: mouse.y } : { x: controlled.x + Math.cos(controlled.facing) * 200, y: controlled.y },
    };
    // A click (pass) also counts as a kick when the controlled player owns the ball.
    if (actions & ACTION_PASS) human.kick = true;
    const events = world.step(STEP, human);
    if (events & EVENT_GOAL) {
      sound.goal();
      announce(`GOOOL! ${world.state.score.home} - ${world.state.score.away}.`);
    } else if (events & EVENT_KICK) {
      sound.kick(ball.lastTouch === 'home');
    } else if (events & EVENT_WHISTLE) {
      sound.whistle(1);
    }
    if (events & EVENT_FULLTIME) endGame();
    // Crowd murmur swells near the goals.
    sound.crowd(world.state.crowdExcitement > 0.5);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(actions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const controlled = world.controlledPlayer();
    world.state.controlled = controlled;
    world.state.controlledStamina = controlled ? controlled.stamina / 100 : 1;
    renderer.draw(world.state, screen, best, now / 1000);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  // Any key or click unlocks audio (browsers need a gesture) and starts from the title.
  window.addEventListener('keydown', () => sound.unlock(), { once: true });
  canvas.addEventListener('pointerdown', () => sound.unlock(), { once: true });

  announce('Tanduran Cup. Tekan Spasi atau klik untuk kick-off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
