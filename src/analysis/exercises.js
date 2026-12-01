import { LANDMARKS, SQUAT, SCORING, PUSHUP, PUSHUP_SCORING, PLANK, PLANK_SCORING, VOICE } from '../utils/constants.js';

export const EXERCISES = {
  squat: {
    id: 'squat',
    name: 'Squat',
    type: 'rep',
    cameraTip: 'Stand sideways, 6-8 feet from camera',
    landmarks: {
      hip: [LANDMARKS.LEFT_HIP, LANDMARKS.RIGHT_HIP],
      knee: [LANDMARKS.LEFT_KNEE, LANDMARKS.RIGHT_KNEE],
      ankle: [LANDMARKS.LEFT_ANKLE, LANDMARKS.RIGHT_ANKLE],
      shoulder: [LANDMARKS.LEFT_SHOULDER, LANDMARKS.RIGHT_SHOULDER],
    },
    sideCheck: {
      indices: [
        LANDMARKS.LEFT_HIP, LANDMARKS.LEFT_KNEE, LANDMARKS.LEFT_ANKLE,
        LANDMARKS.RIGHT_HIP, LANDMARKS.RIGHT_KNEE, LANDMARKS.RIGHT_ANKLE,
      ],
    },
    stateMachine: {
      standingAngle: SQUAT.STANDING_ANGLE,
      bottomAngle: SQUAT.BOTTOM_ANGLE,
      hysteresis: SQUAT.HYSTERESIS,
    },
    formChecks: {
      depth: {
        good: SQUAT.DEPTH_GOOD,
        warning: SQUAT.DEPTH_WARNING,
        weight: SCORING.DEPTH_WEIGHT,
        messages: VOICE.MESSAGES.DEPTH_WARNING,
      },
      back: {
        good: SQUAT.BACK_LEAN_GOOD,
        warning: SQUAT.BACK_LEAN_WARNING,
        weight: SCORING.BACK_WEIGHT,
        messages: VOICE.MESSAGES.BACK_WARNING,
      },
      kneePosition: {
        threshold: SQUAT.KNEE_OVER_TOE_THRESHOLD,
        weight: SCORING.KNEE_WEIGHT,
        messages: VOICE.MESSAGES.KNEE_WARNING,
      },
    },
    badFrameThreshold: SQUAT.BAD_FRAME_THRESHOLD,
  },

  pushup: {
    id: 'pushup',
    name: 'Push-Up',
    type: 'rep',
    cameraTip: 'Place camera at floor level, side view, 6-8 feet away',
    landmarks: {
      shoulder: [LANDMARKS.LEFT_SHOULDER, LANDMARKS.RIGHT_SHOULDER],
      elbow: [LANDMARKS.LEFT_ELBOW, LANDMARKS.RIGHT_ELBOW],
      wrist: [LANDMARKS.LEFT_WRIST, LANDMARKS.RIGHT_WRIST],
      hip: [LANDMARKS.LEFT_HIP, LANDMARKS.RIGHT_HIP],
      ankle: [LANDMARKS.LEFT_ANKLE, LANDMARKS.RIGHT_ANKLE],
    },
    sideCheck: {
      indices: [
        LANDMARKS.LEFT_SHOULDER, LANDMARKS.LEFT_ELBOW, LANDMARKS.LEFT_WRIST,
        LANDMARKS.RIGHT_SHOULDER, LANDMARKS.RIGHT_ELBOW, LANDMARKS.RIGHT_WRIST,
      ],
    },
    stateMachine: {
      plankAngle: PUSHUP.PLANK_ANGLE,
      bottomAngle: PUSHUP.BOTTOM_ANGLE,
      hysteresis: PUSHUP.HYSTERESIS,
    },
    formChecks: {
      elbowFlare: {
        warning: PUSHUP.ELBOW_FLARE_WARNING,
        weight: PUSHUP_SCORING.ELBOW_FLARE_WEIGHT,
        messages: VOICE.MESSAGES.ELBOW_FLARE_WARNING,
      },
      hipSag: {
        threshold: PUSHUP.HIP_SAG_THRESHOLD,
        weight: PUSHUP_SCORING.HIP_SAG_WEIGHT,
        messages: VOICE.MESSAGES.HIP_SAG_WARNING,
      },
      depth: {
        good: PUSHUP.DEPTH_GOOD,
        warning: PUSHUP.DEPTH_WARNING,
        weight: PUSHUP_SCORING.DEPTH_WEIGHT,
        messages: VOICE.MESSAGES.PUSHUP_DEPTH_WARNING,
      },
    },
    badFrameThreshold: PUSHUP.BAD_FRAME_THRESHOLD,
  },

  plank: {
    id: 'plank',
    name: 'Plank',
    type: 'hold',
    cameraTip: 'Place camera at side, 6-8 feet away',
    landmarks: {
      shoulder: [LANDMARKS.LEFT_SHOULDER, LANDMARKS.RIGHT_SHOULDER],
      hip: [LANDMARKS.LEFT_HIP, LANDMARKS.RIGHT_HIP],
      ankle: [LANDMARKS.LEFT_ANKLE, LANDMARKS.RIGHT_ANKLE],
      nose: LANDMARKS.NOSE,
    },
    sideCheck: {
      indices: [
        LANDMARKS.LEFT_SHOULDER, LANDMARKS.LEFT_HIP, LANDMARKS.LEFT_ANKLE,
        LANDMARKS.RIGHT_SHOULDER, LANDMARKS.RIGHT_HIP, LANDMARKS.RIGHT_ANKLE,
      ],
    },
    formChecks: {
      hipSag: {
        threshold: PLANK.HIP_SAG_THRESHOLD,
        weight: PLANK_SCORING.HIP_SAG_WEIGHT,
        messages: VOICE.MESSAGES.PLANK_HIP_SAG_WARNING,
      },
      hipPike: {
        threshold: PLANK.HIP_PIKE_THRESHOLD,
        weight: PLANK_SCORING.HIP_PIKE_WEIGHT,
        messages: VOICE.MESSAGES.PLANK_HIP_PIKE_WARNING,
      },
      headDrop: {
        threshold: PLANK.HEAD_DROP_THRESHOLD,
        weight: PLANK_SCORING.HEAD_DROP_WEIGHT,
        messages: VOICE.MESSAGES.PLANK_HEAD_DROP_WARNING,
      },
    },
    badFrameThreshold: PLANK.BAD_FRAME_THRESHOLD,
  },
};

/**
 * Retrieve an exercise config by id.
 * @param {string} id - exercise id (e.g. 'squat')
 * @returns {object} exercise config
 */
export function getExercise(id) {
  const config = EXERCISES[id];
  if (!config) throw new Error(`Unknown exercise: ${id}`);
  return config;
}
