import { calculateAngle } from './angles.js';
import { PERFORMANCE } from '../utils/constants.js';

/**
 * Form checker for push-up exercise.
 *
 * Runs three checks each frame:
 *   1. Elbow flare — shoulder-elbow-hip angle (elbows should stay close to body)
 *   2. Hip sag     — hip position relative to shoulder-ankle line
 *   3. Depth       — elbow angle (shoulder-elbow-wrist)
 *
 * Same frame persistence approach as squat FormChecker.
 */
export class PushUpFormChecker {
  constructor(exerciseConfig) {
    this.config = exerciseConfig;
    this.badFrameCounts = { elbowFlare: 0, hipSag: 0, depth: 0 };
    this.activeIssues = [];
    this.elbowAngle = null;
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
      this.elbowAngle = null;
      return { score: 100, issues: [], kneeAngle: null, backAngle: null };
    }

    const shoulder = landmarks[side.shoulder];
    const elbow = landmarks[side.elbow];
    const wrist = landmarks[side.wrist];
    const hip = landmarks[side.hip];
    const ankle = landmarks[side.ankle];

    // Primary angle: elbow angle (shoulder-elbow-wrist)
    this.elbowAngle = calculateAngle(shoulder, elbow, wrist);

    const checks = this.config.formChecks;
    const threshold = this.config.badFrameThreshold;
    const newIssues = [];

    // --- Elbow flare check ---
    // Angle between shoulder-elbow-hip: should be small (elbows close to body)
    const flareAngle = calculateAngle(shoulder, elbow, hip);
    const flareBad = flareAngle > checks.elbowFlare.warning;
    this._updateCounter('elbowFlare', flareBad);
    if (this.badFrameCounts.elbowFlare >= threshold) {
      newIssues.push({ type: 'elbowFlare', message: checks.elbowFlare.messages[0], severity: 'warning' });
    }

    // --- Hip sag check ---
    // Compare hip.y to the interpolated line between shoulder and ankle
    // In normalized coords, higher y = lower on screen
    const shoulderAnkleMidY = (shoulder.y + ankle.y) / 2;
    const interpolatedY = shoulder.y + ((hip.x - shoulder.x) / (ankle.x - shoulder.x || 0.001)) * (ankle.y - shoulder.y);
    const sagAmount = hip.y - interpolatedY;
    const sagBad = sagAmount > checks.hipSag.threshold;
    this._updateCounter('hipSag', sagBad);
    if (this.badFrameCounts.hipSag >= threshold) {
      newIssues.push({ type: 'hipSag', message: checks.hipSag.messages[0], severity: 'warning' });
    }

    // --- Depth check ---
    const depthBad = this.elbowAngle > checks.depth.warning;
    this._updateCounter('depth', depthBad);
    if (this.badFrameCounts.depth >= threshold) {
      newIssues.push({ type: 'depth', message: checks.depth.messages[0], severity: 'warning' });
    }

    this.activeIssues = newIssues;

    // Score: 100 minus weight of each triggered issue
    let score = 100;
    for (const issue of newIssues) {
      const weight = checks[issue.type]?.weight || 0;
      score -= weight * 100;
    }
    score = Math.max(0, Math.round(score));

    // Return kneeAngle as elbowAngle for compatibility with overlay display
    return { score, issues: newIssues, kneeAngle: this.elbowAngle, backAngle: null };
  }

  /**
   * Pick best side based on visibility of shoulder, elbow, wrist, hip, ankle.
   */
  _pickSide(landmarks) {
    const cfg = this.config.landmarks;
    const threshold = PERFORMANCE.VISIBILITY_THRESHOLD;

    const leftVis = this._visibilitySum(landmarks, [cfg.shoulder[0], cfg.elbow[0], cfg.wrist[0], cfg.hip[0]]);
    const rightVis = this._visibilitySum(landmarks, [cfg.shoulder[1], cfg.elbow[1], cfg.wrist[1], cfg.hip[1]]);

    if (leftVis < threshold * 4 && rightVis < threshold * 4) return null;

    const useLeft = leftVis >= rightVis;
    return {
      shoulder: useLeft ? cfg.shoulder[0] : cfg.shoulder[1],
      elbow: useLeft ? cfg.elbow[0] : cfg.elbow[1],
      wrist: useLeft ? cfg.wrist[0] : cfg.wrist[1],
      hip: useLeft ? cfg.hip[0] : cfg.hip[1],
      ankle: useLeft ? cfg.ankle[0] : cfg.ankle[1],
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
    this.badFrameCounts = { elbowFlare: 0, hipSag: 0, depth: 0 };
    this.activeIssues = [];
  }

  reset() {
    this._resetAllCounters();
    this.elbowAngle = null;
  }
}
