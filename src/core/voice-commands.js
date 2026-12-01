/**
 * Speech Recognition voice commands.
 * Opt-in toggle — not always-on (battery + privacy).
 *
 * Privacy note: On desktop Chrome, webkitSpeechRecognition sends audio
 * to Google servers. Camera/pose data stays on-device.
 *
 * Commands: "start", "stop", "pause", "resume", "mute", "unmute"
 */

let recognition = null;
let isListening = false;
let onCommand = null;

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

/**
 * Check if speech recognition is available.
 */
export function isVoiceAvailable() {
  return !!SpeechRecognition;
}

/**
 * Initialize voice commands with a command handler.
 *
 * @param {Function} handler - called with command string: 'start'|'stop'|'pause'|'resume'|'mute'|'unmute'
 */
export function initVoiceCommands(handler) {
  onCommand = handler;
}

/**
 * Start listening for voice commands.
 */
export function startListening() {
  if (!SpeechRecognition || isListening) return false;

  recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = false;
  recognition.lang = 'en-US';

  recognition.onresult = (event) => {
    for (let i = event.resultIndex; i < event.results.length; i++) {
      if (!event.results[i].isFinal) continue;
      const transcript = event.results[i][0].transcript.toLowerCase().trim();
      const command = parseCommand(transcript);
      if (command && onCommand) {
        onCommand(command);
      }
    }
  };

  recognition.onerror = (event) => {
    if (event.error === 'no-speech' || event.error === 'aborted') return;
    console.warn('[VoiceCmd] Error:', event.error);
  };

  recognition.onend = () => {
    // Auto-restart if still supposed to be listening
    if (isListening && recognition) {
      try {
        recognition.start();
      } catch (_) { /* ignore */ }
    }
  };

  try {
    recognition.start();
    isListening = true;
    return true;
  } catch (_) {
    return false;
  }
}

/**
 * Stop listening.
 */
export function stopListening() {
  isListening = false;
  if (recognition) {
    recognition.onend = null;
    try {
      recognition.stop();
    } catch (_) { /* ignore */ }
    recognition = null;
  }
}

/**
 * Toggle listening on/off.
 * @returns {boolean} new listening state
 */
export function toggleListening() {
  if (isListening) {
    stopListening();
    return false;
  } else {
    return startListening();
  }
}

export function getListeningState() {
  return isListening;
}

/**
 * Parse a transcript into a known command.
 */
function parseCommand(transcript) {
  // Match keywords anywhere in the transcript
  if (/\bstart\b/.test(transcript)) return 'start';
  if (/\bstop\b/.test(transcript)) return 'stop';
  if (/\bpause\b/.test(transcript)) return 'pause';
  if (/\bresume\b/.test(transcript)) return 'resume';
  if (/\bunmute\b/.test(transcript)) return 'unmute';
  if (/\bmute\b/.test(transcript)) return 'mute';
  return null;
}
