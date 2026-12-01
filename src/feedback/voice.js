import { VOICE } from '../utils/constants.js';

const COOLDOWNS = {
  correction: VOICE.COOLDOWN_MS,     // 5000ms
  encouragement: 15000,               // 15s for "good form" messages
};

let voices = [];
let initialized = false;
let muted = false;
let lastSpoken = {};
let messageIndex = {};

function initVoices() {
  voices = speechSynthesis.getVoices();
  if (voices.length > 0) {
    initialized = true;
  }
}

// Safari: use .onvoiceschanged property, not addEventListener
speechSynthesis.onvoiceschanged = () => {
  voices = speechSynthesis.getVoices();
  if (voices.length > 0) initialized = true;
};

// Immediate init for Chrome (fires synchronously if voices already loaded)
initVoices();

/**
 * Speak a message, respecting per-type cooldowns and cancel-and-replace.
 * Won't speak if muted or cooldown hasn't elapsed.
 *
 * @param {string} message - text to speak
 * @param {string} type - 'correction' or 'encouragement'
 */
export function speak(message, type = 'correction') {
  if (muted) return;

  const now = Date.now();
  const cooldown = COOLDOWNS[type] || VOICE.COOLDOWN_MS;

  if (lastSpoken[type] && now - lastSpoken[type] < cooldown) {
    return;
  }

  lastSpoken[type] = now;

  // Cancel-and-replace: stop any current utterance before speaking
  speechSynthesis.cancel();

  if (!initialized || voices.length === 0) {
    initVoices();
    return;
  }

  const utterance = new SpeechSynthesisUtterance(message);
  utterance.rate = VOICE.RATE;
  utterance.pitch = VOICE.PITCH;
  utterance.volume = VOICE.VOLUME;

  const preferred = voices.find(
    (v) => v.lang.startsWith('en') && v.name.includes('Female')
  ) || voices.find((v) => v.lang.startsWith('en')) || voices[0];

  if (preferred) utterance.voice = preferred;

  speechSynthesis.speak(utterance);
}

/**
 * Speak one message from a list, rotating through the variations.
 *
 * @param {string[]} messages - array of message strings
 * @param {string} type - 'correction' or 'encouragement'
 */
export function speakRotating(messages, type = 'correction') {
  if (!messages || messages.length === 0) return;

  if (messageIndex[type] === undefined) messageIndex[type] = 0;

  const idx = messageIndex[type];
  const msg = messages[idx];

  messageIndex[type] = (idx + 1) % messages.length;

  speak(msg, type);
}

export function setMuted(state) {
  muted = state;
  if (muted) {
    speechSynthesis.cancel();
  }
}

export function toggleMute() {
  setMuted(!muted);
  return muted;
}

export function isMuted() {
  return muted;
}
