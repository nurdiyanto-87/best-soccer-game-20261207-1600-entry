// Field, teams, timing and tuning for Tanduran Cup — a 5v5 top-down soccer match.
// Everything the world and the renderer agree on lives here, in one place.
export const VIEW_W = 1280;
export const VIEW_H = 720;

// The pitch sits below the scoreboard strip at the top.
export const PITCH = { x: 56, y: 96, w: 1168, h: 528 };
export const GOAL_MOUTH = 150; // height of each goal opening, centred on the pitch
export const GOAL_DEPTH = 26; // how far the net sticks out past the goal line

export const MATCH_SECONDS = 120; // a full match lasts two minutes
export const STEP = 1 / 60; // fixed simulation step

export const BALL_R = 9;
export const PLAYER_R = 15;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Tanduran FC',
    short: 'TAN',
    shirt: '#ff8c1a',
    trim: '#7a3c00',
    shorts: '#1d3557',
    attack: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Komodo United',
    short: 'KOM',
    shirt: '#14b8a6',
    trim: '#073b35',
    shorts: '#f1faee',
    attack: -1, // attacks the left-hand goal
  },
};

// Base formation spots, as fractions of the pitch (x measured from the team's own goal).
// [goalkeeper, left back, right back, midfielder, forward]
export const FORMATION = [
  { x: 0.05, y: 0.5, role: 'gk' },
  { x: 0.26, y: 0.24, role: 'df' },
  { x: 0.26, y: 0.76, role: 'df' },
  { x: 0.52, y: 0.5, role: 'mf' },
  { x: 0.74, y: 0.5, role: 'fw' },
];

export const SPEEDS = {
  walk: 205, // px per second, normal running
  sprint: 295, // holding Shift, drains stamina
  ai: 196, // AI players run a touch slower than a human's walk
  gk: 225,
};

export const STAMINA = {
  max: 100,
  drain: 34, // per second while sprinting
  regen: 17, // per second while not sprinting
  minToSprint: 12, // need at least this much to start a sprint
};

export const BALL = {
  friction: 0.4, // velocity lost per second (exponential)
  maxSpeed: 980,
  kick: 560, // a normal kick / pass
  shoot: 760, // a shot on goal
  controlRadius: 30, // how close a player must be to own the ball
  trap: 0.55, // ball speed is cut to this when a player traps it
};

export const AI = {
  chaseRadius: 700, // an outfield AI chases the ball inside this range
  shootRange: 240, // shoot when closer than this to the enemy goal
  passRange: 300, // look for a pass inside this range
  tackleCooldown: 1.2, // seconds between AI tackles
  tackleChance: 0.55, // a tackle only strips the ball this often
  shieldSeconds: 0.6, // after trapping the ball, the owner cannot be tackled this long
  shotCooldown: 0.9, // seconds after gaining the ball before an AI player may shoot
  reaction: 0.12, // AI rethinks its target this often (seconds)
};

export const CELEBRATION_SECONDS = 2.2; // banner + crowd after a goal
export const KICKOFF_PAUSE = 0.9; // ball sits at centre before play resumes
