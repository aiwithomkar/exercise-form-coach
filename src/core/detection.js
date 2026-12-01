import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { DETECTION } from '../utils/constants.js';

let poseLandmarker = null;
let lastVideoTime = -1;

/**
 * Initialize MediaPipe PoseLandmarker.
 * Must be called once before detection. Uses the lite model with GPU delegate.
 */
export async function initDetection() {
  const vision = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm'
  );

  poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: DETECTION.MODEL_PATH,
      delegate: DETECTION.DELEGATE,
    },
    runningMode: DETECTION.RUNNING_MODE,
    numPoses: DETECTION.NUM_POSES,
    minPoseDetectionConfidence: DETECTION.MIN_POSE_DETECTION_CONFIDENCE,
    minPosePresenceConfidence: DETECTION.MIN_POSE_PRESENCE_CONFIDENCE,
    minTrackingConfidence: DETECTION.MIN_TRACKING_CONFIDENCE,
  });

  return poseLandmarker;
}

/**
 * Run pose detection on a video frame.
 * Skips duplicate frames (same video.currentTime as last call).
 *
 * @param {HTMLVideoElement} video - the video element to detect on
 * @returns {{ landmarks: Array|null, worldLandmarks: Array|null }} detection results
 */
export function detect(video) {
  if (!poseLandmarker || !video || video.readyState < 2) {
    return { landmarks: null, worldLandmarks: null };
  }

  // Skip duplicate frames
  if (video.currentTime === lastVideoTime) {
    return { landmarks: null, worldLandmarks: null };
  }
  lastVideoTime = video.currentTime;

  const result = poseLandmarker.detectForVideo(video, performance.now());

  if (result.landmarks && result.landmarks.length > 0) {
    return {
      landmarks: result.landmarks[0],
      worldLandmarks: result.worldLandmarks ? result.worldLandmarks[0] : null,
    };
  }

  return { landmarks: null, worldLandmarks: null };
}

/**
 * Check if the detector is ready.
 */
export function isDetectionReady() {
  return poseLandmarker !== null;
}

/**
 * Dispose of the detector to free resources.
 */
export function disposeDetection() {
  if (poseLandmarker) {
    poseLandmarker.close();
    poseLandmarker = null;
  }
  lastVideoTime = -1;
}
