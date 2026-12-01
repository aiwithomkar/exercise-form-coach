import { PERFORMANCE, COLORS, SKELETON_CONNECTIONS } from '../utils/constants.js';

// ===== PARTICLE TRAIL SYSTEM =====
const MAX_PARTICLES = 200;
const TRAIL_LENGTH = 6;       // max trail points per joint
const SPEED_THRESHOLD = 0.005; // minimum movement to spawn particles

let particles = [];
let prevPositions = null; // previous frame joint positions

/**
 * A single particle in the trail system.
 */
class TrailParticle {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    this.life = 1.0;
    this.decay = 0.03 + Math.random() * 0.02;
    this.size = 2 + Math.random() * 3;
    this.color = color;
    this.vx = (Math.random() - 0.5) * 0.5;
    this.vy = (Math.random() - 0.5) * 0.5;
  }

  update() {
    this.life -= this.decay;
    this.x += this.vx;
    this.y += this.vy;
    this.vx *= 0.95;
    this.vy *= 0.95;
  }

  draw(ctx) {
    if (this.life <= 0) return;
    ctx.globalAlpha = this.life * 0.6;
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size * this.life, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Spawn trail particles for joints that moved significantly.
 */
function updateTrails(landmarks, hasIssues, canvasW, canvasH) {
  const trailColor = hasIssues ? COLORS.ERROR : COLORS.PRIMARY;

  // Key joints to track for trails (major movement joints)
  const trailJoints = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]; // shoulders, elbows, wrists, hips, knees, ankles

  if (!prevPositions) {
    prevPositions = new Map();
    for (const idx of trailJoints) {
      const lm = landmarks[idx];
      if (lm && lm.visibility >= PERFORMANCE.VISIBILITY_THRESHOLD) {
        prevPositions.set(idx, { x: lm.x, y: lm.y });
      }
    }
    return;
  }

  for (const idx of trailJoints) {
    const lm = landmarks[idx];
    if (!lm || lm.visibility < PERFORMANCE.VISIBILITY_THRESHOLD) continue;

    const prev = prevPositions.get(idx);
    if (!prev) {
      prevPositions.set(idx, { x: lm.x, y: lm.y });
      continue;
    }

    const dx = lm.x - prev.x;
    const dy = lm.y - prev.y;
    const speed = Math.sqrt(dx * dx + dy * dy);

    if (speed > SPEED_THRESHOLD && particles.length < MAX_PARTICLES) {
      // Spawn 1-3 particles based on speed
      const count = Math.min(3, Math.floor(speed / SPEED_THRESHOLD));
      for (let i = 0; i < count; i++) {
        particles.push(new TrailParticle(
          lm.x * canvasW,
          lm.y * canvasH,
          trailColor,
        ));
      }
    }

    prevPositions.set(idx, { x: lm.x, y: lm.y });
  }
}

/**
 * Update and draw all active particles.
 */
function drawParticles(ctx) {
  ctx.save();
  for (const p of particles) {
    p.update();
    p.draw(ctx);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;

  // Remove dead particles
  particles = particles.filter((p) => p.life > 0);
}

/**
 * Reset particle system (on workout end/restart).
 */
export function resetParticles() {
  particles = [];
  prevPositions = null;
}

/**
 * Draw the body skeleton: connection lines between joints + landmark dots.
 * Green/cyan for good form, red for bad form.
 * Includes particle trails for moving joints.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {Array} landmarks - 33 smoothed landmark objects { x, y, z, visibility }
 * @param {boolean} hasIssues - true if form issues are active
 * @param {number} canvasW - canvas pixel width
 * @param {number} canvasH - canvas pixel height
 */
export function drawSkeleton(ctx, landmarks, hasIssues, canvasW, canvasH) {
  // Update and draw particle trails
  updateTrails(landmarks, hasIssues, canvasW, canvasH);
  drawParticles(ctx);

  // Motion glow: brighter glow on joints that are moving fast
  const glowIntensity = hasIssues ? 4 : 8;

  // Connection lines
  ctx.strokeStyle = hasIssues ? COLORS.SKELETON_BAD_LINE : COLORS.SKELETON_GOOD_LINE;
  ctx.lineWidth = COLORS.SKELETON_LINE_WIDTH;
  ctx.lineCap = 'round';
  ctx.shadowColor = hasIssues ? COLORS.ERROR_DIM : COLORS.PRIMARY_GLOW;
  ctx.shadowBlur = glowIntensity;

  for (const [a, b] of SKELETON_CONNECTIONS) {
    const p1 = landmarks[a];
    const p2 = landmarks[b];
    if (!p1 || !p2) continue;
    if (p1.visibility < PERFORMANCE.VISIBILITY_THRESHOLD || p2.visibility < PERFORMANCE.VISIBILITY_THRESHOLD) continue;

    ctx.beginPath();
    ctx.moveTo(p1.x * canvasW, p1.y * canvasH);
    ctx.lineTo(p2.x * canvasW, p2.y * canvasH);
    ctx.stroke();
  }

  // Joint dots with motion-based glow
  ctx.fillStyle = hasIssues ? COLORS.SKELETON_BAD_JOINT : COLORS.SKELETON_GOOD_JOINT;

  for (const lm of landmarks) {
    if (lm.visibility < PERFORMANCE.VISIBILITY_THRESHOLD) continue;

    const px = lm.x * canvasW;
    const py = lm.y * canvasH;

    // Enhanced glow for joints
    ctx.shadowColor = hasIssues ? COLORS.ERROR_DIM : COLORS.CYAN_GLOW;
    ctx.shadowBlur = 10;

    ctx.beginPath();
    ctx.arc(px, py, COLORS.SKELETON_JOINT_RADIUS, 0, 2 * Math.PI);
    ctx.fill();
  }

  ctx.shadowBlur = 0;
}

/**
 * Draw HUD overlay: kne angle, back angle, phase, rep count, FPS, score bar,
 * and warnings. Positions sensor data on the left and score bar on the right.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state - { kneeAngle, backAngle, phase, repCount, fps, score, issues }
 * @param {number} canvasW - canvas pixel width
 * @param {number} canvasH - canvas pixel height
 */
export function drawOverlay(ctx, state, canvasW, canvasH) {
  const {
    kneeAngle = null,
    backAngle = null,
    phase = '',
    repCount = 0,
    fps = 0,
    score = 100,
    issues = [],
  } = state;

  const padding = 16;
  const lineHeight = 18;
  const columnW = 80;

  // Left column: sensor data
  const leftX = padding;
  let leftY = padding + lineHeight;

  ctx.textBaseline = 'top';
  ctx.font = '13px "JetBrains Mono", monospace';
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 3;

  const leftLines = [
    { label: 'KNEE', value: kneeAngle !== null ? `${Math.round(kneeAngle)}°` : '—', color: COLORS.CYAN },
    { label: 'BACK', value: backAngle !== null ? `${Math.round(backAngle)}°` : '—', color: COLORS.CYAN },
    { label: 'PHASE', value: phase || '—', color: COLORS.PRIMARY },
    { label: 'REPS', value: repCount, color: COLORS.PRIMARY },
    { label: 'FPS', value: fps || '—', color: COLORS.TEXT_MUTED },
  ];

  for (const line of leftLines) {
    ctx.fillStyle = COLORS.TEXT_MUTED;
    ctx.fillText(`${line.label} `, leftX, leftY);
    ctx.fillStyle = line.color;
    ctx.fillText(String(line.value), leftX + 50, leftY);
    leftY += lineHeight;
  }

  // Score bar (top-right)
  const barWidth = 130;
  const barHeight = 14;
  const barX = canvasW - padding - barWidth;
  const barY = padding + 2;

  ctx.font = '11px "JetBrains Mono", monospace';
  ctx.fillStyle = COLORS.TEXT_MUTED;
  ctx.textAlign = 'right';
  ctx.fillText('FORM', barX + barWidth + 50, barY);

  // Bar background
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(barX, barY + 14, barWidth, barHeight);

  // Bar fill — color by score tier
  const currentScore = typeof score === 'number' ? score : 100;
  const fillColor = currentScore >= 70
    ? COLORS.PRIMARY
    : currentScore >= 40
    ? COLORS.WARNING
    : COLORS.ERROR;

  ctx.fillStyle = fillColor;
  ctx.shadowColor = currentScore >= 70 ? COLORS.PRIMARY_GLOW : 'rgba(0,0,0,0.4)';
  ctx.fillRect(barX, barY + 14, (currentScore / 100) * barWidth, barHeight);

  // Score number
  ctx.textAlign = 'left';
  ctx.font = '18px "JetBrains Mono", bold';
  ctx.fillStyle = fillColor;
  ctx.fillText(String(currentScore), barX + barWidth + 8, barY + 10);

  // Warning text (centered near bottom)
  if (issues.length > 0) {
    const message = issues[0].message;
    ctx.font = '14px "DM Sans", sans-serif';
    ctx.fillStyle = COLORS.WARNING;
    ctx.textAlign = 'center';
    ctx.fillText(message, canvasW / 2, canvasH - 36);
    ctx.textAlign = 'left';
  }

  ctx.shadowBlur = 0;
}
