import { PLANK_STATES, PLANK } from '../utils/constants.js';

const { IDLE, PLANK_HOLD, FORM_BREAK, ENDED } = PLANK_STATES;

/**
 * Plank hold timer state machine.
 *
 * Time-based, not rep-based. Tracks how long the user holds a plank.
 * Form quality is binary: good form (timer runs) or form break (timer pauses).
 *
 * States: IDLE -> PLANK_HOLD (timer running) -> FORM_BREAK (paused after 1s grace)
 *         -> PLANK_HOLD (resume) or ENDED (5s continuous bad form)
 *
 * Interface matches SquatStateMachine/PushUpStateMachine where possible,
 * but uses holdTimeMs instead of reps.
 */
export class PlankStateMachine {
  constructor() {
    this.state = IDLE;
    this.holdTimeMs = 0;
    this.bestHoldTimeMs = 0;
    this.formGoodSince = null;     // timestamp when good form started
    this.formBadSince = null;      // timestamp when bad form started
    this.lastUpdateTime = null;
    this.reps = [];                // compatibility: stores one "rep" at end with hold time
    this.currentRep = null;
  }

  /**
   * Update the plank state machine each frame.
   *
   * @param {boolean} formIsGood - whether current form is acceptable
   * @param {number} now - current timestamp (performance.now())
   * @returns {{ state: string, repCompleted: boolean, repData: object|null, holdTimeMs: number }}
   */
  update(formIsGood, now) {
    if (now === null || now === undefined) {
      return { state: this.state, repCompleted: false, repData: null, holdTimeMs: this.holdTimeMs };
    }

    const dt = this.lastUpdateTime ? now - this.lastUpdateTime : 0;
    this.lastUpdateTime = now;

    let repCompleted = false;
    let repData = null;

    switch (this.state) {
      case IDLE:
        if (formIsGood) {
          this.state = PLANK_HOLD;
          this.formGoodSince = now;
          this.formBadSince = null;
          this.holdTimeMs = 0;
          this.currentRep = {
            repNumber: 1,
            formScore: 100,
            issues: [],
          };
        }
        break;

      case PLANK_HOLD:
        if (formIsGood) {
          this.holdTimeMs += dt;
          this.formBadSince = null;
        } else {
          // Start grace period
          if (!this.formBadSince) {
            this.formBadSince = now;
          }
          // Still count time during grace period
          const badDuration = now - this.formBadSince;
          if (badDuration < PLANK.GRACE_PERIOD_MS) {
            this.holdTimeMs += dt;
          } else {
            // Grace period exceeded — transition to form break
            this.state = FORM_BREAK;
          }
        }
        break;

      case FORM_BREAK:
        if (formIsGood) {
          // Resumed good form — go back to holding
          this.state = PLANK_HOLD;
          this.formBadSince = null;
          this.formGoodSince = now;
        } else {
          // Check if bad form exceeded end timeout
          if (this.formBadSince && (now - this.formBadSince) >= PLANK.END_TIMEOUT_MS) {
            this.state = ENDED;
            this.bestHoldTimeMs = Math.max(this.bestHoldTimeMs, this.holdTimeMs);
            if (this.currentRep) {
              repCompleted = true;
              repData = {
                ...this.currentRep,
                holdTimeMs: this.holdTimeMs,
              };
              this.reps.push(repData);
              this.currentRep = null;
            }
          }
        }
        break;

      case ENDED:
        // Stay ended until reset
        break;
    }

    return { state: this.state, repCompleted, repData, holdTimeMs: this.holdTimeMs };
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
    return this.state === IDLE ? 0 : 1;
  }

  /**
   * Get formatted hold time as MM:SS.
   */
  getFormattedTime() {
    const totalSec = Math.floor(this.holdTimeMs / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }

  reset() {
    this.state = IDLE;
    this.holdTimeMs = 0;
    this.formGoodSince = null;
    this.formBadSince = null;
    this.lastUpdateTime = null;
    this.reps = [];
    this.currentRep = null;
  }
}
