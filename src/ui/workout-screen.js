import { playCountdownBeep, playCountdownGo } from '../feedback/sounds.js';

let countdownInterval = null;
let onCountdownComplete = null;

/**
 * Start the 3-2-1 countdown overlay.
 * When complete, calls the onComplete callback and hides the overlay.
 *
 * @param {Function} onComplete - called when countdown finishes
 */
export function startCountdown(onComplete) {
  const overlay = document.getElementById('countdown-overlay');
  const number = document.getElementById('countdown-number');

  overlay.hidden = false;
  let count = 3;

  function showNumber() {
    // Restart CSS animation
    number.style.animation = 'none';
    number.offsetHeight; // trigger reflow
    number.style.animation = 'countdown-pop 0.9s ease-out';

    number.textContent = count;

    if (count <= 0) {
      clearInterval(countdownInterval);
      countdownInterval = null;
      overlay.hidden = true;
      playCountdownGo();
      if (onComplete) onComplete();
      return;
    }
    playCountdownBeep();
    count--;
  }

  showNumber();
  countdownInterval = setInterval(showNumber, 1000);
}

/**
 * Cancel the countdown if it's running.
 */
export function cancelCountdown() {
  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
  }
  const overlay = document.getElementById('countdown-overlay');
  if (overlay) overlay.hidden = true;
}
