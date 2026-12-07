// The match itself: players, ball, goals, clock and stamina. No drawing here —
// render.js paints whatever this world holds, and main.js drives the screens.
import {
  AI,
  BALL,
  BALL_R,
  CELEBRATION_SECONDS,
  FORMATION,
  GOAL_DEPTH,
  GOAL_MOUTH,
  KICKOFF_PAUSE,
  MATCH_SECONDS,
  PITCH,
  PLAYER_R,
  SPEEDS,
  STAMINA,
  STEP,
  TEAMS,
} from './config.js';
import { range } from './random.js';

export const EVENT_GOAL = 1 << 0;
export const EVENT_KICK = 1 << 1;
export const EVENT_FULLTIME = 1 << 2;
export const EVENT_WHISTLE = 1 << 3;

const HOME = 'home';
const AWAY = 'away';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Where a formation spot sits on the pitch for a team attacking `dir`. */
function spotPosition(spot, team, shiftX) {
  const dir = TEAMS[team].attack;
  const fx = dir === 1 ? spot.x : 1 - spot.x;
  return {
    x: PITCH.x + fx * PITCH.w + shiftX * dir,
    y: PITCH.y + spot.y * PITCH.h,
  };
}

export function createWorld(random) {
  const state = {
    timeLeft: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    phase: 'kickoff', // kickoff | play | celebrate | fulltime
    phaseTime: 0,
    lastScorer: null, // 'home' | 'away' | null
    goalFlash: 0, // counts down while the GOOOL banner shows
    players: [],
    ball: { x: 0, y: 0, vx: 0, vy: 0, owner: null, lastTouch: null },
    possession: null, // team key holding the ball, or null for a loose ball
    crowdExcitement: 0,
    kickoffTeam: HOME,
    shots: { home: 0, away: 0 },
  };

  function makePlayer(team, index, spot) {
    const pos = spotPosition(spot, team, 0);
    return {
      team,
      index,
      role: spot.role,
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      facing: TEAMS[team].attack,
      stamina: STAMINA.max,
      sprinting: false,
      tackleTimer: 0,
      shotTimer: 0,
      shieldTimer: 0,
      thinkTimer: range(random, 0, AI.reaction),
      target: { x: pos.x, y: pos.y },
      number: index + 1,
      homeSpot: spot,
    };
  }

  function resetPositions(kickoffTeam) {
    state.players = [];
    for (const team of [HOME, AWAY]) {
      FORMATION.forEach((spot, i) => state.players.push(makePlayer(team, i, spot)));
    }
    // The kickoff team's forward starts on the ball at the centre spot.
    const kicker = state.players.find((p) => p.team === kickoffTeam && p.role === 'fw');
    state.ball.x = PITCH.x + PITCH.w / 2;
    state.ball.y = PITCH.y + PITCH.h / 2;
    state.ball.vx = 0;
    state.ball.vy = 0;
    kicker.x = state.ball.x - TEAMS[kickoffTeam].attack * (PLAYER_R + BALL_R + 4);
    kicker.y = state.ball.y;
    state.ball.owner = kicker;
    state.possession = kickoffTeam;
    state.ball.lastTouch = kickoffTeam;
    kicker.shotTimer = AI.shotCooldown;
    kicker.shieldTimer = AI.shieldSeconds;
  }

  function reset() {
    state.timeLeft = MATCH_SECONDS;
    state.score = { home: 0, away: 0 };
    state.shots = { home: 0, away: 0 };
    state.lastScorer = null;
    state.goalFlash = 0;
    state.kickoffTeam = HOME;
    state.phase = 'kickoff';
    state.phaseTime = 0;
    resetPositions(HOME);
  }

  function goalCentre(team) {
    // The goal a team attacks: home attacks right, away attacks left.
    const x = TEAMS[team].attack === 1 ? PITCH.x + PITCH.w : PITCH.x;
    return { x, y: PITCH.y + PITCH.h / 2 };
  }

  function nearestPlayer(team, x, y) {
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== team) continue;
      const d = dist(p.x, p.y, x, y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  /** The home player the human controls: nearest to the ball, switching as play moves. */
  function controlledPlayer() {
    return nearestPlayer(HOME, state.ball.x, state.ball.y);
  }

  function kickBall(player, angle, power, isShot) {
    const ball = state.ball;
    ball.vx = Math.cos(angle) * power;
    ball.vy = Math.sin(angle) * power;
    ball.owner = null;
    ball.lastTouch = player.team;
    state.possession = null;
    if (isShot) state.shots[player.team] += 1;
  }

  /** The human's kick: Space shoots toward the aim, a click passes to a teammate. */
  function humanKick(player, aim, wantPass) {
    const ball = state.ball;
    if (ball.owner !== player) return false;
    const goal = goalCentre(player.team);
    const dGoal = dist(ball.x, ball.y, goal.x, goal.y);
    const toGoal = Math.atan2(goal.y - ball.y, goal.x - ball.x);
    if (wantPass) {
      // Find the teammate best aligned with the aim direction.
      let best = null;
      let bestScore = -Infinity;
      for (const mate of state.players) {
        if (mate.team !== player.team || mate === player) continue;
        const dx = mate.x - ball.x;
        const dy = mate.y - ball.y;
        const d = Math.hypot(dx, dy);
        if (d < 40 || d > 620) continue;
        const ang = Math.atan2(dy, dx);
        const aimAng = Math.atan2(aim.y - ball.y, aim.x - ball.x);
        let diff = Math.abs(ang - aimAng);
        if (diff > Math.PI) diff = 2 * Math.PI - diff;
        const score = Math.cos(diff) * 2 - d / 620;
        if (score > bestScore) {
          bestScore = score;
          best = mate;
        }
      }
      if (best && bestScore > 0.4) {
        const ang = Math.atan2(best.y - ball.y, best.x - ball.x);
        kickBall(player, ang, BALL.kick, false);
        return true;
      }
      // No good pass: shoot if close, otherwise punt upfield toward the aim.
      if (dGoal < 420) {
        kickBall(player, toGoal + range(random, -0.06, 0.06), BALL.shoot, true);
      } else {
        const ang = Math.atan2(aim.y - ball.y, aim.x - ball.x);
        kickBall(player, ang, BALL.kick, false);
      }
      return true;
    }
    // Space: shoot when in range, otherwise a firm pass upfield toward the aim.
    if (dGoal < 380) {
      kickBall(player, toGoal + range(random, -0.09, 0.09), BALL.shoot, true);
    } else {
      const ang = Math.atan2(aim.y - ball.y, aim.x - ball.x);
      kickBall(player, ang, BALL.kick, false);
    }
    return true;
  }

  /** Simple AI: chase, support, shoot, tackle. Returns a move vector for a player. */
  function aiMove(player, dt) {
    const ball = state.ball;
    const team = player.team;
    const goal = goalCentre(team);
    const ownGoal = goalCentre(team === HOME ? AWAY : HOME);
    player.thinkTimer -= dt;
    if (player.thinkTimer <= 0) {
      player.thinkTimer = AI.reaction;
      const home = spotPosition(player.homeSpot, team, ball.x > PITCH.x + PITCH.w / 2 ? 60 : -60);
      if (ball.owner === player) {
        // Whoever holds the ball plays it — a goalkeeper included, or they would freeze on it.
        const dGoal = dist(ball.x, ball.y, goal.x, goal.y);
        const ownThird = (ball.x - (PITCH.x + PITCH.w / 2)) * TEAMS[team].attack < -PITCH.w * 0.15;
        if ((player.role === 'gk' || player.role === 'df') && ownThird) {
          // Defenders clear it: lay the ball off to the furthest mate upfield.
          const mates = state.players.filter((m) => m.team === team && m !== player);
          mates.sort((a, b) => (b.x - a.x) * TEAMS[team].attack - (a.x - b.x) * TEAMS[team].attack);
          const mate = mates[0];
          if (mate) kickBall(player, Math.atan2(mate.y - ball.y, mate.x - ball.x), BALL.kick, false);
          player.target = { x: ball.x, y: ball.y };
        } else if (dGoal < AI.shootRange && player.shotTimer <= 0) {
          const ang = Math.atan2(goal.y - ball.y, goal.x - ball.x) + range(random, -0.16, 0.16);
          kickBall(player, ang, BALL.shoot, true);
          player.target = { x: ball.x, y: ball.y };
        } else if (dGoal < AI.passRange && random() < 0.06) {
          // Occasionally lay it off to a teammate further upfield.
          const mates = state.players.filter((m) => m.team === team && m !== player && m.x * TEAMS[team].attack > ball.x * TEAMS[team].attack);
          if (mates.length > 0) {
            const mate = mates[Math.floor(random() * mates.length)];
            kickBall(player, Math.atan2(mate.y - ball.y, mate.x - ball.x), BALL.kick, false);
          }
          player.target = { x: ball.x, y: ball.y };
        } else {
          player.target = { x: goal.x, y: ball.y + range(random, -40, 40) };
        }
      } else if (player.role === 'gk') {
        // The keeper without the ball: guard the line, cut out shots, rush loose balls.
        const dBall = dist(player.x, player.y, ball.x, ball.y);
        const lineX = ownGoal.x + (TEAMS[team].attack === 1 ? 34 : -34); // 34 px inside the pitch
        // A shot flying at our goal: cut to where it will cross the line.
        const towardUs = (TEAMS[team].attack === 1 ? ball.vx < -160 : ball.vx > 160) && ball.owner === null;
        if (towardUs) {
          const t = (ownGoal.x - ball.x) / ball.vx;
          const crossY = ball.y + ball.vy * t;
          player.target = {
            x: lineX,
            y: clamp(crossY, PITCH.y + PITCH.h / 2 - 62, PITCH.y + PITCH.h / 2 + 62),
          };
        } else if (ball.owner === null && dBall < 170) {
          player.target = { x: ball.x, y: ball.y };
        } else if (ball.owner !== null && ball.owner.team !== team) {
          // An enemy carries the ball: stand on the line from the ball to our goal's
          // centre, so the shot has to go through us — not just level with the ball.
          const f = (lineX - ball.x) / (ownGoal.x - ball.x);
          const cutY = ball.y + (PITCH.y + PITCH.h / 2 - ball.y) * (Number.isFinite(f) ? clamp(f, 0, 1) : 0.5);
          player.target = {
            x: lineX,
            y: clamp(cutY, PITCH.y + PITCH.h / 2 - 62, PITCH.y + PITCH.h / 2 + 62),
          };
        } else {
          player.target = {
            x: lineX,
            y: clamp(ball.y, PITCH.y + PITCH.h / 2 - 90, PITCH.y + PITCH.h / 2 + 90),
          };
        }
      } else {
        const closest = nearestPlayer(team, ball.x, ball.y);
        const ballComing = ball.owner !== null && ball.owner.team !== team;
        if (closest === player && dist(ball.x, ball.y, player.x, player.y) < AI.chaseRadius) {
          player.target = { x: ball.x, y: ball.y };
          // Tackle: knock the ball loose upfield, away from our own goal.
          // It only strips the ball sometimes, and never during the carrier's first touch.
          if (ballComing && dist(player.x, player.y, ball.x, ball.y) < PLAYER_R + BALL_R + 8 && player.tackleTimer <= 0) {
            player.tackleTimer = AI.tackleCooldown;
            if (ball.owner.shieldTimer <= 0 && random() < AI.tackleChance) {
              const ang = (TEAMS[team].attack === 1 ? 0 : Math.PI) + range(random, -0.6, 0.6);
              ball.vx += Math.cos(ang) * 260;
              ball.vy += Math.sin(ang) * 260;
              ball.owner = null;
              state.possession = null;
            }
          }
        } else if (ball.owner !== null && ball.owner.team === team) {
          // Teammate has it: spread out to a supporting spot.
          player.target = { x: home.x + (ball.x - (PITCH.x + PITCH.w / 2)) * 0.25, y: home.y };
        } else {
          // Loose ball or enemy possession: hold shape, shifted toward the ball.
          player.target = {
            x: clamp(home.x + (ball.x - (PITCH.x + PITCH.w / 2)) * 0.45, PITCH.x + 20, PITCH.x + PITCH.w - 20),
            y: clamp(home.y + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.3, PITCH.y + 20, PITCH.y + PITCH.h - 20),
          };
        }
      }
    }
    const dx = player.target.x - player.x;
    const dy = player.target.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 6) return { x: 0, y: 0 };
    return { x: dx / d, y: dy / d };
  }

  function movePlayer(player, move, dt, sprint) {
    let speed = player.role === 'gk' ? SPEEDS.gk : sprint && player.stamina > 0 ? SPEEDS.sprint : SPEEDS.walk;
    if (player.role === 'gk') {
      // A shot flying at our goal: the keeper sprints across to cut it out.
      const towardOwn = (TEAMS[player.team].attack === 1 ? state.ball.vx < -160 : state.ball.vx > 160) && state.ball.owner === null;
      if (towardOwn) speed = 265;
    }
    // The keeper runs at keeper speed (faster when cutting out a shot); the human runs
    // at walk/sprint speed; every other player runs at AI speed.
    let v;
    if (player.role === 'gk') v = speed;
    else if (player.team === HOME && player === controlledPlayer()) v = speed;
    else v = SPEEDS.ai;
    player.vx = move.x * v;
    player.vy = move.y * v;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    if (move.x !== 0 || move.y !== 0) player.facing = Math.atan2(move.y, move.x);
    // Keep players on the pitch (goalkeepers may step a little into their net).
    const margin = player.role === 'gk' ? GOAL_DEPTH : 0;
    player.x = clamp(player.x, PITCH.x - margin, PITCH.x + PITCH.w + margin);
    player.y = clamp(player.y, PITCH.y + PLAYER_R * 0.4, PITCH.y + PITCH.h - PLAYER_R * 0.4);
    // Stamina: sprinting drains, everything else recovers.
    player.sprinting = sprint && player.stamina > 0 && (move.x !== 0 || move.y !== 0);
    if (player.sprinting) player.stamina = Math.max(0, player.stamina - STAMINA.drain * dt);
    else player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regen * dt);
    if (player.tackleTimer > 0) player.tackleTimer -= dt;
    if (player.shotTimer > 0) player.shotTimer -= dt;
    if (player.shieldTimer > 0) player.shieldTimer -= dt;
  }

  function stepBall(dt) {
    const ball = state.ball;
    if (ball.owner) {
      // The ball rides at the owner's feet, a step ahead of where they face.
      ball.x = ball.owner.x + Math.cos(ball.owner.facing) * (PLAYER_R + BALL_R - 2);
      ball.y = ball.owner.y + Math.sin(ball.owner.facing) * (PLAYER_R + BALL_R - 2);
      // A carried ball can never cross the goal line: a keeper walking into their own
      // net must not score an own goal with the ball at their feet.
      ball.x = clamp(ball.x, PITCH.x, PITCH.x + PITCH.w);
      ball.y = clamp(ball.y, PITCH.y, PITCH.y + PITCH.h);
      ball.vx = 0;
      ball.vy = 0;
      return;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const drag = Math.exp(-BALL.friction * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    if (Math.hypot(ball.vx, ball.vy) < 8) {
      ball.vx = 0;
      ball.vy = 0;
    }
    const top = PITCH.y + BALL_R;
    const bottom = PITCH.y + PITCH.h - BALL_R;
    const left = PITCH.x + BALL_R;
    const right = PITCH.x + PITCH.w - BALL_R;
    const midY = PITCH.y + PITCH.h / 2;
    const inMouth = Math.abs(ball.y - midY) < GOAL_MOUTH / 2;
    // Side walls always bounce; end walls bounce except inside a goal mouth.
    if (ball.y < top) {
      ball.y = top;
      ball.vy = Math.abs(ball.vy) * 0.72;
    } else if (ball.y > bottom) {
      ball.y = bottom;
      ball.vy = -Math.abs(ball.vy) * 0.72;
    }
    if (ball.x < left && !inMouth) {
      ball.x = left;
      ball.vx = Math.abs(ball.vx) * 0.72;
    } else if (ball.x > right && !inMouth) {
      ball.x = right;
      ball.vx = -Math.abs(ball.vx) * 0.72;
    }
  }

  /** A loose ball that runs into a player is blocked: it bounces off them, damped,
   * and a goalkeeper parries harder than an outfield player. Without this a hard shot
   * would fly straight through the keeper. Only a ball moving toward the player
   * collides, so a fresh kick (moving away from its kicker) is never blocked. */
  function collideBallWithPlayers() {
    const ball = state.ball;
    if (ball.owner) return;
    if (Math.hypot(ball.vx, ball.vy) < 30) return;
    for (const p of state.players) {
      const dx = ball.x - p.x;
      const dy = ball.y - p.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R + BALL_R;
      if (d >= min || d === 0) continue;
      const nx = dx / d;
      const ny = dy / d;
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn >= 0) continue; // moving away from this player
      ball.x = p.x + nx * min;
      ball.y = p.y + ny * min;
      const bounce = p.role === 'gk' ? 0.55 : 0.35;
      ball.vx -= (1 + bounce) * vn * nx;
      ball.vy -= (1 + bounce) * vn * ny;
      // A goalkeeper kills the rebound so they can gather it; outfield blocks stay live.
      const kill = p.role === 'gk' ? 0.55 : 0.85;
      ball.vx *= kill;
      ball.vy *= kill;
      // ...and a keeper's parry clears the box upfield instead of dropping at their feet.
      if (p.role === 'gk') ball.vx += TEAMS[p.team].attack * 230;
      ball.lastTouch = p.team;
      break; // one deflection per step is enough
    }
  }

  /** A goal counts when the ball fully crosses a goal line inside the mouth. */
  function checkGoal() {
    const ball = state.ball;
    const midY = PITCH.y + PITCH.h / 2;
    if (Math.abs(ball.y - midY) >= GOAL_MOUTH / 2 - 4) return null;
    if (ball.x < PITCH.x - 6) return AWAY; // ball entered the left goal: away scored
    if (ball.x > PITCH.x + PITCH.w + 6) return HOME; // ball entered the right goal: home scored
    return null;
  }

  function onGoal(scorer) {
    state.score[scorer] += 1;
    state.lastScorer = scorer;
    state.phase = 'celebrate';
    state.phaseTime = 0;
    state.goalFlash = CELEBRATION_SECONDS;
    state.ball.owner = null;
    state.ball.vx = 0;
    state.ball.vy = 0;
    // The conceding team takes the next kickoff.
    state.kickoffTeam = scorer === HOME ? AWAY : HOME;
  }

  function updateCrowd() {
    const ball = state.ball;
    const nearLeft = dist(ball.x, ball.y, PITCH.x, PITCH.y + PITCH.h / 2);
    const nearRight = dist(ball.x, ball.y, PITCH.x + PITCH.w, PITCH.y + PITCH.h / 2);
    const nearGoal = Math.min(nearLeft, nearRight);
    const speed = Math.hypot(ball.vx, ball.vy);
    const target = state.phase === 'celebrate' ? 1 : clamp(1 - nearGoal / 420, 0, 1) * 0.7 + clamp(speed / 900, 0, 0.3);
    state.crowdExcitement += (target - state.crowdExcitement) * 0.08;
  }

  /** Advance the world one fixed step. `human` carries the human's move + kick, or null on the title screen. */
  function step(dt, human) {
    let events = 0;
    if (state.phase === 'fulltime') return events;
    if (state.goalFlash > 0) state.goalFlash -= dt;

    if (state.phase === 'celebrate') {
      state.phaseTime += dt;
      updateCrowd();
      if (state.phaseTime >= CELEBRATION_SECONDS) {
        state.phase = 'kickoff';
        state.phaseTime = 0;
        resetPositions(state.kickoffTeam);
      }
      return events;
    }

    if (state.phase === 'kickoff') {
      state.phaseTime += dt;
      if (state.phaseTime >= KICKOFF_PAUSE) {
        state.phase = 'play';
        events |= EVENT_WHISTLE;
      }
      return events;
    }

    // Phase is 'play': the clock runs.
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.phase = 'fulltime';
      state.ball.vx = 0;
      state.ball.vy = 0;
      return events | EVENT_FULLTIME;
    }

    const controlled = controlledPlayer();
    for (const player of state.players) {
      const isControlled = player === controlled;
      let move;
      let sprint = false;
      if (isControlled && human) {
        move = human.move;
        sprint = human.sprint && player.stamina > STAMINA.minToSprint;
        if (human.kick && state.ball.owner === player) {
          const kicked = humanKick(player, human.aim, human.wantPass);
          if (kicked) events |= EVENT_KICK;
        }
      } else {
        move = aiMove(player, dt);
      }
      movePlayer(player, move, dt, sprint);
    }

    stepBall(dt);
    collideBallWithPlayers();

    // Trapping: a nearby player of either team takes a loose, slow ball.
    const ball = state.ball;
    if (!ball.owner && Math.hypot(ball.vx, ball.vy) < 380) {
      let best = null;
      let bestD = Infinity;
      for (const p of state.players) {
        const d = dist(p.x, p.y, ball.x, ball.y);
        if (d < BALL.controlRadius && d < bestD) {
          bestD = d;
          best = p;
        }
      }
      if (best) {
        ball.owner = best;
        ball.vx *= BALL.trap;
        ball.vy *= BALL.trap;
        state.possession = best.team;
        // A fresh trap needs a touch before a shot: no instant shot ping-pong.
        best.shotTimer = AI.shotCooldown;
        best.shieldTimer = AI.shieldSeconds;
      }
    }

    const scorer = checkGoal();
    if (scorer) {
      onGoal(scorer);
      events |= EVENT_GOAL;
    }
    updateCrowd();
    return events;
  }

  reset();

  return {
    state,
    reset,
    step,
    controlledPlayer,
    goalCentre,
  };
}
