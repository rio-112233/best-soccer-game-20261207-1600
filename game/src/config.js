// config.js — every tunable number for Harbor Park Kickoff lives here.
// One place to tune the feel: pitch size, match length, player speed,
// stamina, shooting power and the AI's reaction time.

export const PITCH = {
  width: 960,
  height: 600,
  margin: 46, // green surround inside the canvas
  lineWidth: 3,
  goalWidth: 150,
  goalDepth: 26,
  centerRadius: 74,
  boxWidth: 128,
  boxHeight: 250,
  arcRadius: 62,
};

export const MATCH = {
  // A match ends when the clock hits zero or a team reaches this many goals.
  durationSeconds: 120,
  winGoals: 3,
  playersPerTeam: 5,
  kickoffCountdownSeconds: 3,
  goalCelebrationSeconds: 2.5,
  ballRadius: 9,
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 178,
  sprintSpeed: 252,
  accel: 1500,
  friction: 0.86,
  kickPower: 460,
  shootPower: 560,
  passPower: 380,
  tackleRange: 26,
  staminaMax: 100,
  sprintDrain: 34, // per second while sprinting
  staminaRegen: 22, // per second while not sprinting
  lowStamina: 25, // below this, sprint is blocked
};

export const BALL = {
  friction: 0.985, // per frame at 60fps, scaled by dt
  stopSpeed: 6,
  maxSpeed: 900,
  spin: 0.12,
};

export const AI = {
  thinkEverySeconds: 0.22,
  chaseSpeed: 0.88, // fraction of player speed
  shootDistance: 215,
  shootLane: 150, // AI only shoots when roughly in front of goal
  passDistance: 300,
  pressDistance: 165,
  keeperReach: 120,
  keeperSaveSpeed: 620, // a keeper can parry a ball up to this fast
};

export const TEAMS = {
  home: {
    id: 'home',
    name: 'Ember FC',
    short: 'EMB',
    shirt: '#e5484d',
    trim: '#ffd166',
    shorts: '#7a1f22',
    skinTones: ['#f1c27d', '#e0ac69', '#c68642', '#8d5524'],
  },
  away: {
    id: 'away',
    name: 'Tide FC',
    short: 'TID',
    shirt: '#2f6fed',
    trim: '#ffffff',
    shorts: '#163a7a',
    skinTones: ['#f1c27d', '#e0ac69', '#c68642', '#8d5524'],
  },
};

export const CROWD = {
  rows: 3,
  perRow: 46,
  colors: ['#f4f1de', '#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#ff9f1c'],
};
