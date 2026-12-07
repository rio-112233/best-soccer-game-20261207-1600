// input.js — keyboard and mouse controls for the human player.
// WASD / arrows move, Shift sprints, Space or X shoots, C or Z passes,
// Tab switches to the nearest teammate, mouse click sets a move target and
// click-drag aims a kick. All input state lives here; main.js reads it.

import { PLAYER } from './config.js';
import {
  nearestTeammate,
  passToTeammate,
  shootAtGoal,
  kickBall,
  moveControlledPlayer,
} from './world.js';

const MOVE_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export function makeInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, down: false, target: null },
    shootPressed: false,
    passPressed: false,
    switchPressed: false,
    canvas,
  };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    input.keys.add(event.code);
    if (event.code === 'Space' || event.code === 'KeyX') {
      input.shootPressed = true;
      event.preventDefault();
    }
    if (event.code === 'KeyC' || event.code === 'KeyZ') input.passPressed = true;
    if (event.code === 'Tab') {
      input.switchPressed = true;
      event.preventDefault();
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    const pos = canvasPosition(canvas, event);
    input.mouse.x = pos.x;
    input.mouse.y = pos.y;
    input.mouse.down = true;
    input.mouse.target = pos;
  });
  canvas.addEventListener('pointermove', (event) => {
    const pos = canvasPosition(canvas, event);
    input.mouse.x = pos.x;
    input.mouse.y = pos.y;
    if (input.mouse.down) input.mouse.target = pos;
  });
  window.addEventListener('pointerup', () => {
    input.mouse.down = false;
  });

  return input;
}

function canvasPosition(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

export function readMoveDirection(input) {
  let dx = 0;
  let dy = 0;
  for (const code of input.keys) {
    const dir = MOVE_KEYS[code];
    if (dir) {
      dx += dir[0];
      dy += dir[1];
    }
  }
  // Mouse: clicking the pitch sets a move target the player runs toward.
  if (input.mouse.target && dx === 0 && dy === 0) {
    return { dx: 0, dy: 0, mouse: true };
  }
  return { dx, dy, mouse: false };
}

export function isSprinting(input) {
  return input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
}

// Apply one frame of human input to the controlled player. Returns the
// player that should be controlled next (Tab switching changes it).
export function applyHumanInput(world, input, controlled, dt) {
  if (!controlled || world.phase !== 'play') return controlled;

  let next = controlled;
  if (input.switchPressed) {
    input.switchPressed = false;
    const mate = nearestTeammate(world, controlled, 0);
    if (mate) next = mate;
    return next;
  }

  const move = readMoveDirection(input);
  let dx = move.dx;
  let dy = move.dy;
  if (move.mouse && input.mouse.target) {
    const tx = input.mouse.target.x - controlled.x;
    const ty = input.mouse.target.y - controlled.y;
    const dist = Math.hypot(tx, ty);
    if (dist < 10) {
      input.mouse.target = null;
    } else {
      dx = tx / dist;
      dy = ty / dist;
    }
  }
  const sprint = isSprinting(input);
  if (dx !== 0 || dy !== 0) {
    // The human obeys the same movement physics as every other player.
    moveControlledPlayer(world, controlled, dx, dy, dt, sprint);
  } else {
    controlled.sprinting = false;
    controlled.stamina = Math.min(
      PLAYER.staminaMax,
      controlled.stamina + 22 * dt,
    );
  }

  // Kicks only work while the controlled player has the ball.
  if (world.ball.owner === controlled && controlled.kickCooldown <= 0) {
    if (input.shootPressed) {
      input.shootPressed = false;
      shootAtGoal(world, controlled);
    } else if (input.passPressed) {
      input.passPressed = false;
      const mate = nearestTeammate(world, controlled);
      if (mate) passToTeammate(world, controlled, mate);
    } else if (input.mouse.down && input.mouse.target) {
      // Clicking while holding the ball kicks toward the click point.
      const tx = input.mouse.target.x - controlled.x;
      const ty = input.mouse.target.y - controlled.y;
      if (Math.hypot(tx, ty) > 60) {
        kickBall(world, controlled, tx, ty, PLAYER.kickPower, false);
        input.mouse.target = null;
        input.mouse.down = false;
      }
    }
  } else {
    input.shootPressed = false;
    input.passPressed = false;
  }
  return next;
}
