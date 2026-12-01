import { PERFORMANCE } from '../utils/constants.js';

/**
 * Form checker for plank exercise.
 *
 * Checks three things each frame:
 *   1. Hip sag   — hip drops below shoulder-ankle line
 *   2. Hip pike  — hip rises above shoulder-ankle line
 *   3. Head drop — nose drops below shoulder level
 *
 * Returns formIsGood (binary) for the plank state machine,
 * plus issues for voice feedback.
 */
export class PlankFormChecker {
  constructor(exerciseConfig) {
    this.config = exerciseConfig;
    this.badFrameCounts = { hipSag: 0, hipPike: 0, headDrop: 0 };
    this.activeIssues = [];
  }

  /**
   * Run all form checks on a frame of landmarks.
   *
   * @param {Array} landmarks — 33 smoothed MediaPipe landmarks
   * @returns {{ score: number, issues: Array, kneeAngle: number|null, backAngle: number|null, formIsGood: boolean }}
   */
  check(landmarks) {
    const side = this._pickSide(landmarks);
    if (!side) {
      this._resetAllCounters();
      return { score: 100, issues: [], kneeAngle: null, backAngle: null, formIsGood: false };
    }

    const shoulder = landmarks[side.shoulder];
    const hip = landmarks[side.hip];
    const ankle = landmarks[side.ankle];
    const nose = landmarks[side.nose];

    const checks = this.config.formChecks;
    const threshold = this.config.badFrameThreshold;
    const newIssues = [];

    // --- Hip position relative to shoulder-ankle line ---
    // Interpolate where hip should be on the shoulder-ankle line
    const dx = ankle.x - shoulder.x;
    const t = dx !== 0 ? (hip.x - shoulder.x) / dx : 0.5;
    const expectedY = shoulder.y + t * (ankle.y - shoulder.y);
    const hipOffset = hip.y - expectedY; // positive = below line (sag), negative = above (pike)

    // Hip sag check
    const sagBad = hipOffset > checks.hipSag.threshold;
    this._updateCounter('hipSag', sagBad);
    if (this.badFrameCounts.hipSag >= threshold) {
      newIssues.push({ type: 'hipSag', message: checks.hipSag.messages[0], severity: 'warning' });
    }

    // Hip pike check
    const pikeBad = hipOffset < -checks.hipPike.threshold;
    this._updateCounter('hipPike', pikeBad);
    if (this.badFrameCounts.hipPike >= threshold) {
      newIssues.push({ type: 'hipPike', message: checks.hipPike.messages[0], severity: 'warning' });
    }

    // Head drop check
    const headDropBad = nose.y > shoulder.y + checks.headDrop.threshold;
    this._updateCounter('headDrop', headDropBad);
    if (this.badFrameCounts.headDrop >= threshold) {
      newIssues.push({ type: 'headDrop', message: checks.headDrop.messages[0], severity: 'warning' });
    }

    this.activeIssues = newIssues;

    // Form is good if no issues are triggered
    const formIsGood = newIssues.length === 0;

    // Score for compatibility (100 if good, reduced by weights if bad)
    let score = 100;
    for (const issue of newIssues) {
      const weight = checks[issue.type]?.weight || 0;
      score -= weight * 100;
    }
    score = Math.max(0, Math.round(score));

    return { score, issues: newIssues, kneeAngle: null, backAngle: null, formIsGood };
  }

  /**
   * Pick best side based on visibility of shoulder, hip, ankle.
   */
  _pickSide(landmarks) {
    const cfg = this.config.landmarks;
    const threshold = PERFORMANCE.VISIBILITY_THRESHOLD;

    const leftVis = this._visibilitySum(landmarks, [cfg.shoulder[0], cfg.hip[0], cfg.ankle[0]]);
    const rightVis = this._visibilitySum(landmarks, [cfg.shoulder[1], cfg.hip[1], cfg.ankle[1]]);

    if (leftVis < threshold * 3 && rightVis < threshold * 3) return null;

    const useLeft = leftVis >= rightVis;
    return {
      shoulder: useLeft ? cfg.shoulder[0] : cfg.shoulder[1],
      hip: useLeft ? cfg.hip[0] : cfg.hip[1],
      ankle: useLeft ? cfg.ankle[0] : cfg.ankle[1],
      nose: cfg.nose,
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
    this.badFrameCounts = { hipSag: 0, hipPike: 0, headDrop: 0 };
    this.activeIssues = [];
  }

  reset() {
    this._resetAllCounters();
  }
}
