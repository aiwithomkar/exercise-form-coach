import { SMOOTHING, PERFORMANCE } from '../utils/constants.js';

/**
 * One Euro Filter - reduces jitter in noisy signals while preserving fast movements.
 *
 * When the signal is stable (low speed), it applies heavy smoothing to remove jitter.
 * When the signal changes quickly (high speed), it reduces smoothing to track movement.
 *
 * Based on: https://cristal.univ-lille.fr/~casiez/1euro/
 */
class OneEuroFilter {
  constructor(frequency, minCutoff, beta, dCutoff) {
    this.frequency = frequency;
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.xPrev = null;
    this.dxPrev = 0;
    this.lastTime = null;
  }

  _alpha(cutoff) {
    const te = 1.0 / this.frequency;
    const tau = 1.0 / (2 * Math.PI * cutoff);
    return 1.0 / (1.0 + tau / te);
  }

  _exponentialSmoothing(a, x, xPrev) {
    return a * x + (1 - a) * xPrev;
  }

  filter(x, timestamp) {
    if (this.xPrev === null) {
      this.xPrev = x;
      this.lastTime = timestamp;
      return x;
    }

    // Update frequency from actual time delta
    const dt = timestamp - this.lastTime;
    if (dt > 0) {
      this.frequency = 1.0 / (dt / 1000);
    }
    this.lastTime = timestamp;

    // Estimate derivative (speed of change)
    const dx = (x - this.xPrev) * this.frequency;
    const edx = this._exponentialSmoothing(this._alpha(this.dCutoff), dx, this.dxPrev);
    this.dxPrev = edx;

    // Adaptive cutoff: high speed = high cutoff = less smoothing
    const cutoff = this.minCutoff + this.beta * Math.abs(edx);

    // Apply smoothing
    const result = this._exponentialSmoothing(this._alpha(cutoff), x, this.xPrev);
    this.xPrev = result;

    return result;
  }

  reset() {
    this.xPrev = null;
    this.dxPrev = 0;
    this.lastTime = null;
  }
}

/**
 * LandmarkSmoother - manages One Euro Filters for all 33 landmarks (x, y, z each).
 * Only smooths landmarks above the visibility threshold.
 */
export class LandmarkSmoother {
  constructor(options = {}) {
    const {
      frequency = SMOOTHING.FREQUENCY,
      minCutoff = SMOOTHING.MIN_CUTOFF,
      beta = SMOOTHING.BETA,
      dCutoff = SMOOTHING.D_CUTOFF,
    } = options;

    // 33 landmarks x 3 axes (x, y, z) = 99 filters
    this.filters = [];
    for (let i = 0; i < 33; i++) {
      this.filters.push({
        x: new OneEuroFilter(frequency, minCutoff, beta, dCutoff),
        y: new OneEuroFilter(frequency, minCutoff, beta, dCutoff),
        z: new OneEuroFilter(frequency, minCutoff, beta, dCutoff),
      });
    }
  }

  /**
   * Smooth an array of 33 landmarks.
   * @param {Array} landmarks - MediaPipe landmarks [{x, y, z, visibility}, ...]
   * @param {number} timestamp - current time in ms
   * @returns {Array} smoothed landmarks (same shape as input)
   */
  smooth(landmarks, timestamp) {
    return landmarks.map((lm, i) => {
      if (lm.visibility < PERFORMANCE.VISIBILITY_THRESHOLD) {
        // Don't smooth low-confidence landmarks, pass through as-is
        return { ...lm };
      }

      return {
        x: this.filters[i].x.filter(lm.x, timestamp),
        y: this.filters[i].y.filter(lm.y, timestamp),
        z: this.filters[i].z.filter(lm.z, timestamp),
        visibility: lm.visibility,
      };
    });
  }

  reset() {
    this.filters.forEach((f) => {
      f.x.reset();
      f.y.reset();
      f.z.reset();
    });
  }
}
