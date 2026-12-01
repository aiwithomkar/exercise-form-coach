/**
 * Shareable workout summary card generator.
 * Renders a 1080x1080 canvas card and shares via Web Share API with fallbacks.
 */

const SIZE = 1080;
const BG = '#0a0a0f';
const PRIMARY = '#00ff88';
const CYAN = '#00d4ff';
const TEXT = '#e8e8f0';
const TEXT_MUTED = '#6b6b80';
const WARNING = '#ffaa00';
const ERROR = '#ff3344';

/**
 * Generate a share card canvas from session data.
 *
 * @param {object} session - { repCount, avgScore, durationMs, reps, exerciseId, holdTimeMs, holdTimeFormatted }
 * @returns {HTMLCanvasElement}
 */
function renderCard(session) {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, SIZE, SIZE);

  // Subtle grid pattern
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.lineWidth = 1;
  for (let i = 0; i < SIZE; i += 40) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, SIZE);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(SIZE, i);
    ctx.stroke();
  }

  // Top glow
  const glow = ctx.createRadialGradient(SIZE / 2, 0, 0, SIZE / 2, 0, SIZE * 0.6);
  glow.addColorStop(0, 'rgba(0, 255, 136, 0.08)');
  glow.addColorStop(1, 'rgba(0, 255, 136, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, SIZE, SIZE);

  const isPlank = session.exerciseId === 'plank';
  const exerciseName = isPlank ? 'PLANK' : session.exerciseId === 'pushup' ? 'PUSH-UP' : 'SQUAT';

  // Badge
  ctx.fillStyle = PRIMARY;
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AI-POWERED', SIZE / 2, 80);

  // Title
  ctx.fillStyle = TEXT;
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('Exercise Form Coach', SIZE / 2, 160);

  // Exercise name
  ctx.fillStyle = CYAN;
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText(exerciseName, SIZE / 2, 220);

  // Score arc (center)
  const centerX = SIZE / 2;
  const centerY = 440;
  const radius = 140;

  if (isPlank) {
    // Plank: show hold time in center
    drawTimerRing(ctx, centerX, centerY, radius, session.holdTimeMs || 0);

    ctx.fillStyle = TEXT;
    ctx.font = 'bold 72px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(session.holdTimeFormatted || '00:00', centerX, centerY + 20);

    ctx.fillStyle = TEXT_MUTED;
    ctx.font = '28px sans-serif';
    ctx.fillText('HOLD TIME', centerX, centerY + 60);
  } else {
    // Rep-based: show score arc
    const score = session.avgScore || 0;
    drawScoreArc(ctx, centerX, centerY, radius, score);

    ctx.fillStyle = TEXT;
    ctx.font = 'bold 96px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(score, centerX, centerY + 30);

    ctx.fillStyle = TEXT_MUTED;
    ctx.font = '28px sans-serif';
    ctx.fillText('AVG SCORE', centerX, centerY + 70);
  }

  // Stats row
  const statsY = 680;
  const stats = isPlank
    ? [
        { label: 'DURATION', value: formatDuration(session.durationMs) },
        { label: 'HOLD TIME', value: session.holdTimeFormatted || '00:00' },
      ]
    : [
        { label: 'REPS', value: String(session.repCount || 0) },
        { label: 'AVG SCORE', value: String(session.avgScore || 0) },
        { label: 'DURATION', value: formatDuration(session.durationMs) },
      ];

  const statWidth = SIZE / stats.length;
  stats.forEach((stat, i) => {
    const x = statWidth * i + statWidth / 2;

    ctx.fillStyle = PRIMARY;
    ctx.font = 'bold 56px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(stat.value, x, statsY);

    ctx.fillStyle = TEXT_MUTED;
    ctx.font = '24px sans-serif';
    ctx.fillText(stat.label, x, statsY + 36);
  });

  // Rep bars (mini chart) for rep-based exercises
  if (!isPlank && session.reps && session.reps.length > 0) {
    drawMiniChart(ctx, session.reps, 100, 780, SIZE - 200, 120);
  }

  // Divider
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(100, 940);
  ctx.lineTo(SIZE - 100, 940);
  ctx.stroke();

  // Footer
  ctx.fillStyle = TEXT_MUTED;
  ctx.font = '24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AI Exercise Form Coach — 100% browser-based, free, private', SIZE / 2, 990);

  ctx.fillStyle = PRIMARY;
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('Try it yourself!', SIZE / 2, 1035);

  return canvas;
}

function drawScoreArc(ctx, cx, cy, r, score) {
  const startAngle = Math.PI * 0.75;
  const endAngle = Math.PI * 2.25;
  const scoreAngle = startAngle + (score / 100) * (endAngle - startAngle);

  // Background arc
  ctx.beginPath();
  ctx.arc(cx, cy, r, startAngle, endAngle);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Score arc
  const color = score >= 80 ? PRIMARY : score >= 60 ? WARNING : ERROR;
  ctx.beginPath();
  ctx.arc(cx, cy, r, startAngle, scoreAngle);
  ctx.strokeStyle = color;
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Glow
  ctx.shadowColor = color;
  ctx.shadowBlur = 20;
  ctx.beginPath();
  ctx.arc(cx, cy, r, startAngle, scoreAngle);
  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawTimerRing(ctx, cx, cy, r, holdTimeMs) {
  const maxTime = 120000; // 2 min = full ring
  const fraction = Math.min(1, holdTimeMs / maxTime);
  const startAngle = -Math.PI / 2;
  const endAngle = startAngle + fraction * Math.PI * 2;

  // Background ring
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 16;
  ctx.stroke();

  // Progress ring
  ctx.beginPath();
  ctx.arc(cx, cy, r, startAngle, endAngle);
  ctx.strokeStyle = CYAN;
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Glow
  ctx.shadowColor = CYAN;
  ctx.shadowBlur = 20;
  ctx.beginPath();
  ctx.arc(cx, cy, r, startAngle, endAngle);
  ctx.strokeStyle = CYAN;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawMiniChart(ctx, reps, x, y, width, height) {
  const barWidth = Math.min(24, (width - reps.length * 2) / reps.length);
  const totalBarsWidth = reps.length * (barWidth + 2);
  const startX = x + (width - totalBarsWidth) / 2;

  for (let i = 0; i < reps.length; i++) {
    const score = reps[i].formScore || 0;
    const barH = Math.max(4, (score / 100) * height);
    const bx = startX + i * (barWidth + 2);
    const by = y + height - barH;

    const color = score >= 80 ? PRIMARY : score >= 60 ? WARNING : ERROR;
    ctx.fillStyle = color;
    ctx.fillRect(bx, by, barWidth, barH);
  }
}

function formatDuration(ms) {
  const mins = Math.floor(ms / 60000);
  const secs = Math.floor((ms % 60000) / 1000);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Generate and share the workout card.
 * Fallback chain: (1) share with file, (2) share text-only, (3) copy image, (4) download PNG.
 *
 * @param {object} session - session data from getSessionData()
 */
export async function shareCard(session) {
  const canvas = renderCard(session);

  try {
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    const file = new File([blob], 'workout-card.png', { type: 'image/png' });

    // Try Web Share with file
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: 'AI Exercise Form Coach',
        text: getShareText(session),
        files: [file],
      });
      return 'shared';
    }

    // Try text-only share
    if (navigator.share) {
      await navigator.share({
        title: 'AI Exercise Form Coach',
        text: getShareText(session),
      });
      return 'shared';
    }

    // Try clipboard
    if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob }),
      ]);
      return 'copied';
    }

    // Fallback: download
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'workout-card.png';
    a.click();
    URL.revokeObjectURL(url);
    return 'downloaded';
  } catch (err) {
    if (err.name === 'AbortError') return 'cancelled';
    console.warn('[ShareCard]', err);
    return 'error';
  }
}

function getShareText(session) {
  if (session.exerciseId === 'plank') {
    return `I just held a plank for ${session.holdTimeFormatted || '00:00'} with an AI form coach!`;
  }
  const name = session.exerciseId === 'pushup' ? 'push-ups' : 'squats';
  return `I just did ${session.repCount} ${name} with an AI form coach! Avg score: ${session.avgScore}/100`;
}
