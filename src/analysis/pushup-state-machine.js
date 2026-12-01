import { PUSHUP_STATES } from '../utils/constants.js';

const { PLANK_POSITION, DESCENDING, BOTTOM, ASCENDING } = PUSHUP_STATES;
const IDLE = 'IDLE';

/**
 * Push-up rep-counting state machine.
 *
 * Uses elbow angle (shoulder-elbow-wrist) instead of knee angle.
 * States: IDLE -> PLANK_POSITION -> DESCENDING -> BOTTOM -> ASCENDING -> PLANK_POSITION (+1 rep)
 *
 * Same interface as SquatStateMachine: update(angle) -> { state, repCompleted, repData }
 */
export class PushUpStateMachine {
  constructor(config) {
    const { plankAngle, bottomAngle, hysteresis } = config;
    this.plankAngle = plankAngle;
    this.bottomAngle = bottomAngle;
    this.hysteresis = hysteresis;

    this.state = IDLE;
    this.reps = [];
    this.repCounter = 0;
    this.currentRep = null;
    this.prevAngle = null;
  }

  /**
   * Feed the current elbow angle and advance the state machine.
   *
   * @param {number} elbowAngle - current elbow angle in degrees (or null if no data)
   * @returns {{ state: string, repCompleted: boolean, repData: object|null }}
   */
  update(elbowAngle) {
    if (elbowAngle === null || elbowAngle === undefined) {
      this.state = IDLE;
      this.currentRep = null;
      this.prevAngle = null;
      return { state: this.state, repCompleted: false, repData: null };
    }

    let repCompleted = false;
    let repData = null;

    switch (this.state) {
      case IDLE:
        if (elbowAngle > this.plankAngle - this.hysteresis) {
          this.state = PLANK_POSITION;
        }
        break;

      case PLANK_POSITION:
        if (elbowAngle < this.plankAngle - this.hysteresis) {
          this.state = DESCENDING;
          this.repCounter++;
          this.currentRep = {
            repNumber: this.repCounter,
            minAngle: elbowAngle,
            maxScore: 100,
            formScore: 100,
            issues: [],
          };
        }
        break;

      case DESCENDING: {
        if (this.currentRep && elbowAngle < this.currentRep.minAngle) {
          this.currentRep.minAngle = elbowAngle;
        }
        if (elbowAngle < this.bottomAngle) {
          this.state = BOTTOM;
        }
        break;
      }

      case BOTTOM: {
        if (this.currentRep && elbowAngle < this.currentRep.minAngle) {
          this.currentRep.minAngle = elbowAngle;
        }
        if (elbowAngle > this.bottomAngle + this.hysteresis) {
          this.state = ASCENDING;
        }
        break;
      }

      case ASCENDING: {
        if (elbowAngle > this.plankAngle) {
          this.state = PLANK_POSITION;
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

    this.prevAngle = elbowAngle;
    return { state: this.state, repCompleted, repData };
  }

  addIssue(issue) {
    if (!this.currentRep) return;
    if (!this.currentRep.issues.some((i) => i.type === issue.type)) {
      this.currentRep.issues.push(issue);
    }
  }

  setScore(score) {
    if (this.currentRep) {
      this.currentRep.formScore = Math.min(score, this.currentRep.formScore);
    }
  }

  getRepCount() {
    return this.reps.length;
  }

  reset() {
    this.state = IDLE;
    this.reps = [];
    this.repCounter = 0;
    this.currentRep = null;
    this.prevAngle = null;
  }
}
