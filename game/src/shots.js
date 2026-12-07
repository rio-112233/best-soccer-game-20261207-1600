// shots.js — deterministic states for screenshots and quick demos.
// ?shot=menu | play | goal picks a fixed, readable moment of the game so a
// screenshot always shows the same thing. The live game never uses these.

import { MATCH } from './config.js';
import { makeWorld, resetPositions, startMatch } from './world.js';

export function applyShot(world, name) {
  if (name === 'menu') {
    // The cover: the full pitch, both teams in formation, ball on the spot,
    // scoreboard and clock visible behind the menu panel.
    resetPositions(world, 'home');
    world.phase = 'menu';
    world.phaseTime = 0;
    return true;
  }
  if (name === 'play') {
    // Mid-match: Ember attacking, the ball loose near the Tide box, clock run.
    startMatch(world);
    world.phase = 'play';
    world.clock = 96; // 1:36 left
    world.score = { home: 1, away: 0 };
    const ember = world.players.filter((p) => p.team === 'home');
    const tide = world.players.filter((p) => p.team === 'away');
    const striker = ember.find((p) => p.role === 'forward');
    striker.x = 640;
    striker.y = 300;
    striker.faceX = 1;
    striker.faceY = 0;
    striker.hasBall = true;
    world.ball.owner = striker;
    world.ball.x = striker.x + 22;
    world.ball.y = striker.y;
    const mate = ember.find((p) => p.role === 'midfield');
    mate.x = 560;
    mate.y = 210;
    const defender = tide.find((p) => p.role === 'defender');
    defender.x = 700;
    defender.y = 330;
    const keeper = tide.find((p) => p.role === 'keeper');
    keeper.x = 880;
    keeper.y = 330;
    return true;
  }
  if (name === 'goal') {
    // Goal moment: the ball in the net, the crowd jumping, GOAL! banner up.
    startMatch(world);
    world.phase = 'goal';
    world.phaseTime = 0.6;
    world.clock = 54; // 0:54 left
    world.score = { home: 2, away: 1 };
    world.goalTeam = 'home';
    world.goalScorer = world.players.find((p) => p.team === 'home' && p.role === 'forward');
    world.crowdExcitement = 1;
    world.message = 'GOAL!';
    world.messageTime = MATCH.goalCelebrationSeconds;
    world.ball.owner = null;
    world.ball.x = world.pitch.x + world.pitch.w + 14;
    world.ball.y = world.pitch.cy - 28;
    world.ball.vx = 0;
    world.ball.vy = 0;
    const scorer = world.goalScorer;
    scorer.x = 800;
    scorer.y = 260;
    scorer.faceX = 1;
    const mate = world.players.find((p) => p.team === 'home' && p.role === 'midfield');
    mate.x = 700;
    mate.y = 250;
    const keeper = world.players.find((p) => p.team === 'away' && p.role === 'keeper');
    keeper.x = 870;
    keeper.y = 350;
    return true;
  }
  return false;
}

export function shotFromQuery() {
  const params = new URLSearchParams(window.location.search);
  return params.get('shot');
}

export function makeWorldForShot(name) {
  const world = makeWorld();
  if (name && applyShot(world, name)) return world;
  return world;
}
