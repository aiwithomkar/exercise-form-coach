import { calculateAngle, angleFromVertical } from './angles.js';
import { PERFORMANCE } from '../utils/constants.js';

/**
 * Form checker for squat exercise.
 *
 * Runs three checks each frame:
 *   1. Depth    — knee angle (hip-knee-ankle)
 *   2. Back     — torso lean (shoulder-hip vs vertical)
 *   3. Knee pos — knee forward travel (knee.x vs ankle.x)
 *
 * Each check uses frame persistence: the issue must be present for
 * 20+ consecutive frames before it is reported. This prevents false
 * alarms from temporary noise.
 *
 * Score starts at 100 and is reduced by the weight of each triggered issue.
 */
export class FormChecker {
  constructor(exerciseConfig) {
    this.config = exerciseConfig;

    this.badFrameCounts = { depth: 0, back: 0, kneePosition: 0 };
    this.activeIssues = [];

    this.kneeAngle = null;
    this.backAngle = null;
  }

  /**
   * Run all form checks on a frame of landmarks.
   *
   * @param {Array} landmarks — 33 smoothed MediaPipe landmarks
   * @returns {{ score: number, issues: Array, kneeAngle: number|null, backAngle: number|null }}
   */
  check(landmarks) {
    const side = this._pickSide(landmarks);
    if (!side) {
      this._resetAllCounters();
      this.kneeAngle = null;
      this.backAngle = null;
      return { score: 100, issues: [], kneeAngle: null, backAngle: null };
    }

    const hip = landmarks[side.hip];
    const knee = landmarks[side.knee];
    const ankle = landmarks[side.ankle];
    const shoulder = landmarks[side.shoulder];

    // Calculate angles
    this.kneeAngle = calculateAngle(hip, knee, ankle);
    this.backAngle = angleFromVertical(shoulder, hip);

    const checks = this.config.formChecks;
    const threshold = this.config.badFrameThreshold;
    const newIssues = [];

    // --- Depth check ---
    const depthBad = this.kneeAngle > checks.depth.warning;
    this._updateCounter('depth', depthBad);
    if (this.badFrameCounts.depth >= threshold) {
      newIssues.push({ type: 'depth', message: checks.depth.messages[0], severity: 'warning' });
    }

    // --- Back lean check ---
    const backBad = this.backAngle > checks.back.warning;
    this._updateCounter('back', backBad);
    if (this.badFrameCounts.back >= threshold) {
      newIssues.push({ type: 'back', message: checks.back.messages[0], severity: 'warning' });
    }

    // --- Knee position check ---
    const kneeOverToe = knee.x > ankle.x + checks.kneePosition.threshold;
    this._updateCounter('kneePosition', kneeOverToe);
    if (this.badFrameCounts.kneePosition >= threshold) {
      newIssues.push({ type: 'kneePosition', message: checks.kneePosition.messages[0], severity: 'warning' });
    }

    this.activeIssues = newIssues;

    // Score: 100 minus weight of each triggered issue
    const maxScore = 100;
    let score = maxScore;
    for (const issue of newIssues) {
      const weight = checks[issue.type].weight || 0;
      score -= weight * maxScore;
    }
    score = Math.max(0, Math.round(score));

    return { score, issues: newIssues, kneeAngle: this.kneeAngle, backAngle: this.backAngle };
  }

  /**
   * Pick the best side (left or right leg) based on combined landmark visibility.
   * Returns { hip, knee, ankle, shoulder } indices, or null if neither side is visible enough.
   */
  _pickSide(landmarks) {
    const cfg = this.config.landmarks;
    const threshold = PERFORMANCE.VISIBILITY_THRESHOLD;

    const leftVis = this._visibilitySum(landmarks, [cfg.hip[0], cfg.knee[0], cfg.ankle[0]]);
    const rightVis = this._visibilitySum(landmarks, [cfg.hip[1], cfg.knee[1], cfg.ankle[1]]);

    if (leftVis < threshold * 3 && rightVis < threshold * 3) return null;

    const useLeft = leftVis >= rightVis;
    return {
      hip: useLeft ? cfg.hip[0] : cfg.hip[1],
      knee: useLeft ? cfg.knee[0] : cfg.knee[1],
      ankle: useLeft ? cfg.ankle[0] : cfg.ankle[1],
      shoulder: useLeft ? cfg.shoulder[0] : cfg.shoulder[1],
    };
  }

  _visibilitySum(landmarks, indices) {
    return indices.reduce((sum, i) => sum + (landmarks[i] ? landmarks[i].visibility : 0), 0);
  }

  _updateCounter(type, isBad) {
    if (isBad) {
      this.badFrameCounts[type]++;
    } else {
      this.badFrameCounts[type] = 0;
    }
  }

  _resetAllCounters() {
    this.badFrameCounts = { depth: 0, back: 0, kneePosition: 0 };
    this.activeIssues = [];
  }

  /**
   * Reset all internal state (counters, issues).
   */
  reset() {
    this._resetAllCounters();
    this.kneeAngle = null;
    this.backAngle = null;
  }
}
