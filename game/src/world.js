// world.js — the match state and its physics.
// Owns the pitch geometry, the players, the ball, goals, the clock and
// the rules (kickoff, goals, full time). Rendering and input live elsewhere.

import { PITCH, MATCH, PLAYER, BALL, AI, TEAMS } from './config.js';

export function makePitch() {
  const { width, height, margin } = PITCH;
  return {
    x: margin,
    y: margin,
    w: width - margin * 2,
    h: height - margin * 2,
    cx: width / 2,
    cy: height / 2,
  };
}

// Classic 5-a-side spots, mirrored for the away team. x/y are fractions of
// the pitch, so the formation scales with the pitch size.
const FORMATION = [
  { x: 0.10, y: 0.50, role: 'keeper' },
  { x: 0.28, y: 0.22, role: 'defender' },
  { x: 0.28, y: 0.78, role: 'defender' },
  { x: 0.48, y: 0.38, role: 'midfield' },
  { x: 0.48, y: 0.62, role: 'forward' },
];

function spotFor(teamId, index, pitch) {
  const spot = FORMATION[index];
  const fx = teamId === 'home' ? spot.x : 1 - spot.x;
  return { x: pitch.x + fx * pitch.w, y: pitch.y + spot.y * pitch.h, role: spot.role };
}

export function makePlayer(teamId, index, pitch) {
  const spot = spotFor(teamId, index, pitch);
  return {
    team: teamId,
    index,
    role: spot.role,
    homeX: spot.x,
    homeY: spot.y,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    hasBall: false,
    kickCooldown: 0,
    aiTimer: Math.random() * AI.thinkEverySeconds,
    aiTarget: null,
    faceX: teamId === 'home' ? 1 : -1,
    faceY: 0,
    skin: TEAMS[teamId].skinTones[index % TEAMS[teamId].skinTones.length],
  };
}

export function makeBall(pitch) {
  return {
    x: pitch.cx,
    y: pitch.cy,
    vx: 0,
    vy: 0,
    z: 0, // height above the ground: shots rise, passes stay low
    vz: 0,
    owner: null, // the player currently dribbling it, or null when loose
    lastTouch: null,
    trail: [],
  };
}

export function makeWorld() {
  const pitch = makePitch();
  const players = [];
  for (let i = 0; i < MATCH.playersPerTeam; i++) {
    players.push(makePlayer('home', i, pitch));
    players.push(makePlayer('away', i, pitch));
  }
  return {
    pitch,
    players,
    ball: makeBall(pitch),
    score: { home: 0, away: 0 },
    clock: MATCH.durationSeconds,
    phase: 'menu', // menu | countdown | play | goal | fulltime
    phaseTime: 0,
    kickoffTeam: 'home',
    goalScorer: null,
    goalTeam: null,
    winner: null,
    message: '',
    messageTime: 0,
    crowdExcitement: 0,
    stats: { shots: { home: 0, away: 0 }, passes: { home: 0, away: 0 } },
  };
}

export function resetPositions(world, kickoffTeam) {
  const { pitch } = world;
  for (const p of world.players) {
    const spot = spotFor(p.team, p.index, pitch);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.hasBall = false;
    p.kickCooldown = 0;
    p.stamina = PLAYER.staminaMax;
  }
  world.ball = makeBall(pitch);
  const striker = world.players.find((p) => p.team === kickoffTeam && p.role === 'forward');
  if (striker) {
    striker.x = pitch.cx - (kickoffTeam === 'home' ? 26 : -26);
    striker.y = pitch.cy;
    striker.hasBall = true;
    world.ball.owner = striker;
    world.ball.x = striker.x;
    world.ball.y = striker.y;
  }
  world.kickoffTeam = kickoffTeam;
}

export function goalMouth(pitch, side) {
  // side: 'left' (home defends) or 'right' (away defends).
  const top = pitch.cy - PITCH.goalWidth / 2;
  const bottom = pitch.cy + PITCH.goalWidth / 2;
  const x = side === 'left' ? pitch.x : pitch.x + pitch.w;
  return { x, top, bottom, depth: PITCH.goalDepth };
}

function clampToPitch(world, p) {
  const { pitch } = world;
  const r = PLAYER.radius;
  p.x = Math.max(pitch.x + r, Math.min(pitch.x + pitch.w - r, p.x));
  p.y = Math.max(pitch.y + r, Math.min(pitch.y + pitch.h - r, p.y));
}

function movePlayer(world, p, dx, dy, dt, sprint) {
  const speed = sprint && p.stamina > PLAYER.lowStamina ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  const len = Math.hypot(dx, dy);
  if (len < 0.01) return;
  const nx = dx / len;
  const ny = dy / len;
  p.vx += nx * PLAYER.accel * dt;
  p.vy += ny * PLAYER.accel * dt;
  const v = Math.hypot(p.vx, p.vy);
  if (v > speed) {
    p.vx = (p.vx / v) * speed;
    p.vy = (p.vy / v) * speed;
  }
  p.faceX = nx;
  p.faceY = ny;
  p.sprinting = sprint && v > PLAYER.walkSpeed * 0.9;
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
  else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
}

function applyPlayerPhysics(world, dt) {
  for (const p of world.players) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= PLAYER.friction;
    p.vy *= PLAYER.friction;
    if (Math.hypot(p.vx, p.vy) < 4) {
      p.vx = 0;
      p.vy = 0;
    }
    p.kickCooldown = Math.max(0, p.kickCooldown - dt);
    clampToPitch(world, p);
  }
  // Soft separation so players never stack on top of each other.
  const all = world.players;
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

function moveBall(world, dt) {
  const ball = world.ball;
  if (ball.owner) {
    // Dribbling: the ball rides just ahead of its owner's feet.
    const o = ball.owner;
    ball.x = o.x + o.faceX * (PLAYER.radius + BALL.spin * 40 + 8);
    ball.y = o.y + o.faceY * (PLAYER.radius + BALL.spin * 40 + 8);
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 10) ball.trail.shift();
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= 520 * dt; // gravity pulls a rising shot back down
  if (ball.z < 0) {
    ball.z = 0;
    ball.vz = 0;
  }
  const drag = Math.pow(BALL.friction, dt * 60);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 14) ball.trail.shift();
  bounceBallOffBounds(world);
}

function bounceBallOffBounds(world) {
  const ball = world.ball;
  const { pitch } = world;
  const r = MATCH.ballRadius;
  const left = goalMouth(pitch, 'left');
  const right = goalMouth(pitch, 'right');
  const inLeftMouth = ball.y > left.top && ball.y < left.bottom;
  const inRightMouth = ball.y > right.top && ball.y < right.bottom;

  // Goal detection: the ball crosses the line inside the mouth.
  if (ball.x - r <= pitch.x && inLeftMouth) return onGoal(world, 'away');
  if (ball.x + r >= pitch.x + pitch.w && inRightMouth) return onGoal(world, 'home');

  // Otherwise the ball bounces off the touchlines and the goal frame.
  if (ball.x - r < pitch.x) {
    if (inLeftMouth && ball.x - r > pitch.x - PITCH.goalDepth) {
      // inside the goal net: let it drift to the back of the net
      if (ball.x - r <= pitch.x - PITCH.goalDepth + 4) ball.vx = Math.abs(ball.vx) * 0.4;
    } else {
      ball.x = pitch.x + r;
      ball.vx = Math.abs(ball.vx) * 0.72;
    }
  }
  if (ball.x + r > pitch.x + pitch.w) {
    if (inRightMouth && ball.x + r < pitch.x + pitch.w + PITCH.goalDepth) {
      if (ball.x + r >= pitch.x + pitch.w + PITCH.goalDepth - 4) ball.vx = -Math.abs(ball.vx) * 0.4;
    } else {
      ball.x = pitch.x + pitch.w - r;
      ball.vx = -Math.abs(ball.vx) * 0.72;
    }
  }
  if (ball.y - r < pitch.y) {
    ball.y = pitch.y + r;
    ball.vy = Math.abs(ball.vy) * 0.72;
  }
  if (ball.y + r > pitch.y + pitch.h) {
    ball.y = pitch.y + pitch.h - r;
    ball.vy = -Math.abs(ball.vy) * 0.72;
  }
}

function onGoal(world, teamId) {
  if (world.phase !== 'play') return;
  world.score[teamId]++;
  world.goalTeam = teamId;
  const scorer = world.ball.lastTouch;
  world.goalScorer = scorer && scorer.team === teamId ? scorer : null;
  world.phase = 'goal';
  world.phaseTime = 0;
  world.crowdExcitement = 1;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.message = 'GOAL!';
  world.messageTime = MATCH.goalCelebrationSeconds;
}

export function kickBall(world, player, dirX, dirY, power, lift) {
  const ball = world.ball;
  const len = Math.hypot(dirX, dirY) || 1;
  ball.owner = null;
  player.hasBall = false;
  ball.vx = (dirX / len) * power;
  ball.vy = (dirY / len) * power;
  ball.vz = lift ? 190 : 0;
  ball.lastTouch = player;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
  player.kickCooldown = 0.35;
  ball.trail.length = 0;
}

export function shootAtGoal(world, player) {
  const { pitch } = world;
  const targetX = player.team === 'home' ? pitch.x + pitch.w : pitch.x;
  // Aim at a corner of the goal, with a little error so not every shot scores.
  const mouth = goalMouth(pitch, player.team === 'home' ? 'right' : 'left');
  const aimY = mouth.top + PITCH.goalWidth * (0.18 + Math.random() * 0.64);
  const dirX = targetX - player.x;
  const dirY = aimY - player.y;
  const dist = Math.hypot(dirX, dirY);
  const power = PLAYER.shootPower * (dist > 340 ? 1.0 : 0.9);
  kickBall(world, player, dirX, dirY, power, true);
  world.stats.shots[player.team]++;
}

export function passToTeammate(world, player, target) {
  if (!target) return false;
  const dirX = target.x - player.x;
  const dirY = target.y - player.y;
  const dist = Math.hypot(dirX, dirY);
  if (dist < 12) return false;
  // Lead the pass slightly so a moving teammate runs onto it.
  const lead = 0.35;
  kickBall(world, player, dirX + target.vx * lead, dirY + target.vy * lead, PLAYER.passPower, false);
  world.stats.passes[player.team]++;
  return true;
}

export function nearestTeammate(world, player, minDist = 40) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== player.team || p === player) continue;
    const d = Math.hypot(p.x - player.x, p.y - player.y);
    if (d > minDist && d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

export function nearestToBall(world, teamId) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== teamId) continue;
    const d = Math.hypot(p.x - world.ball.x, p.y - world.ball.y);
    if (d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

export function tryTakeBall(world, player) {
  const ball = world.ball;
  if (ball.owner) {
    // Tackle: close in on a dribbler and knock the ball loose.
    const owner = ball.owner;
    if (owner.team === player.team || player.kickCooldown > 0) return false;
    const d = Math.hypot(player.x - owner.x, player.y - owner.y);
    if (d < PLAYER.tackleRange) {
      const dirX = player.x - owner.x;
      const dirY = player.y - owner.y;
      kickBall(world, owner, dirX, dirY, 200, false);
      ball.lastTouch = player;
      player.kickCooldown = 0.4;
      return true;
    }
    return false;
  }
  // Loose ball: first player close enough traps it. A fast shot can only be
  // stopped by a keeper, who parries it away instead of catching it.
  const d = Math.hypot(player.x - ball.x, player.y - ball.y);
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  if (d < PLAYER.radius + MATCH.ballRadius + 6) {
    if (ballSpeed >= 560) {
      if (player.role === 'keeper' && ballSpeed <= AI.keeperSaveSpeed) {
        // Parry: knock the ball sideways and away from goal, deadened.
        const awayX = player.team === 'home' ? 1 : -1;
        const up = ball.y < world.pitch.cy ? -1 : 1;
        ball.vx = awayX * 300;
        ball.vy = up * 260;
        ball.vz = 60;
        ball.lastTouch = player;
        player.kickCooldown = 0.5;
        return true;
      }
      return false;
    }
    ball.owner = player;
    player.hasBall = true;
    ball.lastTouch = player;
    return true;
  }
  return false;
}

export function updateWorld(world, dt, controlled) {
  if (world.phase === 'play') {
    world.clock -= dt;
    world.phaseTime += dt;
    if (world.clock <= 0) {
      world.clock = 0;
      endMatch(world);
      return;
    }
  }
  if (world.phase === 'goal') {
    world.phaseTime += dt;
    world.crowdExcitement = Math.max(0, world.crowdExcitement - dt * 0.4);
    if (world.phaseTime >= MATCH.goalCelebrationSeconds) {
      if (world.score.home >= MATCH.winGoals || world.score.away >= MATCH.winGoals) {
        endMatch(world);
      } else {
        resetPositions(world, world.goalTeam === 'home' ? 'away' : 'home');
        world.phase = 'countdown';
        world.phaseTime = 0;
      }
    }
  }
  if (world.phase === 'countdown') {
    world.phaseTime += dt;
    if (world.phaseTime >= 1) {
      world.phase = 'play';
      world.phaseTime = 0;
    }
  }
  if (world.messageTime > 0) world.messageTime -= dt;

  // The controlled player (the human) is moved by input.js; everyone else
  // is driven by the simple AI in this file.
  for (const p of world.players) {
    if (p === controlled) continue;
    updateAI(world, p, dt);
  }
  applyPlayerPhysics(world, dt);
  moveBall(world, dt);
  // Nobody traps or tackles during a goal celebration: the ball stays dead
  // in the net until the next kickoff.
  if (world.phase === 'play') {
    for (const p of world.players) tryTakeBall(world, p);
  }
}

function endMatch(world) {
  world.phase = 'fulltime';
  world.phaseTime = 0;
  if (world.score.home > world.score.away) world.winner = 'home';
  else if (world.score.away > world.score.home) world.winner = 'away';
  else world.winner = 'draw';
  world.crowdExcitement = world.winner === 'draw' ? 0.3 : 0.8;
}

export function startMatch(world) {
  world.score = { home: 0, away: 0 };
  world.clock = MATCH.durationSeconds;
  world.stats = { shots: { home: 0, away: 0 }, passes: { home: 0, away: 0 } };
  world.winner = null;
  world.goalScorer = null;
  world.goalTeam = null;
  resetPositions(world, 'home');
  world.phase = 'countdown';
  world.phaseTime = 0;
  world.message = 'KICK OFF';
  world.messageTime = 1;
}

export function moveControlledPlayer(world, player, dx, dy, dt, sprint) {
  movePlayer(world, player, dx, dy, dt, sprint);
}

// ---- Simple AI: chase, support, press and shoot ----

function updateAI(world, p, dt) {
  p.aiTimer -= dt;
  if (p.aiTimer <= 0) {
    p.aiTimer = AI.thinkEverySeconds;
    p.aiTarget = pickAITarget(world, p);
  }
  const target = p.aiTarget;
  if (!target) return;
  // Right after kickoff the pressing team holds its shape for a beat, so
  // the team with the ball gets a moment to build a move.
  if ((world.phase === 'play' || world.phase === 'countdown') && world.phaseTime < 1.2 && p.role !== 'keeper' && world.ball.owner && world.ball.owner.team !== p.team) {
    const dx = p.homeX - p.x;
    const dy = p.homeY - p.y;
    if (Math.hypot(dx, dy) > 8) movePlayer(world, p, dx, dy, dt, false);
    return;
  }
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 8) return;
  const sprint = dist > 180 && p.stamina > PLAYER.lowStamina;
  movePlayer(world, p, dx, dy, dt, sprint);

  // The AI shoots when close to goal, passes when pressed, and the keeper
  // stays near its line until the ball comes close.
  if (world.ball.owner === p && p.kickCooldown <= 0) {
    const { pitch } = world;
    const goalX = p.team === 'home' ? pitch.x + pitch.w : pitch.x;
    const goalDist = Math.hypot(goalX - p.x, pitch.cy - p.y);
    if (goalDist < AI.shootDistance && Math.abs(p.y - pitch.cy) < AI.shootLane) {
      shootAtGoal(world, p);
    } else {
      const nearestFoe = nearestFoeDistance(world, p);
      if (nearestFoe < 46) {
        const mate = nearestTeammate(world, p);
        if (mate) passToTeammate(world, p, mate);
      }
    }
  }
}

function nearestFoeDistance(world, p) {
  let best = Infinity;
  for (const q of world.players) {
    if (q.team === p.team) continue;
    best = Math.min(best, Math.hypot(q.x - p.x, q.y - p.y));
  }
  return best;
}

function pickAITarget(world, p) {
  const ball = world.ball;
  const { pitch } = world;
  const ballDist = Math.hypot(ball.x - p.x, ball.y - p.y);

  if (p.role === 'keeper') {
    // The keeper guards the mouth and only rushes out for a close ball.
    const goalX = p.team === 'home' ? pitch.x + 14 : pitch.x + pitch.w - 14;
    const danger = p.team === 'home' ? ball.x < pitch.x + 260 : ball.x > pitch.x + pitch.w - 260;
    if (danger && ballDist < AI.keeperReach + 120) return { x: ball.x, y: ball.y };
    return { x: goalX, y: pitch.cy + (ball.y - pitch.cy) * 0.45 };
  }

  if (ball.owner === p) {
    // With the ball: drive toward the opposing goal, drifting wide.
    const goalX = p.team === 'home' ? pitch.x + pitch.w : pitch.x;
    const lane = p.index % 2 === 0 ? -60 : 60;
    return { x: goalX, y: Math.max(pitch.y + 60, Math.min(pitch.y + pitch.h - 60, pitch.cy + lane)) };
  }

  if (ball.owner && ball.owner.team === p.team) {
    // Teammate has it: spread out to offer a passing lane.
    return { x: p.homeX + (p.team === 'home' ? 60 : -60), y: p.homeY };
  }

  // The other team has it: the nearest two press, the rest hold shape.
  const chaser = nearestToBall(world, p.team);
  const second = [...world.players]
    .filter((q) => q.team === p.team && q !== chaser)
    .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y))[0];
  if (p === chaser || p === second) {
    if (ballDist < AI.pressDistance + 160) return { x: ball.x, y: ball.y };
  }
  // Hold a compact shape between the ball and our own goal.
  const goalX = p.team === 'home' ? pitch.x : pitch.x + pitch.w;
  return {
    x: p.homeX * 0.6 + ball.x * 0.25 + goalX * 0.15,
    y: p.homeY * 0.7 + ball.y * 0.3,
  };
}
