// Deterministic staged scenes for screenshots: ?shot=start|play|goal|end (with &seed=N).
// Each scene sets the world up, paints it, and lets main.js flag window.__shotReady.
// These are real renders of the game's own code — no composited images.
import { EVENT_GOAL } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/**
 * Build one staged scene. Returns { screen, best } for the renderer.
 * `drive` runs the world forward with a scripted human input, so the play and goal
 * scenes show a real mid-match moment instead of a frozen kickoff.
 */
export function stageShot(name, world, drive) {
  const state = world.state;
  if (name === 'start') {
    world.reset();
    return { screen: SCREEN_TITLE, best: 3 };
  }
  if (name === 'play') {
    world.reset();
    state.phase = 'play';
    // Drive ~14 seconds of real play: the human chases the ball and shoots.
    drive(14, (w) => {
      const p = w.controlledPlayer();
      const b = w.state.ball;
      return {
        move: { x: Math.sign(b.x - p.x) * 0.9, y: Math.sign(b.y - p.y) * 0.6 },
        sprint: false,
        kick: b.owner === p,
        wantPass: false,
        aim: { x: b.x + 200, y: b.y },
      };
    });
    state.timeLeft = 96;
    return { screen: SCREEN_PLAY, best: 3 };
  }
  if (name === 'goal') {
    world.reset();
    state.phase = 'play';
    // Drive until the home side scores, or 40 seconds at most.
    let scored = false;
    drive(40, (w) => {
      const p = w.controlledPlayer();
      const b = w.state.ball;
      const goal = w.goalCentre('home');
      if (b.owner === p) {
        return { move: { x: 0, y: 0 }, sprint: false, kick: true, wantPass: false, aim: goal };
      }
      return {
        move: { x: Math.sign(b.x - p.x), y: Math.sign(b.y - p.y) },
        sprint: true,
        kick: false,
        wantPass: false,
        aim: goal,
      };
    }, (events) => {
      if (events & EVENT_GOAL) scored = true;
      return scored;
    });
    if (!scored) {
      // Fall back to a staged goal: put the ball on the line and let the world count it.
      state.ball.owner = null;
      state.ball.x = 56 + 1168 + 2;
      state.ball.y = 96 + 528 / 2;
      state.ball.vx = 120;
      state.ball.vy = 0;
      world.step(1 / 60, null);
    }
    return { screen: SCREEN_PLAY, best: 3 };
  }
  // end: a finished 3-2 home win.
  world.reset();
  state.phase = 'play';
  drive(6, (w) => {
    const p = w.controlledPlayer();
    const b = w.state.ball;
    return {
      move: { x: Math.sign(b.x - p.x), y: Math.sign(b.y - p.y) },
      sprint: false,
      kick: false,
      wantPass: false,
      aim: { x: b.x, y: b.y },
    };
  });
  state.score = { home: 3, away: 2 };
  state.shots = { home: 9, away: 7 };
  state.timeLeft = 0;
  state.phase = 'fulltime';
  return { screen: SCREEN_OVER, best: 3 };
}
