import { getExercise } from '../analysis/exercises.js';
import { initCamera } from '../core/camera.js';
import { initDetection } from '../core/detection.js';
import { PERFORMANCE, LANDMARKS } from '../utils/constants.js';

let video = null;
let stream = null;
let detectionReady = false;
let checkInterval = null;
let selectedExercise = 'squat';

/**
 * Initialize the setup screen: exercise picker, camera, readiness checks.
 */
export function initSetupScreen() {
  const exBtns = document.querySelectorAll('.ex-btn');
  const allowBtn = document.getElementById('setup-allow-btn');
  const startBtn = document.getElementById('setup-start-btn');
  const hint = document.getElementById('setup-hint');

  exBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.classList.contains('disabled')) return;
      exBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedExercise = btn.dataset.ex;
    });
  });

  allowBtn.addEventListener('click', async () => {
    allowBtn.textContent = 'Connecting...';
    allowBtn.disabled = true;

    try {
      const camera = await initCamera();
      video = camera.video;
      stream = camera.stream;

      await initDetection();
      detectionReady = true;

      // Show camera in setup preview
      const preview = document.getElementById('setup-preview');
      const setupVideo = document.getElementById('setup-video');
      setupVideo.srcObject = stream;
      setupVideo.style.transform = 'scaleX(-1)';
      preview.hidden = false;

      // Show readiness checks
      document.getElementById('setup-checks').hidden = false;
      allowBtn.hidden = true;
      hint.hidden = true;
      startBtn.hidden = false;

      // Start polling for readiness
      startReadinessChecks();

    } catch (err) {
      allowBtn.textContent = 'Camera Error - Retry';
      allowBtn.disabled = false;
      console.error('[Setup] Camera init failed:', err.message || err);
    }
  });

  startBtn.addEventListener('click', () => {
    // The actual transition is handled by app.js screen manager
    document.dispatchEvent(new CustomEvent('setup-complete', {
      detail: { exercise: selectedExercise, video, stream, detectionReady },
    }));
  });
}

function startReadinessChecks() {
  const startBtn = document.getElementById('setup-start-btn');
  const checkCamera = document.getElementById('check-camera');
  const checkBody = document.getElementById('check-body');
  const checkDistance = document.getElementById('check-distance');

  let allPassed = false;

  checkInterval = setInterval(() => {
    if (!detectionReady || !video || video.readyState < 2) return;

    const { detect } = getDetectionModule();
    if (!detect) return;

    const result = detect(video);

    // Check 1: Camera connected
    const cameraOk = stream && stream.active && video.readyState >= 2;
    updateCheck(checkCamera, cameraOk);

    // Check 2: Full body visible (ankle + head)
    let bodyOk = false;
    let distanceOk = false;

    if (result && result.landmarks) {
      const lm = result.landmarks;
      const ankleOk = (lm[LANDMARKS.LEFT_ANKLE]?.visibility || 0) >= PERFORMANCE.VISIBILITY_THRESHOLD
        || (lm[LANDMARKS.RIGHT_ANKLE]?.visibility || 0) >= PERFORMANCE.VISIBILITY_THRESHOLD;
      const headOk = lm[LANDMARKS.NOSE]?.visibility >= PERFORMANCE.VISIBILITY_THRESHOLD;
      bodyOk = ankleOk && headOk;

      // Check 3: Good distance (shoulder-hip is 15-40% of frame)
      if (bodyOk) {
        const shoulderY = lm[LANDMARKS.LEFT_SHOULDER]?.y || 0;
        const hipY = lm[LANDMARKS.LEFT_HIP]?.y || 0;
        const dist = Math.abs(shoulderY - hipY);
        distanceOk = dist >= 0.15 && dist <= 0.40;
      }
    }

    updateCheck(checkBody, bodyOk);
    updateCheck(checkDistance, distanceOk);

    allPassed = cameraOk && bodyOk && distanceOk;
    startBtn.disabled = !allPassed;

  }, 500);
}

function updateCheck(el, pass) {
  if (!el) return;
  el.className = `check-row ${pass ? 'pass' : 'fail'}`;
  const icon = el.querySelector('.check-icon');
  if (icon) icon.textContent = pass ? '\u2714' : '\u2718';
}

function getDetectionModule() {
  // Access the detect function from the already-loaded module
  // We can't import it statically (it requires MediaPipe init), so we use a dynamic approach
  try {
    // The detection module stores the landmarker internally; we access via a global bridge
    return window.__detectModule || null;
  } catch {
    return null;
  }
}

/**
 * Clean up setup screen resources.
 */
export function cleanupSetupScreen() {
  if (checkInterval) {
    clearInterval(checkInterval);
    checkInterval = null;
  }
  if (video) {
    video.pause();
    video.srcObject = null;
    video = null;
  }
}

/**
 * Get the selected exercise id.
 */
export function getSelectedExercise() {
  return selectedExercise;
}
