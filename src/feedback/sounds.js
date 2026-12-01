/**
 * Programmatic sound effects using Web Audio API.
 * No audio files needed — all sounds generated via OscillatorNode.
 */

let audioCtx = null;

function getContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  // Resume if suspended (browser autoplay policy)
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Play a tone that sweeps from startHz to endHz over durationMs.
 */
function playTone(startHz, endHz, durationMs, type = 'sine', volume = 0.15) {
  const ctx = getContext();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(startHz, ctx.currentTime);
  osc.frequency.linearRampToValueAtTime(endHz, ctx.currentTime + durationMs / 1000);

  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(0, ctx.currentTime + durationMs / 1000);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + durationMs / 1000);
}

/**
 * Play a chord (multiple frequencies simultaneously).
 */
function playChord(frequencies, durationMs, type = 'sine', volume = 0.1) {
  const ctx = getContext();
  const now = ctx.currentTime;
  const dur = durationMs / 1000;

  for (const freq of frequencies) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.linearRampToValueAtTime(0, now + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + dur);
  }
}

/** Short rising tone — rep completed. */
export function playRepComplete() {
  playTone(200, 400, 150, 'sine', 0.12);
}

/** C-E-G chord — perfect rep (score = 100). */
export function playPerfectRep() {
  playChord([261.63, 329.63, 392.00], 300, 'sine', 0.08);
}

/** Low buzz — form warning. */
export function playWarning() {
  playTone(100, 100, 200, 'square', 0.06);
}

/** High beep — countdown tick. */
export function playCountdownBeep() {
  playTone(800, 800, 100, 'sine', 0.1);
}

/** Final countdown beep — higher pitch for "Go!". */
export function playCountdownGo() {
  playTone(1000, 1200, 200, 'sine', 0.15);
}
