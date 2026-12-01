import { COLORS } from '../utils/constants.js';
import { getAllAchievementsWithStatus } from '../data/achievements.js';

/**
 * Render the post-workout summary screen from session data.
 *
 * @param {object} session - { repCount, avgScore, durationMs, reps[] }
 */
export function showSummary(session) {
  const { repCount = 0, avgScore = 0, durationMs = 0, reps = [], exerciseId, holdTimeMs, holdTimeFormatted } = session;
  const isPlank = exerciseId === 'plank';

  // For plank: show hold time instead of rep count
  const sumRepsEl = document.getElementById('sum-reps');
  const sumRepsLabel = sumRepsEl?.previousElementSibling;
  if (isPlank) {
    sumRepsEl.textContent = holdTimeFormatted || '00:00';
    if (sumRepsLabel) sumRepsLabel.textContent = 'Hold Time';
  } else {
    sumRepsEl.textContent = repCount;
    if (sumRepsLabel) sumRepsLabel.textContent = 'Total Reps';
  }

  // Average score
  const scoreEl = document.getElementById('sum-score');
  scoreEl.textContent = avgScore;
  scoreEl.className = 'metric-value';
  if (avgScore >= 80) scoreEl.classList.add('score-green');
  else if (avgScore >= 60) scoreEl.classList.add('score-yellow');
  else scoreEl.classList.add('score-red');

  // Duration
  const mins = Math.floor(durationMs / 60000);
  const secs = Math.floor((durationMs % 60000) / 1000);
  document.getElementById('sum-duration').textContent =
    `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  // Per-rep bar chart (skip for plank — time-based, not rep-based)
  if (isPlank) {
    const chart = document.getElementById('summary-chart');
    const holdSec = Math.floor((holdTimeMs || 0) / 1000);
    chart.innerHTML = `<span class="chart-empty">Held for ${holdSec} seconds</span>`;
  } else {
    renderChart(reps);
  }

  // Most common issue
  renderIssues(reps);

  // Achievement badges
  renderAchievements();
}

function renderChart(reps) {
  const chart = document.getElementById('summary-chart');
  chart.innerHTML = '';

  if (!reps || reps.length === 0) {
    chart.innerHTML = '<span class="chart-empty">No reps recorded</span>';
    return;
  }

  const maxHeight = 100;

  reps.forEach((rep, i) => {
    const score = rep.formScore || 0;
    const height = Math.max(4, (score / 100) * maxHeight);

    const bar = document.createElement('div');
    bar.className = 'chart-bar';
    bar.style.height = `${height}px`;

    if (score >= 80) bar.style.background = COLORS.PRIMARY;
    else if (score >= 60) bar.style.background = COLORS.WARNING;
    else bar.style.background = COLORS.ERROR;

    const label = document.createElement('div');
    label.className = 'chart-bar-label';
    label.textContent = score;

    bar.appendChild(label);
    chart.appendChild(bar);
  });
}

function renderIssues(reps) {
  const el = document.getElementById('summary-issues');
  if (!el) return;

  // Count issue types across all reps
  const counts = {};
  for (const rep of reps) {
    if (!rep.issues) continue;
    for (const issue of rep.issues) {
      counts[issue.type] = (counts[issue.type] || 0) + 1;
    }
  }

  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) {
    el.textContent = '';
    return;
  }

  const mostCommon = entries[0];
  const tips = {
    depth: 'Focus on going deeper — full range of motion.',
    back: 'Engage your core and keep your chest lifted.',
    kneePosition: 'Shift your weight back into your heels.',
    elbowFlare: 'Keep elbows at 30-45 degrees from your body.',
    hipSag: 'Engage your core to keep hips in line.',
    hipPike: 'Lower your hips — keep your body in a straight line.',
    headDrop: 'Keep your head aligned with your spine, look ahead.',
  };

  el.textContent = `Most common: ${mostCommon[0]} (${mostCommon[1]}x)  —  ${tips[mostCommon[0]] || ''}`;
}

async function renderAchievements() {
  const grid = document.getElementById('achievements-grid');
  if (!grid) return;

  const all = await getAllAchievementsWithStatus();
  grid.innerHTML = '';

  for (const a of all) {
    const badge = document.createElement('div');
    badge.className = `achievement-badge ${a.unlocked ? 'unlocked' : 'locked'}`;
    badge.innerHTML = `<span class="badge-icon">${a.unlocked ? a.icon : '🔒'}</span><span class="badge-name">${a.name}</span>`;
    badge.title = a.description;
    grid.appendChild(badge);
  }

  grid.hidden = false;
}
