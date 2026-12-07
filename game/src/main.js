// main.js — the game loop and the glue between world, input and render.
// Boots the canvas, owns the animation frame, switches the controlled
// player, starts and restarts matches, and applies ?shot= states.

import { PITCH, MATCH } from './config.js';
import { makeWorld, startMatch, nearestToBall, updateWorld } from './world.js';
import { makeInput, applyHumanInput } from './input.js';
import { drawGame } from './render.js';
import { shotFromQuery, makeWorldForShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = PITCH.width;
canvas.height = PITCH.height;

const shotName = shotFromQuery();
let world = makeWorldForShot(shotName);
const input = makeInput(canvas);

// The human plays for Ember FC (home). Control follows the Ember player
// nearest the ball whenever the ball changes hands.
let controlled = nearestToBall(world, 'home');

function pickControlledPlayer() {
  const next = nearestToBall(world, 'home');
  if (next) controlled = next;
}

let lastTime = performance.now();
let elapsed = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;

  if (world.phase === 'play' || world.phase === 'goal' || world.phase === 'countdown') {
    const before = world.ball.owner;
    controlled = applyHumanInput(world, input, controlled, dt);
    updateWorld(world, dt, controlled);
    // Re-pick the controlled player when the ball changes hands.
    if (world.ball.owner !== before && world.phase === 'play') pickControlledPlayer();
    if (world.phase === 'play' && world.ball.owner && world.ball.owner.team === 'away') {
      pickControlledPlayer();
    }
  }

  drawGame(ctx, world, controlled, elapsed);
  requestAnimationFrame(frame);
}

// Start / restart from the menu and the full-time screen.
function startFromOverlay() {
  if (world.phase === 'menu' || world.phase === 'fulltime') {
    startMatch(world);
    pickControlledPlayer();
  }
}

canvas.addEventListener('pointerdown', (event) => {
  if (world.phase === 'menu' || world.phase === 'fulltime') {
    // A click on the big button starts the match.
    const rect = canvas.getBoundingClientRect();
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    const buttonTop = world.phase === 'menu' ? 292 : PITCH.height / 2 + 66;
    const buttonBottom = buttonTop + (world.phase === 'menu' ? 54 : 48);
    if (y >= buttonTop && y <= buttonBottom) startFromOverlay();
  }
});

window.addEventListener('keydown', (event) => {
  if (event.code === 'Enter' || event.code === 'Space') startFromOverlay();
  if (event.code === 'KeyR' && world.phase === 'fulltime') startFromOverlay();
});

// Expose a tiny handle for play-testing and screenshots.
window.__harborPark = {
  world: () => world,
  controlled: () => controlled,
  start: startFromOverlay,
  shot: shotName,
};

requestAnimationFrame(frame);

// Keep the match length honest on the scoreboard even before kickoff.
if (world.phase === 'menu') world.clock = MATCH.durationSeconds;
