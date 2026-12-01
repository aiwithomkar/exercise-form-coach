import {
  initCameraAndDetection,
  startReadinessPoll,
  stopReadinessPoll,
  initWorkout,
  startWorkout,
  pause,
  resume,
  stop,
  getSessionData,
  setOnStateChange,
  setSelectedExercise,
  SCREENS,
} from './core/app.js';
import { startCountdown, cancelCountdown } from './ui/workout-screen.js';
import { showSummary } from './ui/summary-screen.js';
import { toggleMute } from './feedback/voice.js';
import { getExercise, EXERCISES } from './analysis/exercises.js';
import { shareCard } from './ui/share-card.js';
import { openDB, saveWorkout, getStreak, getExerciseStats, getLifetimeReps, isUsingFallback } from './data/history.js';
import { checkAchievements } from './data/achievements.js';
import { isVoiceAvailable, initVoiceCommands, toggleListening, stopListening, getListeningState } from './core/voice-commands.js';

const screens = {
  setup: document.getElementById('setup-screen'),
  workout: document.getElementById('workout-screen'),
  summary: document.getElementById('summary-screen'),
};

const loadingOverlay = document.getElementById('loading-overlay');

// Only fire for truly ancient browsers (no MediaDevices API at all)
if (!(typeof navigator !== 'undefined' && 'mediaDevices' in navigator)) {
  document.getElementById('not-supported-screen').hidden = false;
  screens.setup.classList.remove('active');
  throw new Error('Browser not supported');
}

const allowBtn = document.getElementById('setup-allow-btn');
const startBtn = document.getElementById('setup-start-btn');
const preview = document.getElementById('setup-preview');
const setupVideo = document.getElementById('setup-video');
const checksDiv = document.getElementById('setup-checks');
const hint = document.getElementById('setup-hint');
const pauseOverlay = document.getElementById('pause-overlay');
const gesturePrompt = document.getElementById('gesture-prompt');
const gestureProgress = document.getElementById('gesture-progress');

// Gesture start tracking
let handRaisedCount = 0;
const HAND_RAISED_THRESHOLD = 3; // 3 consecutive polls at 500ms = ~1.5s
let gestureTriggered = false;

// Exercise buttons
let selectedExerciseId = 'squat';
const cameraTip = document.getElementById('camera-tip');

document.querySelectorAll('.ex-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (btn.classList.contains('disabled')) return;
    document.querySelectorAll('.ex-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    selectedExerciseId = btn.dataset.ex;
    setSelectedExercise(selectedExerciseId);

    // Update camera tip based on selected exercise
    const config = EXERCISES[selectedExerciseId];
    if (config && cameraTip) {
      cameraTip.textContent = config.cameraTip || 'Stand sideways, 6-8 feet from camera';
    }
    updatePersonalRecords(selectedExerciseId);
  });
});

// Allow Camera button
allowBtn.addEventListener('click', async () => {
  allowBtn.textContent = 'Connecting...';
  allowBtn.disabled = true;
  loadingOverlay.classList.remove('hidden');

  try {
    await initCameraAndDetection(setupVideo);
    loadingOverlay.classList.add('hidden');
    setupVideo.style.transform = 'scaleX(-1)';
    preview.hidden = false;
    checksDiv.hidden = false;
    allowBtn.hidden = true;
    hint.hidden = true;
    startBtn.hidden = false;

    // Poll for body readiness + gesture detection
    handRaisedCount = 0;
    gestureTriggered = false;

    startReadinessPoll(setupVideo, (checks) => {
      updateCheck('check-camera', checks.camera);
      updateCheck('check-body', checks.body);
      updateCheck('check-distance', checks.distance);

      const allOk = checks.camera && checks.body && checks.distance;
      startBtn.disabled = !allOk;

      // Show gesture prompt when all position checks pass
      if (allOk && !gestureTriggered) {
        gesturePrompt.hidden = false;

        if (checks.handRaised) {
          handRaisedCount++;
          // Update progress bar
          const pct = Math.min(100, (handRaisedCount / HAND_RAISED_THRESHOLD) * 100);
          gestureProgress.innerHTML = `<div class="gesture-progress-fill" style="width:${pct}%"></div>`;

          if (handRaisedCount >= HAND_RAISED_THRESHOLD) {
            gestureTriggered = true;
            triggerStart();
          }
        } else {
          handRaisedCount = 0;
          gestureProgress.innerHTML = `<div class="gesture-progress-fill" style="width:0%"></div>`;
        }
      } else if (!allOk) {
        gesturePrompt.hidden = true;
        handRaisedCount = 0;
      }
    });
  } catch (err) {
    loadingOverlay.classList.add('hidden');
    allowBtn.disabled = false;

    if (err.name === 'NotAllowedError') {
      allowBtn.textContent = 'Camera Denied \u2014 Check Permissions';
    } else if (err.name === 'NotFoundError') {
      allowBtn.textContent = 'No Camera Found';
    } else if (err.name === 'NotReadableError') {
      allowBtn.textContent = 'Camera In Use';
    } else {
      allowBtn.textContent = 'Camera Error \u2014 Retry';
      console.error('[Setup] Camera failed:', err.message || err);
    }
  }
});

function updateCheck(id, pass) {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = `check-row ${pass ? 'pass' : 'fail'}`;
  const icon = el.querySelector('.check-icon');
  if (icon) icon.textContent = pass ? '\u2714' : '\u2718';
}

// Shared start logic for both button click and gesture
function triggerStart() {
  stopReadinessPoll();
  setupVideo.srcObject = null;
  preview.hidden = true;
  gesturePrompt.hidden = true;

  const workoutVideo = document.getElementById('video');
  workoutVideo.setAttribute('playsinline', '');
  workoutVideo.setAttribute('autoplay', '');
  workoutVideo.setAttribute('muted', '');
  workoutVideo.style.transform = 'scaleX(-1)';

  switchScreen('workout');

  workoutVideo.play().catch((e) => console.warn('[Setup] Workout video play:', e.message));

  startCountdown(() => {
    initWorkout();
    startWorkout();
  });
}

// Start Workout button (fallback if user is close enough to click)
startBtn.addEventListener('click', () => {
  gestureTriggered = true;
  triggerStart();
});

// Workout control buttons
document.getElementById('ctrl-pause').addEventListener('click', () => {
  if (pauseOverlay.hidden) {
    pause();
    pauseOverlay.hidden = false;
  } else {
    resume();
    pauseOverlay.hidden = true;
  }
});

async function finishWorkout() {
  const data = getSessionData();
  stop();
  stopListening();
  showSummary(data);
  switchScreen('summary');

  // Save to IndexedDB + check achievements
  await saveWorkout(data);
  updateStreakDisplay();
  updatePersonalRecords(selectedExerciseId);
  const newAchievements = await checkAchievements(data);
  for (const a of newAchievements) {
    showAchievementToast(a);
  }
}

document.getElementById('ctrl-stop').addEventListener('click', () => {
  cancelCountdown();
  finishWorkout();
});

// Click pause overlay to resume
pauseOverlay.addEventListener('click', () => {
  resume();
  pauseOverlay.hidden = true;
});

document.getElementById('ctrl-mute').addEventListener('click', () => {
  toggleMute();
});

// Fullscreen toggle
document.getElementById('ctrl-fullscreen').addEventListener('click', () => {
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  } else {
    document.documentElement.requestFullscreen().catch(() => {});
  }
});

// Summary buttons
document.getElementById('sum-retry').addEventListener('click', () => {
  // Reset to setup
  switchScreen('setup');
  allowBtn.hidden = false;
  allowBtn.disabled = false;
  allowBtn.textContent = 'Allow Camera';
  startBtn.hidden = true;
  startBtn.disabled = true;
  preview.hidden = true;
  checksDiv.hidden = true;
  gesturePrompt.hidden = true;
  hint.hidden = false;
  pauseOverlay.hidden = true;
  handRaisedCount = 0;
  gestureTriggered = false;
});

document.getElementById('sum-share').addEventListener('click', async () => {
  const data = getSessionData();
  const btn = document.getElementById('sum-share');
  btn.disabled = true;
  btn.textContent = 'Creating...';

  const result = await shareCard(data);

  if (result === 'copied') {
    btn.textContent = 'Image Copied!';
  } else if (result === 'downloaded') {
    btn.textContent = 'Downloaded!';
  } else if (result === 'shared') {
    btn.textContent = 'Shared!';
  } else {
    btn.textContent = 'Share';
  }

  btn.disabled = false;
  setTimeout(() => { btn.textContent = 'Share'; }, 2500);
});

// Listen for state changes from app.js (Space/Escape handled there)
setOnStateChange((screen) => {
  if (screen === SCREENS.PAUSED) {
    pauseOverlay.hidden = false;
  } else if (screen === SCREENS.WORKOUT) {
    pauseOverlay.hidden = true;
  } else if (screen === SCREENS.SUMMARY) {
    pauseOverlay.hidden = true;
    cancelCountdown();
    finishWorkout();
  }
});

function switchScreen(name) {
  Object.values(screens).forEach((s) => s && s.classList.remove('active'));
  if (screens[name]) screens[name].classList.add('active');

  // Ensure workout video gets stream when switching to workout
  if (name === 'workout') {
    // The stream is re-attached in start btn handler
  }
}

// --- Init DB + streak + records on load ---
(async () => {
  await openDB();
  updateStreakDisplay();
  updatePersonalRecords(selectedExerciseId);
  if (isUsingFallback()) {
    const notice = document.getElementById('fallback-notice');
    if (notice) notice.hidden = false;
  }
})();

async function updatePersonalRecords(exerciseId) {
  const grid = document.getElementById('records-grid');
  if (!grid) return;

  const stats = await getExerciseStats(exerciseId);
  const lifetime = await getLifetimeReps();

  if (stats.totalWorkouts === 0 && lifetime === 0) {
    grid.hidden = true;
    return;
  }

  const isPlank = exerciseId === 'plank';

  let html = '';
  if (isPlank) {
    const bestSec = Math.floor(stats.bestHoldTimeMs / 1000);
    const bestMin = Math.floor(bestSec / 60);
    const bestRemSec = bestSec % 60;
    html = `
      <div class="record-item"><span class="record-value">${bestMin > 0 ? bestMin + 'm ' : ''}${bestRemSec}s</span><span class="record-label">Best Hold</span></div>
      <div class="record-item"><span class="record-value">${stats.totalWorkouts}</span><span class="record-label">Sessions</span></div>
      <div class="record-item"><span class="record-value">${lifetime}</span><span class="record-label">Lifetime Reps</span></div>
    `;
  } else {
    html = `
      <div class="record-item"><span class="record-value">${stats.bestScore}</span><span class="record-label">Best Score</span></div>
      <div class="record-item"><span class="record-value">${stats.totalReps}</span><span class="record-label">Total Reps</span></div>
      <div class="record-item"><span class="record-value">${stats.totalWorkouts}</span><span class="record-label">Sessions</span></div>
      <div class="record-item"><span class="record-value">${lifetime}</span><span class="record-label">Lifetime Reps</span></div>
    `;
  }

  grid.innerHTML = html;
  grid.hidden = false;
}

async function updateStreakDisplay() {
  const streak = await getStreak();
  const el = document.getElementById('streak-display');
  if (!el) return;
  if (streak > 0) {
    const icon = streak >= 30 ? '✨' : streak >= 7 ? '🔥' : '⚡';
    el.textContent = `${icon} ${streak} day streak`;
    el.hidden = false;
  } else {
    el.hidden = true;
  }
}

// --- Achievement toast ---
function showAchievementToast(achievement) {
  const toast = document.createElement('div');
  toast.className = 'achievement-toast';
  toast.innerHTML = `<span class="achievement-icon">${achievement.icon}</span> <strong>${achievement.name}</strong> unlocked!`;
  document.body.appendChild(toast);

  // Trigger animation
  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// --- Voice commands ---
if (isVoiceAvailable()) {
  initVoiceCommands((command) => {
    switch (command) {
      case 'start':
        if (!gestureTriggered && startBtn && !startBtn.disabled) {
          gestureTriggered = true;
          triggerStart();
        }
        break;
      case 'stop':
        cancelCountdown();
        finishWorkout();
        break;
      case 'pause':
        if (pauseOverlay.hidden) {
          pause();
          pauseOverlay.hidden = false;
        }
        break;
      case 'resume':
        if (!pauseOverlay.hidden) {
          resume();
          pauseOverlay.hidden = true;
        }
        break;
      case 'mute':
      case 'unmute':
        toggleMute();
        break;
    }
  });

  const voiceBtn = document.getElementById('ctrl-voice');
  if (voiceBtn) {
    voiceBtn.hidden = false;
    voiceBtn.addEventListener('click', () => {
      const listening = toggleListening();
      voiceBtn.textContent = listening ? 'Voice On' : 'Voice Off';
      voiceBtn.classList.toggle('active', listening);
    });
  }
}

console.log('[FormCoach] App loaded. Screen manager ready.');
