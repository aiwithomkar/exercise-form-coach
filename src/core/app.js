import { initCamera } from './camera.js';
import { initDetection, detect, isDetectionReady, disposeDetection } from './detection.js';
import { LandmarkSmoother } from './smoothing.js';
import { FormChecker } from '../analysis/form-checker.js';
import { SquatStateMachine } from '../analysis/state-machine.js';
import { PushUpStateMachine } from '../analysis/pushup-state-machine.js';
import { PushUpFormChecker } from '../analysis/pushup-form-checker.js';
import { PlankStateMachine } from '../analysis/plank-state-machine.js';
import { PlankFormChecker } from '../analysis/plank-form-checker.js';
import { getExercise } from '../analysis/exercises.js';
import { drawSkeleton, drawOverlay, resetParticles } from '../feedback/visual.js';
import { speakRotating, speak, toggleMute, isMuted } from '../feedback/voice.js';
import { fireConfetti } from '../feedback/confetti.js';
import { playRepComplete, playPerfectRep, playWarning } from '../feedback/sounds.js';
import { PERFORMANCE, VOICE, LANDMARKS } from '../utils/constants.js';

export const SCREENS = {
  SETUP: 'setup',
  COUNTDOWN: 'countdown',
  WORKOUT: 'workout',
  PAUSED: 'paused',
  SUMMARY: 'summary',
};

let onStateChange = null;

export function setOnStateChange(fn) {
  onStateChange = fn;
}

let video = null;
let stream = null;
let smoother = null;
let formChecker = null;
let stateMachine = null;
let exerciseConfig = null;
let canvas = null;
let ctx = null;
let rafId = null;
let isRunning = false;
let personDetected = false;
let smoothLandmarks = null;
let analysisResult = null;
let previousIssues = [];
let lastFrameTime = -1;
let frameCount = 0;
let fpsTimer = 0;
let currentFPS = 0;
let currentScreen = SCREENS.SETUP;
let workoutStartTime = 0;
let sessionReps = [];
let readinessInterval = null;

/**
 * Init camera + MediaPipe. Called once from setup screen.
 */
export async function initCameraAndDetection(cameraVideo) {
  const cam = await initCamera();
  video = cam.video;
  stream = cam.stream;
  await initDetection();

  if (cameraVideo) {
    cameraVideo.srcObject = stream;
  }
}

/**
 * Start polling for body readiness on a preview video element.
 * Calls the callback with { camera, body, distance } status each check.
 */
export function startReadinessPoll(previewVideo, onUpdate) {
  if (readinessInterval) clearInterval(readinessInterval);

  readinessInterval = setInterval(() => {
    if (!isDetectionReady() || !previewVideo || previewVideo.readyState < 2) return;

    const result = detect(previewVideo);
    const checks = { camera: stream && stream.active, body: false, distance: false, handRaised: false };

    if (result && result.landmarks) {
      const lm = result.landmarks;
      const ankleOk =
        (lm[LANDMARKS.LEFT_ANKLE]?.visibility || 0) >= PERFORMANCE.VISIBILITY_THRESHOLD ||
        (lm[LANDMARKS.RIGHT_ANKLE]?.visibility || 0) >= PERFORMANCE.VISIBILITY_THRESHOLD;
      const headOk = (lm[LANDMARKS.NOSE]?.visibility || 0) >= PERFORMANCE.VISIBILITY_THRESHOLD;
      checks.body = ankleOk && headOk;

      if (checks.body) {
        const shoulderY = lm[LANDMARKS.LEFT_SHOULDER]?.y || 0;
        const hipY = lm[LANDMARKS.LEFT_HIP]?.y || 0;
        const dist = Math.abs(shoulderY - hipY);
        checks.distance = dist >= 0.15 && dist <= 0.40;
      }

      // Detect raised hand: either wrist above the nose (lower y = higher on screen)
      const noseY = lm[LANDMARKS.NOSE]?.y ?? 1;
      const leftWristY = lm[LANDMARKS.LEFT_WRIST]?.y ?? 1;
      const rightWristY = lm[LANDMARKS.RIGHT_WRIST]?.y ?? 1;
      const leftVis = lm[LANDMARKS.LEFT_WRIST]?.visibility ?? 0;
      const rightVis = lm[LANDMARKS.RIGHT_WRIST]?.visibility ?? 0;
      const leftUp = leftVis >= PERFORMANCE.VISIBILITY_THRESHOLD && leftWristY < noseY;
      const rightUp = rightVis >= PERFORMANCE.VISIBILITY_THRESHOLD && rightWristY < noseY;
      checks.handRaised = leftUp || rightUp;
    }

    if (onUpdate) onUpdate(checks);
  }, 500);
}

export function stopReadinessPoll() {
  if (readinessInterval) {
    clearInterval(readinessInterval);
    readinessInterval = null;
  }
}

let selectedExerciseId = 'squat';

/**
 * Set the exercise to use for the next workout.
 */
export function setSelectedExercise(exerciseId) {
  selectedExerciseId = exerciseId;
}

/**
 * Initialize workout modules and canvas. Called after countdown.
 */
export function initWorkout() {
  smoother = new LandmarkSmoother();
  exerciseConfig = getExercise(selectedExerciseId);

  if (selectedExerciseId === 'pushup') {
    formChecker = new PushUpFormChecker(exerciseConfig);
    stateMachine = new PushUpStateMachine(exerciseConfig.stateMachine);
  } else if (selectedExerciseId === 'plank') {
    formChecker = new PlankFormChecker(exerciseConfig);
    stateMachine = new PlankStateMachine();
  } else {
    formChecker = new FormChecker(exerciseConfig);
    stateMachine = new SquatStateMachine(exerciseConfig.stateMachine);
  }

  canvas = document.getElementById('canvas');
  canvas.width = video.videoWidth || 1280;
  canvas.height = video.videoHeight || 720;
  ctx = canvas.getContext('2d');

  resetParticles();
  personDetected = false;
  smoothLandmarks = null;
  analysisResult = null;
  previousIssues = [];
  sessionReps = [];
  fatigueWarned = false;
  lastFrameTime = -1;
  frameCount = 0;
  fpsTimer = performance.now();
  currentFPS = 0;
  workoutStartTime = performance.now();

  document.addEventListener('keydown', handleKeydown);
}

/**
 * Start the detection + analysis loop.
 */
export function startWorkout() {
  if (!video || !isDetectionReady()) return;

  isRunning = true;
  lastFrameTime = performance.now();
  frameCount = 0;
  fpsTimer = performance.now();
  currentScreen = SCREENS.WORKOUT;

  acquireWakeLock();
  loop();
}

export function pause() {
  isRunning = false;
  currentScreen = SCREENS.PAUSED;
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

export function resume() {
  if (!video || !isDetectionReady()) return;
  isRunning = true;
  currentScreen = SCREENS.WORKOUT;
  lastFrameTime = performance.now();
  loop();
}

export function stop() {
  isRunning = false;
  currentScreen = SCREENS.SUMMARY;

  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }

  document.removeEventListener('keydown', handleKeydown);

  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }

  disposeDetection();

  if (smoother) { smoother.reset(); smoother = null; }
  if (formChecker) { formChecker.reset(); formChecker = null; }
  if (stateMachine) { stateMachine.reset(); stateMachine = null; }
  stopReadinessPoll();

  releaseWakeLock();

  video = null;
  smoothLandmarks = null;
  analysisResult = null;
  previousIssues = [];
}

/**
 * Get post-workout summary data.
 */
export function getSessionData() {
  const durationMs = performance.now() - workoutStartTime;
  const reps = stateMachine ? [...stateMachine.reps] : sessionReps;
  const repCount = reps.length;
  const avgScore = repCount > 0
    ? Math.round(reps.reduce((s, r) => s + (r.formScore || 0), 0) / repCount)
    : 0;

  const data = { repCount, avgScore, durationMs, reps, exerciseId: selectedExerciseId };

  // Add plank-specific data
  if (selectedExerciseId === 'plank' && stateMachine) {
    data.holdTimeMs = stateMachine.holdTimeMs;
    data.holdTimeFormatted = stateMachine.getFormattedTime();
  }

  return data;
}

export function getState() {
  return {
    isRunning,
    personDetected,
    fps: currentFPS,
    currentScreen,
    smoothLandmarks,
    analysis: analysisResult,
    state: stateMachine ? stateMachine.state : null,
    repCount: stateMachine ? stateMachine.getRepCount() : 0,
    muted: isMuted(),
  };
}

export function transitionScreen(screen) {
  currentScreen = screen;
  if (onStateChange) onStateChange(screen);
}

let fatigueWarned = false;
let wakeLock = null;

async function acquireWakeLock() {
  try {
    if ('wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
    }
  } catch (_) { /* not supported or denied — silently ignore */ }
}

function releaseWakeLock() {
  if (wakeLock) {
    wakeLock.release().catch(() => {});
    wakeLock = null;
  }
}

/**
 * Vibration API haptic feedback (mobile only).
 * @param {number|number[]} pattern - duration in ms, or pattern array
 */
function vibrate(pattern) {
  if (navigator.vibrate) {
    navigator.vibrate(pattern);
  }
}

function checkFatigue(reps) {
  if (reps.length < 6 || fatigueWarned) return;

  const first3Avg = (reps[0].formScore + reps[1].formScore + reps[2].formScore) / 3;
  const last3 = reps.slice(-3);
  const last3Avg = (last3[0].formScore + last3[1].formScore + last3[2].formScore) / 3;

  if (first3Avg - last3Avg > 20) {
    fatigueWarned = true;
    speak('Your form is dropping. Consider taking a rest.', 'correction');

    const feedbackEl = document.getElementById('feedback-text');
    const feedbackPanel = document.getElementById('feedback-panel');
    if (feedbackEl && feedbackPanel) {
      feedbackEl.textContent = 'Fatigue detected — consider resting';
      feedbackPanel.hidden = false;
    }
  }
}

function handleKeydown(e) {
  if (e.key === 'm' || e.key === 'M') {
    toggleMute();
    const muted = isMuted();
    const muteEl = document.getElementById('fps-display');
    if (muteEl) {
      muteEl.textContent = muted ? 'MUTE' : 'UNMT';
      setTimeout(() => { if (muteEl) muteEl.textContent = currentFPS || '—'; }, 1000);
    }
  }

  if (e.key === ' ') {
    e.preventDefault();
    if (currentScreen === SCREENS.WORKOUT) {
      pause();
      if (onStateChange) onStateChange(SCREENS.PAUSED);
    } else if (currentScreen === SCREENS.PAUSED) {
      resume();
      if (onStateChange) onStateChange(SCREENS.WORKOUT);
    }
  }

  if (e.key === 'Escape') {
    if (currentScreen === SCREENS.WORKOUT || currentScreen === SCREENS.PAUSED) {
      stop();
      if (onStateChange) onStateChange(SCREENS.SUMMARY);
    }
  }
}

function loop() {
  if (!isRunning) return;

  rafId = requestAnimationFrame(loop);

  const now = performance.now();
  const elapsed = now - lastFrameTime;

  if (elapsed < PERFORMANCE.FRAME_INTERVAL_MS) return;
  lastFrameTime = now;

  frameCount++;
  if (now - fpsTimer >= 1000) {
    currentFPS = frameCount;
    frameCount = 0;
    fpsTimer = now;

    const fpsEl = document.getElementById('fps-display');
    if (fpsEl && !isMuted()) fpsEl.textContent = currentFPS;
  }

  const result = detect(video);

  if (result.landmarks) {
    personDetected = true;
    smoothLandmarks = smoother.smooth(result.landmarks, now);
  } else if (video.currentTime > 0) {
    personDetected = false;
    smoothLandmarks = null;
    previousIssues = [];
  }

  if (smoothLandmarks && personDetected && formChecker && stateMachine) {
    analysisResult = formChecker.check(smoothLandmarks);

    let smResult;
    if (exerciseConfig.type === 'hold') {
      // Plank: pass formIsGood + timestamp to state machine
      smResult = stateMachine.update(analysisResult.formIsGood, now);

      if (stateMachine.currentRep) {
        for (const issue of analysisResult.issues) {
          stateMachine.addIssue(issue);
        }
      }

      // Auto-stop when plank ends (5s bad form)
      if (smResult.state === 'ENDED' && smResult.repCompleted) {
        speak('Plank ended. Good effort!', 'encouragement');
      }
    } else {
      // Rep-based: pass primary angle to state machine
      smResult = stateMachine.update(analysisResult.kneeAngle);

      if (stateMachine.currentRep) {
        for (const issue of analysisResult.issues) {
          stateMachine.addIssue(issue);
        }
        stateMachine.setScore(analysisResult.score);
      }

      if (smResult.repCompleted && smResult.repData) {
        if (smResult.repData.formScore === 100) {
          playPerfectRep();
          fireConfetti();
          vibrate([50, 30, 50]); // double pulse for perfect
        } else {
          playRepComplete();
          vibrate(100); // single pulse
        }
        if (smResult.repData.formScore >= 70) {
          speakRotating(VOICE.MESSAGES.GOOD_FORM, 'encouragement');
        }
        checkFatigue(stateMachine.reps);
      }
    }

    // Voice + sound on new issues (both rep and hold exercises)
    let newIssueFound = false;
    for (const issue of analysisResult.issues) {
      const alreadySpoken = previousIssues.some((pi) => pi.type === issue.type);
      if (!alreadySpoken) {
        newIssueFound = true;
        const msgSet = exerciseConfig.formChecks[issue.type]?.messages;
        if (msgSet) speakRotating(msgSet, 'correction');
      }
    }
    if (newIssueFound) playWarning();

    previousIssues = [...analysisResult.issues];
    updateUI(analysisResult, smResult);
  } else {
    analysisResult = null;
    previousIssues = [];
    if (stateMachine) {
      if (exerciseConfig?.type === 'hold') {
        stateMachine.update(false, performance.now());
      } else {
        stateMachine.update(null);
      }
    }
  }

  draw();
}

function draw() {
  if (!ctx || !canvas) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!smoothLandmarks) return;

  const hasIssues = analysisResult && analysisResult.issues && analysisResult.issues.length > 0;
  drawSkeleton(ctx, smoothLandmarks, hasIssues, canvas.width, canvas.height);

  const overlayState = {
    kneeAngle: analysisResult ? analysisResult.kneeAngle : null,
    backAngle: analysisResult ? analysisResult.backAngle : null,
    phase: stateMachine ? stateMachine.state : '',
    repCount: stateMachine ? stateMachine.getRepCount() : 0,
    fps: currentFPS,
    score: analysisResult ? analysisResult.score : 100,
    issues: analysisResult ? analysisResult.issues : [],
  };
  drawOverlay(ctx, overlayState, canvas.width, canvas.height);
}

function updateUI(analysis, smResult) {
  const repEl = document.getElementById('rep-count');
  const repLabelEl = document.getElementById('rep-label');
  const scoreEl = document.getElementById('form-score');
  const phaseEl = document.getElementById('phase-label');
  const feedbackEl = document.getElementById('feedback-text');
  const feedbackPanel = document.getElementById('feedback-panel');

  if (exerciseConfig?.type === 'hold' && stateMachine) {
    // Plank: show timer instead of rep count
    if (repEl) repEl.textContent = stateMachine.getFormattedTime();
    if (repLabelEl) repLabelEl.textContent = 'Time';
    if (scoreEl) scoreEl.textContent = analysis ? (analysis.formIsGood ? 'Good' : 'Fix') : '--';
  } else {
    if (repEl) repEl.textContent = stateMachine ? stateMachine.getRepCount() : 0;
    if (repLabelEl) repLabelEl.textContent = 'Reps';
    if (scoreEl) scoreEl.textContent = analysis ? analysis.score : '--';
  }

  if (phaseEl) {
    phaseEl.textContent = stateMachine ? stateMachine.state : '—';
  }

  if (feedbackEl && feedbackPanel && analysis) {
    if (analysis.issues && analysis.issues.length > 0) {
      feedbackEl.textContent = analysis.issues[0].message;
      feedbackPanel.hidden = false;
    } else if (smResult && smResult.repCompleted) {
      feedbackEl.textContent = exerciseConfig?.type === 'hold' ? 'Great hold!' : 'Good rep!';
      feedbackPanel.hidden = false;
    } else {
      feedbackPanel.hidden = true;
    }
  }
}
