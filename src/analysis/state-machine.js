import { SQUAT_STATES } from '../utils/constants.js';

const { STANDING, DESCENDING, BOTTOM, ASCENDING } = SQUAT_STATES;
const IDLE = 'IDLE';

/**
 * Squat rep-counting state machine with hysteresis to prevent jitter.
 *
 * States: IDLE → STANDING → DESCENDING → BOTTOM → ASCENDING → STANDING (+1 rep)
 *
 * Transitions are guarded by hysteresis (5° buffer):
 *   - STANDING → DESCENDING: knee angle < standingAngle - hysteresis (155°)
 *   - DESCENDING → BOTTOM:    knee angle < bottomAngle (90°)
 *   - BOTTOM → ASCENDING:     knee angle > bottomAngle + hysteresis (95°)
 *   - ASCENDING → STANDING:   knee angle > standingAngle (160°) → rep complete
 */
export class SquatStateMachine {
  constructor(config) {
    const { standingAngle, bottomAngle, hysteresis } = config;
    this.standingAngle = standingAngle;
    this.bottomAngle = bottomAngle;
    this.hysteresis = hysteresis;

    this.state = IDLE;
    this.reps = [];
    this.repCounter = 0;
    this.currentRep = null;
    this.prevAngle = null;
  }

  /**
   * Feed the current knee angle and advance the state machine.
   *
   * @param {number} kneeAngle - current knee angle in degrees (or null if no data)
   * @returns {{ state: string, repCompleted: boolean, repData: object|null }}
   */
  update(kneeAngle) {
    if (kneeAngle === null || kneeAngle === undefined) {
      this.state = IDLE;
      this.currentRep = null;
      this.prevAngle = null;
      return { state: this.state, repCompleted: false, repData: null };
    }

    let repCompleted = false;
    let repData = null;

    switch (this.state) {
      case IDLE:
        if (kneeAngle > this.standingAngle - this.hysteresis) {
          this.state = STANDING;
        }
        break;

      case STANDING:
        if (kneeAngle < this.standingAngle - this.hysteresis) {
          this.state = DESCENDING;
          this.repCounter++;
          this.currentRep = {
            repNumber: this.repCounter,
            minAngle: kneeAngle,
            maxScore: 100,
            formScore: 100,
            issues: [],
          };
        }
        break;

      case DESCENDING: {
        if (this.currentRep && kneeAngle < this.currentRep.minAngle) {
          this.currentRep.minAngle = kneeAngle;
        }
        if (kneeAngle < this.bottomAngle) {
          this.state = BOTTOM;
        }
        break;
      }

      case BOTTOM: {
        if (this.currentRep && kneeAngle < this.currentRep.minAngle) {
          this.currentRep.minAngle = kneeAngle;
        }
        if (kneeAngle > this.bottomAngle + this.hysteresis) {
          this.state = ASCENDING;
        }
        break;
      }

      case ASCENDING: {
        if (kneeAngle > this.standingAngle) {
          this.state = STANDING;
          if (this.currentRep) {
            repCompleted = true;
            repData = { ...this.currentRep };
            this.reps.push(repData);
            this.currentRep = null;
          }
        }
        break;
      }
    }

    this.prevAngle = kneeAngle;
    return { state: this.state, repCompleted, repData };
  }

  /**
   * Add an issue to the current rep (in progress).
   * Deduplicates by issue type.
   */
  addIssue(issue) {
    if (!this.currentRep) return;
    if (!this.currentRep.issues.some((i) => i.type === issue.type)) {
      this.currentRep.issues.push(issue);
    }
  }

  /**
   * Update the form score for the current rep.
   */
  setScore(score) {
    if (this.currentRep) {
      this.currentRep.formScore = Math.min(score, this.currentRep.formScore);
    }
  }

  /**
   * Get total completed rep count.
   */
  getRepCount() {
    return this.reps.length;
  }

  /**
   * Reset all state.
   */
  reset() {
    this.state = IDLE;
    this.reps = [];
    this.repCounter = 0;
    this.currentRep = null;
    this.prevAngle = null;
  }
}
