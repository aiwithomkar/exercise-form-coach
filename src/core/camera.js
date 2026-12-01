import { CAMERA } from '../utils/constants.js';

/**
 * Request webcam access at 720p and attach the stream to the #video element.
 * Handles Safari quirks (playsinline, autoplay, muted) and mirrors
 * via inline CSS transform.
 *
 * @returns {Promise<{ video: HTMLVideoElement, stream: MediaStream }>}
 */
export async function initCamera() {
  const constraints = {
    video: {
      width: { ideal: CAMERA.WIDTH },
      height: { ideal: CAMERA.HEIGHT },
      facingMode: CAMERA.FACING_MODE,
    },
    audio: false,
  };

  let stream;

  try {
    stream = await navigator.mediaDevices.getUserMedia(constraints);
  } catch (err) {
    // Overconstrained → try fallback; other errors keep original name for upstream handling
    if (err.name === 'OverconstrainedError') {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      } catch (fallbackErr) {
        const e = new Error('Camera does not support 720p. Please use a different camera.');
        e.name = fallbackErr.name;
        throw e;
      }
    } else {
      throw err;
    }
  }

  const video = document.getElementById('video');

  video.srcObject = stream;

  // Safari requires these attributes for autoplay
  video.setAttribute('playsinline', '');
  video.setAttribute('autoplay', '');
  video.setAttribute('muted', '');

  // Mirror the camera feed (so it feels like a mirror, not a selfie)
  video.style.transform = 'scaleX(-1)';

  // Wait for video metadata to load so dimensions are available.
  // play() may fail if the video container is hidden (e.g. during setup
  // when workout screen uses visibility:hidden).  We resolve anyway —
  // the stream is attached; playback will resume when the screen becomes active.
  await new Promise((resolve) => {
    video.onloadedmetadata = () => {
      video.play().then(resolve).catch(() => {
        console.warn('[Camera] Video play() deferred — will resume when visible');
        resolve();
      });
    };
  });

  return { video, stream };
}
