// ===== MEDIAPIPE LANDMARKS =====
// Named indices for the 33 MediaPipe pose landmarks
export const LANDMARKS = {
  NOSE: 0,
  LEFT_EYE_INNER: 1,
  LEFT_EYE: 2,
  LEFT_EYE_OUTER: 3,
  RIGHT_EYE_INNER: 4,
  RIGHT_EYE: 5,
  RIGHT_EYE_OUTER: 6,
  LEFT_EAR: 7,
  RIGHT_EAR: 8,
  MOUTH_LEFT: 9,
  MOUTH_RIGHT: 10,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_PINKY: 17,
  RIGHT_PINKY: 18,
  LEFT_INDEX: 19,
  RIGHT_INDEX: 20,
  LEFT_THUMB: 21,
  RIGHT_THUMB: 22,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
  LEFT_HEEL: 29,
  RIGHT_HEEL: 30,
  LEFT_FOOT_INDEX: 31,
  RIGHT_FOOT_INDEX: 32,
};

// Skeleton connections for drawing (pairs of landmark indices)
export const SKELETON_CONNECTIONS = [
  // Torso
  [LANDMARKS.LEFT_SHOULDER, LANDMARKS.RIGHT_SHOULDER],
  [LANDMARKS.LEFT_SHOULDER, LANDMARKS.LEFT_HIP],
  [LANDMARKS.RIGHT_SHOULDER, LANDMARKS.RIGHT_HIP],
  [LANDMARKS.LEFT_HIP, LANDMARKS.RIGHT_HIP],
  // Left arm
  [LANDMARKS.LEFT_SHOULDER, LANDMARKS.LEFT_ELBOW],
  [LANDMARKS.LEFT_ELBOW, LANDMARKS.LEFT_WRIST],
  // Right arm
  [LANDMARKS.RIGHT_SHOULDER, LANDMARKS.RIGHT_ELBOW],
  [LANDMARKS.RIGHT_ELBOW, LANDMARKS.RIGHT_WRIST],
  // Left leg
  [LANDMARKS.LEFT_HIP, LANDMARKS.LEFT_KNEE],
  [LANDMARKS.LEFT_KNEE, LANDMARKS.LEFT_ANKLE],
  [LANDMARKS.LEFT_ANKLE, LANDMARKS.LEFT_HEEL],
  [LANDMARKS.LEFT_ANKLE, LANDMARKS.LEFT_FOOT_INDEX],
  // Right leg
  [LANDMARKS.RIGHT_HIP, LANDMARKS.RIGHT_KNEE],
  [LANDMARKS.RIGHT_KNEE, LANDMARKS.RIGHT_ANKLE],
  [LANDMARKS.RIGHT_ANKLE, LANDMARKS.RIGHT_HEEL],
  [LANDMARKS.RIGHT_ANKLE, LANDMARKS.RIGHT_FOOT_INDEX],
];

// ===== DETECTION CONFIG =====
export const DETECTION = {
  MODEL_PATH: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  DELEGATE: 'GPU',
  MIN_POSE_DETECTION_CONFIDENCE: 0.5,
  MIN_POSE_PRESENCE_CONFIDENCE: 0.5,
  MIN_TRACKING_CONFIDENCE: 0.5,
  NUM_POSES: 1,
  RUNNING_MODE: 'VIDEO',
};

// ===== CAMERA CONFIG =====
export const CAMERA = {
  WIDTH: 1280,
  HEIGHT: 720,
  FACING_MODE: 'user',
};

// ===== PERFORMANCE =====
export const PERFORMANCE = {
  TARGET_FPS: 30,
  FRAME_INTERVAL_MS: 1000 / 30, // ~33.33ms
  VISIBILITY_THRESHOLD: 0.5,
};

// ===== SMOOTHING (One Euro Filter) =====
export const SMOOTHING = {
  FREQUENCY: 30,     // matches target fps
  MIN_CUTOFF: 1.0,   // lower = more smoothing when still
  BETA: 0.007,       // higher = less lag when moving fast
  D_CUTOFF: 1.0,     // cutoff for derivative
};

// ===== SQUAT FORM THRESHOLDS =====
export const SQUAT = {
  // State machine angles
  STANDING_ANGLE: 160,       // knee angle above this = standing
  BOTTOM_ANGLE: 90,          // knee angle below this = at bottom
  HYSTERESIS: 5,             // buffer to prevent jitter counting

  // Form checks
  DEPTH_GOOD: 90,            // knee angle < this = good depth
  DEPTH_WARNING: 100,        // knee angle > this = too shallow
  BACK_LEAN_GOOD: 30,        // degrees from vertical, below = good
  BACK_LEAN_WARNING: 45,     // degrees from vertical, above = bad
  KNEE_OVER_TOE_THRESHOLD: 0.03, // normalized x-distance, knee past ankle

  // Timing
  BAD_FRAME_THRESHOLD: 20,   // consecutive bad frames before warning (~0.67s at 30fps)
};

// ===== SCORING =====
export const SCORING = {
  PERFECT_SCORE: 100,
  DEPTH_WEIGHT: 0.4,         // 40% of score from depth
  BACK_WEIGHT: 0.3,          // 30% from back angle
  KNEE_WEIGHT: 0.3,          // 30% from knee position
};

// ===== PUSH-UP FORM THRESHOLDS =====
export const PUSHUP = {
  // State machine angles (elbow angle)
  PLANK_ANGLE: 160,            // elbow angle above this = arms straight (plank position)
  BOTTOM_ANGLE: 90,            // elbow angle below this = at bottom of push-up
  HYSTERESIS: 5,               // buffer to prevent jitter counting

  // Form checks
  ELBOW_FLARE_WARNING: 70,     // shoulder-elbow-hip angle > this = elbows flaring out
  HIP_SAG_THRESHOLD: 0.03,     // normalized y-distance below shoulder-ankle line
  DEPTH_WARNING: 110,          // elbow angle > this = not going deep enough
  DEPTH_GOOD: 90,              // elbow angle < this = good depth

  // Timing
  BAD_FRAME_THRESHOLD: 20,     // consecutive bad frames before warning (~0.67s at 30fps)
};

// ===== PUSH-UP SCORING =====
export const PUSHUP_SCORING = {
  ELBOW_FLARE_WEIGHT: 0.4,    // 40% of score from elbow position
  HIP_SAG_WEIGHT: 0.3,        // 30% from hip alignment
  DEPTH_WEIGHT: 0.3,          // 30% from depth
};

// ===== PLANK FORM THRESHOLDS =====
export const PLANK = {
  // Hip sag/pike: normalized y-distance from shoulder-ankle interpolated line
  HIP_SAG_THRESHOLD: 0.04,    // hip below line by this much = sagging
  HIP_PIKE_THRESHOLD: 0.04,   // hip above line by this much = piking
  HEAD_DROP_THRESHOLD: 0.05,  // nose.y > shoulder.y + this = head dropping

  // Timing
  GRACE_PERIOD_MS: 1000,      // 1s grace period for form breaks (wobbles are normal)
  END_TIMEOUT_MS: 5000,       // 5s continuous bad form = end plank
  BAD_FRAME_THRESHOLD: 10,    // frames before triggering form warning (~0.33s at 30fps)
};

// ===== PLANK SCORING =====
export const PLANK_SCORING = {
  HIP_SAG_WEIGHT: 0.4,
  HIP_PIKE_WEIGHT: 0.3,
  HEAD_DROP_WEIGHT: 0.3,
};

// ===== STATE MACHINE =====
export const SQUAT_STATES = {
  STANDING: 'STANDING',
  DESCENDING: 'DESCENDING',
  BOTTOM: 'BOTTOM',
  ASCENDING: 'ASCENDING',
};

export const PUSHUP_STATES = {
  PLANK_POSITION: 'PLANK_POSITION',
  DESCENDING: 'DESCENDING',
  BOTTOM: 'BOTTOM',
  ASCENDING: 'ASCENDING',
};

export const PLANK_STATES = {
  IDLE: 'IDLE',
  PLANK_HOLD: 'PLANK_HOLD',
  FORM_BREAK: 'FORM_BREAK',
  ENDED: 'ENDED',
};

// ===== VOICE FEEDBACK =====
export const VOICE = {
  COOLDOWN_MS: 5000,         // 5 seconds between same correction type
  RATE: 1.1,
  PITCH: 1.0,
  VOLUME: 0.9,

  MESSAGES: {
    DEPTH_WARNING: [
      'Go a bit deeper',
      'Try to get lower',
      'Push your hips back more',
    ],
    KNEE_WARNING: [
      'Watch your knees',
      'Knees are going too far forward',
      'Sit back more, less knee travel',
    ],
    BACK_WARNING: [
      'Keep your chest up',
      'Straighten your back',
      "Don't lean forward too much",
    ],
    GOOD_FORM: [
      'Perfect form!',
      'Great rep!',
      "That's it, keep going!",
    ],
    KNEE_CAVE: [
      'Push your knees out',
      'Knees are caving in',
      'Drive your knees over your toes',
    ],
    // Push-up specific
    ELBOW_FLARE_WARNING: [
      'Keep your elbows closer to your body',
      'Elbows are flaring out',
      'Tuck your elbows in',
    ],
    HIP_SAG_WARNING: [
      'Keep your hips up',
      'Your hips are sagging',
      'Engage your core, lift your hips',
    ],
    PUSHUP_DEPTH_WARNING: [
      'Go deeper',
      'Lower your chest more',
      'Try to get your chest closer to the floor',
    ],
    // Plank specific
    PLANK_HIP_SAG_WARNING: [
      'Keep your hips up',
      'Your hips are dropping',
      'Tighten your core',
    ],
    PLANK_HIP_PIKE_WARNING: [
      'Lower your hips',
      'Your hips are too high',
      'Flatten your back',
    ],
    PLANK_HEAD_DROP_WARNING: [
      'Keep your head up',
      'Look at the floor ahead, not down',
      'Align your head with your spine',
    ],
  },
};

// ===== COLORS (from DESIGN.md) =====
export const COLORS = {
  BG: '#0a0a0f',
  SURFACE: '#12121a',
  PRIMARY: '#00ff88',
  PRIMARY_DIM: 'rgba(0, 255, 136, 0.15)',
  PRIMARY_GLOW: 'rgba(0, 255, 136, 0.4)',
  CYAN: '#00d4ff',
  CYAN_DIM: 'rgba(0, 212, 255, 0.15)',
  CYAN_GLOW: 'rgba(0, 212, 255, 0.4)',
  WARNING: '#ffaa00',
  WARNING_DIM: 'rgba(255, 170, 0, 0.15)',
  ERROR: '#ff3344',
  ERROR_DIM: 'rgba(255, 51, 68, 0.15)',
  TEXT: '#e8e8f0',
  TEXT_MUTED: '#6b6b80',

  // Skeleton drawing
  SKELETON_GOOD_LINE: '#00ff88',
  SKELETON_GOOD_JOINT: '#00d4ff',
  SKELETON_BAD_LINE: '#ff3344',
  SKELETON_BAD_JOINT: '#ff3344',

  // Line widths
  SKELETON_LINE_WIDTH: 3,
  SKELETON_JOINT_RADIUS: 5,
};
