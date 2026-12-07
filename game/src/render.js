// render.js — everything drawn on the canvas.
// Draws the stadium (stands, crowd, pitch markings), the players and kits,
// the ball with its shadow and trail, the scoreboard, the clock, and the
// menu / goal / full-time overlays. No game logic lives here.

import { PITCH, MATCH, PLAYER, TEAMS, CROWD } from './config.js';
import { goalMouth } from './world.js';

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.closePath();
}

export function drawStadium(ctx, world, time) {
  const { width, height } = PITCH;
  // Night-sky surround and the stands.
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#0d1b2e');
  sky.addColorStop(1, '#12283f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Floodlight glow in the corners.
  ctx.save();
  ctx.globalAlpha = 0.10;
  ctx.fillStyle = '#fff8d6';
  for (const [x, y] of [[70, 40], [width - 70, 40], [70, height - 40], [width - 70, height - 40]]) {
    const glow = ctx.createRadialGradient(x, y, 4, x, y, 130);
    glow.addColorStop(0, '#fff8d6');
    glow.addColorStop(1, 'rgba(255,248,214,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 130, y - 130, 260, 260);
  }
  ctx.restore();

  drawCrowd(ctx, world, time);
  drawPitch(ctx, world);
}

function drawCrowd(ctx, world, time) {
  const { width, height, margin } = PITCH;
  const excitement = world.crowdExcitement;
  const bounce = excitement > 0.15;
  for (let row = 0; row < CROWD.rows; row++) {
    const y = margin - 14 - row * 9;
    if (y < 6) continue;
    for (let i = 0; i < CROWD.perRow; i++) {
      const x = 14 + (i + 0.5) * ((width - 28) / CROWD.perRow);
      const color = CROWD.colors[(i * 7 + row * 3) % CROWD.colors.length];
      const jump = bounce ? Math.abs(Math.sin(time * 9 + i * 0.9 + row)) * 5 * excitement : 0;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y - jump, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Bottom stand, mirrored.
  for (let row = 0; row < CROWD.rows; row++) {
    const y = height - margin + 14 + row * 9;
    if (y > height - 6) continue;
    for (let i = 0; i < CROWD.perRow; i++) {
      const x = 14 + (i + 0.5) * ((width - 28) / CROWD.perRow);
      const color = CROWD.colors[(i * 5 + row * 11) % CROWD.colors.length];
      const jump = bounce ? Math.abs(Math.sin(time * 9 + i * 0.9 + row + 2)) * 5 * excitement : 0;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y - jump, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPitch(ctx, world) {
  const { pitch } = world;
  const { x, y, w, h, cx, cy } = pitch;

  // Mowed stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3da35a' : '#35944f';
    ctx.fillRect(x + (w / 10) * i, y, w / 10, h);
  }
  // Soft vignette on the grass.
  const shade = ctx.createRadialGradient(cx, cy, 60, cx, cy, 620);
  shade.addColorStop(0, 'rgba(255,255,255,0.06)');
  shade.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = shade;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = PITCH.lineWidth;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(cx, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, PITCH.centerRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, six-yard boxes and arcs, both ends.
  for (const side of ['left', 'right']) {
    const bx = side === 'left' ? x : x + w - PITCH.boxWidth;
    ctx.strokeRect(bx, cy - PITCH.boxHeight / 2, PITCH.boxWidth, PITCH.boxHeight);
    const six = 52;
    const sx = side === 'left' ? x : x + w - six;
    ctx.strokeRect(sx, cy - 96, six, 192);
    ctx.beginPath();
    ctx.arc(side === 'left' ? x + PITCH.boxWidth : x + w - PITCH.boxWidth, cy, PITCH.arcRadius, side === 'left' ? -0.9 : Math.PI - 0.9, side === 'left' ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(side === 'left' ? x + 96 : x + w - 96, cy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Corner arcs.
  for (const [cxp, cyp, a0, a1] of [
    [x, y, 0, Math.PI / 2],
    [x + w, y, Math.PI / 2, Math.PI],
    [x + w, y + h, Math.PI, Math.PI * 1.5],
    [x, y + h, Math.PI * 1.5, Math.PI * 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cxp, cyp, 14, a0, a1);
    ctx.stroke();
  }

  drawGoals(ctx, world);
}

function drawGoals(ctx, world) {
  const { pitch } = world;
  for (const side of ['left', 'right']) {
    const mouth = goalMouth(pitch, side);
    const gx = side === 'left' ? mouth.x - PITCH.goalDepth : mouth.x;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, mouth.top, PITCH.goalDepth, mouth.bottom - mouth.top);
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const ny = mouth.top + ((mouth.bottom - mouth.top) / 4) * i;
      ctx.beginPath();
      ctx.moveTo(gx, ny);
      ctx.lineTo(gx + PITCH.goalDepth, ny);
      ctx.stroke();
    }
    for (let i = 0; i <= 2; i++) {
      const nx = gx + (PITCH.goalDepth / 2) * i;
      ctx.beginPath();
      ctx.moveTo(nx, mouth.top);
      ctx.lineTo(nx, mouth.bottom);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(mouth.x, mouth.top);
    ctx.lineTo(mouth.x, mouth.bottom);
    ctx.stroke();
  }
}

function drawPlayer(ctx, player, controlled, time) {
  const team = TEAMS[player.team];
  const r = PLAYER.radius;
  const bob = player.sprinting ? Math.sin(time * 18 + player.index) * 1.5 : 0;

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + r * 0.85, r * 0.9, r * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Controlled-player ring.
  if (player === controlled) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, r + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - r - 16);
    ctx.lineTo(player.x - 6, player.y - r - 26);
    ctx.lineTo(player.x + 6, player.y - r - 26);
    ctx.closePath();
    ctx.fill();
  }

  // Body: shirt with trim, shorts, head.
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.arc(player.x, player.y + r * 0.55, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y - bob, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(player.x, player.y - bob, r - 1.5, 0, Math.PI * 2);
  ctx.stroke();
  // Shirt number stripe.
  ctx.fillStyle = team.trim;
  ctx.fillRect(player.x - 1.5, player.y - r * 0.5 - bob, 3, r * 0.8);
  // Head.
  ctx.fillStyle = player.skin;
  ctx.beginPath();
  ctx.arc(player.x, player.y - r - 7 - bob, 7.5, 0, Math.PI * 2);
  ctx.fill();
  // Hair cap.
  ctx.fillStyle = '#2b2118';
  ctx.beginPath();
  ctx.arc(player.x, player.y - r - 9 - bob, 7.5, Math.PI, Math.PI * 2);
  ctx.fill();

  // Stamina bar under a tired player.
  if (player.stamina < PLAYER.lowStamina + 15) {
    const w = 26;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(player.x - w / 2, player.y + r + 10, w, 4);
    ctx.fillStyle = player.stamina < PLAYER.lowStamina ? '#ef476f' : '#ffd166';
    ctx.fillRect(player.x - w / 2, player.y + r + 10, w * (player.stamina / 100), 4);
  }
}

export function drawBall(ctx, ball, time) {
  // Trail while it flies.
  if (ball.trail.length > 2) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ball.trail.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  }
  const r = MATCH.ballRadius;
  const lift = ball.z * 0.55;
  const scale = 1 + ball.z / 220;
  // Shadow stays on the ground, shrinking as the ball rises.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + r * 0.8, r * (1 - Math.min(0.5, ball.z / 300)), r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ball: white with black patches, rotating while it rolls.
  ctx.save();
  ctx.translate(ball.x, ball.y - lift);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  const rot = (ball.x + ball.y) * 0.02 + time * 0.4;
  ctx.fillStyle = '#222222';
  for (let i = 0; i < 5; i++) {
    const a = rot + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawScoreboard(ctx, world) {
  const { width } = PITCH;
  const boardW = 460;
  const boardH = 44;
  const x = (width - boardW) / 2;
  const y = 6;
  ctx.save();
  ctx.fillStyle = 'rgba(10,18,32,0.88)';
  roundRect(ctx, x, y, boardW, boardH, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // One row, left to right: EMB · score · clock · TID. Nothing overlaps.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText('EMB', x + 46, y + boardH / 2);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillText('TID', x + boardW - 46, y + boardH / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${world.score.home} – ${world.score.away}`, x + 168, y + boardH / 2);
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(formatClock(world.clock), x + boardW - 168, y + boardH / 2);
  ctx.restore();

  // Match label and phase tag, top-left.
  ctx.save();
  ctx.fillStyle = 'rgba(10,18,32,0.75)';
  roundRect(ctx, 10, 6, 168, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('HARBOR PARK  ·  2:00', 20, 22);
  ctx.restore();

  // Phase tag, top-right.
  const phaseLabel = world.phase === 'play' ? 'LIVE' : world.phase.toUpperCase();
  ctx.save();
  ctx.fillStyle = world.phase === 'play' ? '#06d6a0' : '#ffd166';
  roundRect(ctx, width - 92, 6, 82, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#0d1b2e';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(phaseLabel, width - 51, 22);
  ctx.restore();
}

function drawCenterBanner(ctx, title, subtitle, color) {
  const { width, height } = PITCH;
  ctx.save();
  ctx.fillStyle = 'rgba(8,14,26,0.72)';
  ctx.fillRect(0, height / 2 - 92, width, 184);
  ctx.fillStyle = color;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, width / 2, height / 2 - 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(subtitle, width / 2, height / 2 + 34);
  ctx.restore();
}

export function drawOverlay(ctx, world, time) {
  const { width, height } = PITCH;
  if (world.phase === 'menu') {
    ctx.save();
    ctx.fillStyle = 'rgba(8,14,26,0.66)';
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('HARBOR PARK KICKOFF', width / 2, 168);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Ember FC  vs  Tide FC', width / 2, 216);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#d7e3f4';
    ctx.fillText('2-minute match  ·  first to 3 goals wins  ·  5-a-side', width / 2, 252);
    ctx.fillStyle = '#06d6a0';
    roundRect(ctx, width / 2 - 150, 292, 300, 54, 12);
    ctx.fill();
    ctx.fillStyle = '#0d1b2e';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('▶  START MATCH', width / 2, 320);
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Move: WASD / Arrows or click the pitch  ·  Sprint: Shift', width / 2, 392);
    ctx.fillText('Shoot: Space or X  ·  Pass: C or Z  ·  Switch player: Tab', width / 2, 418);
    ctx.fillText('Click while holding the ball to kick toward the click', width / 2, 444);
    ctx.fillStyle = '#8fa3bf';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('An original game — no copied teams, art or music.', width / 2, 486);
    ctx.restore();
    return;
  }
  if (world.phase === 'countdown') {
    const n = Math.ceil(MATCH.kickoffCountdownSeconds - world.phaseTime);
    drawCenterBanner(ctx, String(Math.max(1, n)), world.message || 'Get ready…', '#ffd166');
    return;
  }
  if (world.phase === 'goal') {
    const team = TEAMS[world.goalTeam];
    drawCenterBanner(ctx, 'GOAL!', `${team.name} score — ${world.score.home} : ${world.score.away}`, team.shirt);
    return;
  }
  if (world.phase === 'fulltime') {
    const title =
      world.winner === 'draw' ? 'DRAW!' : `${TEAMS[world.winner].name.toUpperCase()} WIN!`;
    const sub =
      world.winner === 'draw'
        ? `Honours even — ${world.score.home} : ${world.score.away}`
        : `Final score  ${world.score.home} : ${world.score.away}   ·   Shots EMB ${world.stats.shots.home} – TID ${world.stats.shots.away}   ·   Passes EMB ${world.stats.passes.home} – TID ${world.stats.passes.away}`;
    drawCenterBanner(ctx, title, sub, world.winner === 'draw' ? '#ffd166' : TEAMS[world.winner].shirt);
    ctx.save();
    ctx.fillStyle = '#06d6a0';
    roundRect(ctx, width / 2 - 150, height / 2 + 66, 300, 48, 12);
    ctx.fill();
    ctx.fillStyle = '#0d1b2e';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('↻  PLAY AGAIN  (Enter)', width / 2, height / 2 + 91);
    ctx.restore();
    return;
  }
  // In play: a short-lived message (kickoff, goal) floats above the pitch.
  if (world.messageTime > 0 && world.message) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, world.messageTime);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.message, width / 2, 120);
    ctx.restore();
  }
}

export function drawGame(ctx, world, controlled, time) {
  drawStadium(ctx, world, time);
  // Draw the away team first so the home team reads on top near the ball.
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, controlled, time);
  drawBall(ctx, world.ball, time);
  drawScoreboard(ctx, world);
  drawOverlay(ctx, world, time);
}
